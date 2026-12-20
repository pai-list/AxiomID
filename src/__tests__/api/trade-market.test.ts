/**
 * @jest-environment node
 */

import { NextRequest } from "next/server";
import { GET } from "@/app/api/trade/market/route";

describe("GET /api/trade/market — Live Bybit V5 Public Proxy", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it("rejects unsupported symbols, intervals, and categories with 400", async () => {
    const badSymbol = await GET(new NextRequest("https://www.axiomid.app/api/trade/market?symbol=PIUSDT"));
    expect(badSymbol.status).toBe(400);

    const badInterval = await GET(new NextRequest("https://www.axiomid.app/api/trade/market?symbol=BTCUSDT&interval=99"));
    expect(badInterval.status).toBe(400);

    const badCategory = await GET(new NextRequest("https://www.axiomid.app/api/trade/market?symbol=BTCUSDT&category=inverse"));
    expect(badCategory.status).toBe(400);
  });

  it("parses Bybit V5 tickers, ascending klines, orderbook, linear stats, and CoinGecko PI quote", async () => {
    global.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const parsed = new URL(String(input));
      if (parsed.hostname === "api.bybit.com" && parsed.pathname === "/v5/market/tickers" && parsed.searchParams.get("category") === "spot") {
        return new Response(
          JSON.stringify({
            retCode: 0,
            result: {
              list: [
                {
                  symbol: "BTCUSDT",
                  lastPrice: "95123.45",
                  price24hPcnt: "0.0234",
                  highPrice24h: "96000",
                  lowPrice24h: "93000",
                  volume24h: "1234.5",
                  turnover24h: "117000000",
                },
                {
                  symbol: "ETHUSDT",
                  lastPrice: "3450.25",
                  price24hPcnt: "-0.0112",
                  highPrice24h: "3520",
                  lowPrice24h: "3400",
                  volume24h: "9800",
                  turnover24h: "33800000",
                },
              ],
            },
          }),
          { status: 200 },
        );
      }
      if (parsed.hostname === "api.bybit.com" && parsed.pathname === "/v5/market/kline") {
        return new Response(
          JSON.stringify({
            retCode: 0,
            result: {
              // Newest first from Bybit — route must sort ascending
              list: [
                ["1700003600000", "95100", "95250", "95050", "95123.45", "12.4", "1180000"],
                ["1700000000000", "94800", "95150", "94700", "95100", "18.2", "1730000"],
              ],
            },
          }),
          { status: 200 },
        );
      }
      if (parsed.hostname === "api.bybit.com" && parsed.pathname === "/v5/market/orderbook") {
        return new Response(
          JSON.stringify({
            retCode: 0,
            result: {
              b: [["95123.0", "0.55"]],
              a: [["95124.0", "0.42"]],
              ts: 1700003600123,
            },
          }),
          { status: 200 },
        );
      }
      if (parsed.hostname === "api.bybit.com" && parsed.pathname === "/v5/market/tickers" && parsed.searchParams.get("category") === "linear") {
        return new Response(
          JSON.stringify({
            retCode: 0,
            result: {
              list: [
                {
                  symbol: "BTCUSDT",
                  markPrice: "95125.0",
                  indexPrice: "95120.0",
                  fundingRate: "0.0001",
                  openInterest: "45000",
                  openInterestValue: "4280000000",
                  nextFundingTime: "1700020800000",
                },
              ],
            },
          }),
          { status: 200 },
        );
      }
      if (parsed.hostname === "www.okx.com") {
        return new Response(JSON.stringify({ code: "1", data: [] }), { status: 429 });
      }
      if (parsed.hostname === "api.coingecko.com") {
        return new Response(
          JSON.stringify({
            "pi-network": {
              usd: 0.62,
              usd_24h_change: 1.5,
              usd_24h_vol: 42000000,
            },
          }),
          { status: 200 },
        );
      }
      return new Response("not found", { status: 404 });
    }) as unknown as typeof fetch;

    const res = await GET(
      new NextRequest("https://www.axiomid.app/api/trade/market?symbol=BTCUSDT&interval=60&category=spot"),
    );
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(body.source).toBe("bybit-v5-public");
    expect(body.region).toBe("fra1");
    expect(body.readOnly).toBe(true);
    expect(body.tickers).toHaveLength(2);
    expect(body.tickers[0].price24hPcnt).toBeCloseTo(2.34, 2);
    expect(body.klines).toHaveLength(2);
    expect(body.klines[0].startTime).toBeLessThan(body.klines[1].startTime);
    expect(body.orderbook.bids[0]).toEqual({ price: 95123, size: 0.55 });
    expect(body.orderbook.asks[0]).toEqual({ price: 95124, size: 0.42 });
    expect(body.linearStats.fundingRate).toBe(0.0001);
    expect(body.piSpot.usdPrice).toBe(0.62);
    expect(body.piSpot.source).toBe("coingecko");
  });

  it("falls back to api.bytick.com and leaves piSpot null when CoinGecko fails (never fabricates)", async () => {
    global.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const parsed = new URL(String(input));
      if (parsed.hostname === "api.bybit.com") {
        return new Response("Forbidden", { status: 403 });
      }
      if (parsed.hostname === "api.bytick.com" && parsed.pathname === "/v5/market/tickers" && parsed.searchParams.get("category") === "spot") {
        return new Response(
          JSON.stringify({
            retCode: 0,
            result: { list: [{ symbol: "BTCUSDT", lastPrice: "90000", price24hPcnt: "0" }] },
          }),
          { status: 200 },
        );
      }
      if (parsed.hostname === "api.bytick.com" && parsed.pathname === "/v5/market/kline") {
        return new Response(JSON.stringify({ retCode: 0, result: { list: [] } }), { status: 200 });
      }
      if (parsed.hostname === "api.bytick.com" && parsed.pathname === "/v5/market/orderbook") {
        return new Response(JSON.stringify({ retCode: 0, result: { b: [], a: [], ts: 1 } }), { status: 200 });
      }
      if (parsed.hostname === "api.bytick.com" && parsed.pathname === "/v5/market/tickers" && parsed.searchParams.get("category") === "linear") {
        return new Response(JSON.stringify({ retCode: 0, result: { list: [] } }), { status: 200 });
      }
      return new Response("Rate Limited", { status: 429 });
    }) as unknown as typeof fetch;

    const res = await GET(new NextRequest("https://www.axiomid.app/api/trade/market?symbol=BTCUSDT"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.upstreamHost).toBe("https://api.bytick.com");
    expect(body.piSpot).toBeNull();
    expect(body.piNote).toContain("10001");
  });

  it("returns 503 instead of mock data when all Bybit hosts fail", async () => {
    global.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const parsed = new URL(String(input));
      if (parsed.hostname === "www.okx.com") {
        return new Response(
          JSON.stringify({
            code: "0",
            data: [{ last: "0.05233", open24h: "0.0528", volCcy24h: "1781729.2" }],
          }),
          { status: 200 },
        );
      }
      return new Response("Blocked", { status: 403 });
    }) as unknown as typeof fetch;
    const res = await GET(new NextRequest("https://www.axiomid.app/api/trade/market?symbol=BTCUSDT"));
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.piSpot.source).toBe("okx");
    expect(body.piSpot.usdPrice).toBeCloseTo(0.05233, 5);
  });
});
