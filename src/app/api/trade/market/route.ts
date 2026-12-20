import { NextRequest, NextResponse } from "next/server";
import {
  BYBIT_ALLOWED_CATEGORIES,
  BYBIT_ALLOWED_INTERVALS,
  BYBIT_ALLOWED_SYMBOLS,
  type BybitCategory,
  type BybitInterval,
  type BybitSymbol,
  type LinearPerpStats,
  type MarketKline,
  type MarketOrderbook,
  type MarketTickerItem,
  type OrderbookLevel,
  type PiSpotQuote,
  type TradeMarketPayload,
} from "@/lib/trade-types";

// Edge Runtime respects preferredRegion=["fra1"] even when the project default Serverless
// Region is iad1 (US East), avoiding Bybit's US HTTP 403 geo-block.
export const runtime = "edge";
export const dynamic = "force-dynamic";
export const preferredRegion = ["fra1"];

const BYBIT_HOSTS = [
  "https://api.bybit.com",
  "https://api.bytick.com",
  "https://api.bybit.eu",
] as const;
const UPSTREAM_TIMEOUT_MS = 6000;
const SYMBOL_SET = new Set<string>(BYBIT_ALLOWED_SYMBOLS);
const INTERVAL_SET = new Set<string>(BYBIT_ALLOWED_INTERVALS);
const CATEGORY_SET = new Set<string>(BYBIT_ALLOWED_CATEGORIES);

interface BybitEnvelope<T> {
  retCode?: number;
  retMsg?: string;
  result?: T;
}

interface RawBybitTicker {
  symbol?: string;
  lastPrice?: string;
  price24hPcnt?: string;
  highPrice24h?: string;
  lowPrice24h?: string;
  volume24h?: string;
  turnover24h?: string;
  markPrice?: string;
  indexPrice?: string;
  fundingRate?: string;
  openInterest?: string;
  openInterestValue?: string;
  nextFundingTime?: string;
}

interface RawBybitKlineResult {
  list?: string[][];
}

interface RawBybitOrderbookResult {
  b?: string[][];
  a?: string[][];
  ts?: number;
}

interface RawOkxTickerResponse {
  code?: string;
  data?: Array<{
    last?: string;
    open24h?: string;
    volCcy24h?: string;
    ts?: string;
  }>;
}

interface RawCoinGeckoPi {
  "pi-network"?: {
    usd?: number;
    usd_24h_change?: number;
    usd_24h_vol?: number;
  };
}

function toFiniteNumber(value: string | number | undefined): number | null {
  if (value === undefined || value === null || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

async function fetchWithTimeout(url: string, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchBybitJson<T>(
  pathWithQuery: string,
): Promise<{ host: string; data: BybitEnvelope<T> }> {
  let lastError: Error | null = null;
  for (const host of BYBIT_HOSTS) {
    try {
      const res = await fetchWithTimeout(`${host}${pathWithQuery}`, UPSTREAM_TIMEOUT_MS);
      if (!res.ok) {
        lastError = new Error(`Bybit HTTP ${res.status} from ${host}`);
        continue;
      }
      const json = (await res.json()) as BybitEnvelope<T>;
      if (json.retCode !== 0) {
        lastError = new Error(`Bybit retCode ${json.retCode}: ${json.retMsg ?? "unknown"}`);
        continue;
      }
      return { host, data: json };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }
  throw lastError ?? new Error("All Bybit upstream hosts failed");
}

function parseLevels(rows: string[][] | undefined): OrderbookLevel[] {
  if (!Array.isArray(rows)) return [];
  const levels: OrderbookLevel[] = [];
  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 2) continue;
    const price = toFiniteNumber(row[0]);
    const size = toFiniteNumber(row[1]);
    if (price !== null && size !== null && price > 0 && size >= 0) {
      levels.push({ price, size });
    }
  }
  return levels;
}

async function fetchPiSpotFromOkxOrCoinGecko(): Promise<PiSpotQuote | null> {
  try {
    const res = await fetchWithTimeout(
      "https://www.okx.com/api/v5/market/ticker?instId=PI-USDT",
      4000,
    );
    if (res.ok) {
      const json = (await res.json()) as RawOkxTickerResponse;
      const entry = json.code === "0" ? json.data?.[0] : undefined;
      const last = toFiniteNumber(entry?.last);
      if (last !== null && last > 0) {
        const open24h = toFiniteNumber(entry?.open24h);
        const change24hPcnt =
          open24h !== null && open24h > 0 ? ((last - open24h) / open24h) * 100 : null;
        return {
          source: "okx",
          usdPrice: last,
          change24hPcnt,
          volume24hUsd: toFiniteNumber(entry?.volCcy24h),
          updatedAt: new Date().toISOString(),
        };
      }
    }
  } catch {
    // Fall through to CoinGecko
  }

  try {
    const res = await fetchWithTimeout(
      "https://api.coingecko.com/api/v3/simple/price?ids=pi-network&vs_currencies=usd&include_24hr_change=true&include_24hr_vol=true",
      4000,
    );
    if (!res.ok) return null;
    const json = (await res.json()) as RawCoinGeckoPi;
    const entry = json["pi-network"];
    if (!entry || typeof entry.usd !== "number" || !Number.isFinite(entry.usd)) {
      return null;
    }
    return {
      source: "coingecko",
      usdPrice: entry.usd,
      change24hPcnt:
        typeof entry.usd_24h_change === "number" && Number.isFinite(entry.usd_24h_change)
          ? entry.usd_24h_change
          : null,
      volume24hUsd:
        typeof entry.usd_24h_vol === "number" && Number.isFinite(entry.usd_24h_vol)
          ? entry.usd_24h_vol
          : null,
      updatedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const rawSymbol = (sp.get("symbol") ?? "BTCUSDT").toUpperCase();
  const rawInterval = sp.get("interval") ?? "60";
  const rawCategory = (sp.get("category") ?? "spot").toLowerCase();
  const rawLimit = Number(sp.get("limit") ?? "60");

  if (!SYMBOL_SET.has(rawSymbol)) {
    return NextResponse.json(
      { error: "Unsupported symbol", allowedSymbols: BYBIT_ALLOWED_SYMBOLS },
      { status: 400 },
    );
  }
  if (!INTERVAL_SET.has(rawInterval)) {
    return NextResponse.json(
      { error: "Unsupported interval", allowedIntervals: BYBIT_ALLOWED_INTERVALS },
      { status: 400 },
    );
  }
  if (!CATEGORY_SET.has(rawCategory)) {
    return NextResponse.json(
      { error: "Unsupported category", allowedCategories: BYBIT_ALLOWED_CATEGORIES },
      { status: 400 },
    );
  }

  const symbol = rawSymbol as BybitSymbol;
  const interval = rawInterval as BybitInterval;
  const category = rawCategory as BybitCategory;
  const limit = Number.isFinite(rawLimit)
    ? Math.max(10, Math.min(120, Math.trunc(rawLimit)))
    : 60;

  const warnings: string[] = [];

  try {
    const [tickersRes, klineRes, orderbookRes, linearRes, piSpot] = await Promise.allSettled([
      fetchBybitJson<{ list?: RawBybitTicker[] }>("/v5/market/tickers?category=spot"),
      fetchBybitJson<RawBybitKlineResult>(
        `/v5/market/kline?category=${encodeURIComponent(category)}&symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}&limit=${limit}`,
      ),
      fetchBybitJson<RawBybitOrderbookResult>(
        `/v5/market/orderbook?category=${encodeURIComponent(category)}&symbol=${encodeURIComponent(symbol)}&limit=12`,
      ),
      fetchBybitJson<{ list?: RawBybitTicker[] }>(
        `/v5/market/tickers?category=linear&symbol=${encodeURIComponent(symbol)}`,
      ),
      fetchPiSpotFromOkxOrCoinGecko(),
    ]);

    if (tickersRes.status === "rejected" && klineRes.status === "rejected") {
      // Return 503 (not 502) so Cloudflare passes our JSON payload through intact.
      return NextResponse.json(
        {
          error: "Live Bybit market data temporarily unavailable",
          detail: tickersRes.reason instanceof Error ? tickersRes.reason.message : "upstream error",
          piSpot: piSpot.status === "fulfilled" ? piSpot.value : null,
        },
        { status: 503 },
      );
    }

    let upstreamHost = "https://api.bybit.com";
    const tickers: MarketTickerItem[] = [];
    if (tickersRes.status === "fulfilled") {
      upstreamHost = tickersRes.value.host;
      const list = tickersRes.value.data.result?.list ?? [];
      const bySymbol = new Map<string, MarketTickerItem>();
      for (const raw of list) {
        if (!raw.symbol || !SYMBOL_SET.has(raw.symbol)) continue;
        const lastPrice = toFiniteNumber(raw.lastPrice);
        if (lastPrice === null) continue;
        bySymbol.set(raw.symbol, {
          symbol: raw.symbol as BybitSymbol,
          lastPrice,
          price24hPcnt: (toFiniteNumber(raw.price24hPcnt) ?? 0) * 100,
          highPrice24h: toFiniteNumber(raw.highPrice24h) ?? lastPrice,
          lowPrice24h: toFiniteNumber(raw.lowPrice24h) ?? lastPrice,
          volume24h: toFiniteNumber(raw.volume24h) ?? 0,
          turnover24h: toFiniteNumber(raw.turnover24h) ?? 0,
        });
      }
      for (const allowed of BYBIT_ALLOWED_SYMBOLS) {
        const entry = bySymbol.get(allowed);
        if (entry) tickers.push(entry);
      }
    } else {
      warnings.push("Spot tickers feed unavailable.");
    }

    const klines: MarketKline[] = [];
    if (klineRes.status === "fulfilled") {
      upstreamHost = klineRes.value.host;
      const rows = klineRes.value.data.result?.list ?? [];
      for (const row of rows) {
        if (!Array.isArray(row) || row.length < 7) continue;
        const startTime = toFiniteNumber(row[0]);
        const open = toFiniteNumber(row[1]);
        const high = toFiniteNumber(row[2]);
        const low = toFiniteNumber(row[3]);
        const close = toFiniteNumber(row[4]);
        const volume = toFiniteNumber(row[5]);
        const turnover = toFiniteNumber(row[6]);
        if (
          startTime !== null &&
          open !== null &&
          high !== null &&
          low !== null &&
          close !== null &&
          volume !== null &&
          turnover !== null
        ) {
          klines.push({ startTime, open, high, low, close, volume, turnover });
        }
      }
      // Bybit returns newest first; sort ascending for chart rendering.
      klines.sort((a, b) => a.startTime - b.startTime);
    } else {
      warnings.push("Kline candlestick feed unavailable.");
    }

    let orderbook: MarketOrderbook | null = null;
    if (orderbookRes.status === "fulfilled") {
      const ob = orderbookRes.value.data.result;
      orderbook = {
        bids: parseLevels(ob?.b),
        asks: parseLevels(ob?.a),
        timestamp: typeof ob?.ts === "number" ? ob.ts : Date.now(),
      };
    } else {
      warnings.push("Orderbook depth feed unavailable.");
    }

    let linearStats: LinearPerpStats | null = null;
    if (linearRes.status === "fulfilled") {
      const item = linearRes.value.data.result?.list?.[0];
      if (item) {
        linearStats = {
          markPrice: toFiniteNumber(item.markPrice),
          indexPrice: toFiniteNumber(item.indexPrice),
          fundingRate: toFiniteNumber(item.fundingRate),
          openInterest: toFiniteNumber(item.openInterest),
          openInterestValue: toFiniteNumber(item.openInterestValue),
          nextFundingTime: toFiniteNumber(item.nextFundingTime),
        };
      }
    }

    const piQuote = piSpot.status === "fulfilled" ? piSpot.value : null;
    if (!piQuote) {
      warnings.push("PI/USD reference feed (OKX/CoinGecko) temporarily unavailable.");
    }

    const payload: TradeMarketPayload = {
      source: "bybit-v5-public",
      upstreamHost,
      region: "fra1",
      readOnly: true,
      updatedAt: new Date().toISOString(),
      symbol,
      category,
      interval,
      tickers,
      klines,
      orderbook,
      linearStats,
      piSpot: piQuote,
      piNote: "PIUSDT is not listed on Bybit Spot (retCode 10001). PI/USD uses OKX Spot (fallback CoinGecko).",
      warnings,
    };

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=5, stale-while-revalidate=15",
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: "Failed to load Bybit market feed",
        detail: err instanceof Error ? err.message : "unknown error",
      },
      { status: 503 },
    );
  }
}
