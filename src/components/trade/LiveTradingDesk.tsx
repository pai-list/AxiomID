"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  Copy,
  ExternalLink,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { useLanguage, type Language } from "@/app/context/language-context";
import {
  BYBIT_ALLOWED_INTERVALS,
  BYBIT_ALLOWED_SYMBOLS,
  type BybitCategory,
  type BybitInterval,
  type BybitSymbol,
  type MarketKline,
  type TradeMarketPayload,
} from "@/lib/trade-types";

const INTERVAL_LABELS: Record<BybitInterval, string> = {
  "1": "1m",
  "5": "5m",
  "15": "15m",
  "60": "1h",
  "240": "4h",
  D: "1d",
};

const BYBIT_MCP_CONFIG = JSON.stringify(
  {
    mcpServers: {
      bybit: {
        command: "npx",
        args: ["-y", "bybit-official-trading-server@latest"],
        env: {
          BYBIT_TESTNET: "true",
          BYBIT_TRADING_ENABLED: "false",
        },
      },
    },
  },
  null,
  2,
);

interface DeskCopy {
  title: string;
  subtitle: string;
  liveBadge: string;
  pausedBadge: string;
  readOnlyBadge: string;
  pause: string;
  resume: string;
  refresh: string;
  spot: string;
  linear: string;
  high24: string;
  low24: string;
  vol24: string;
  funding: string;
  openInterest: string;
  markPrice: string;
  orderbookTitle: string;
  priceCol: string;
  sizeCol: string;
  spreadLabel: string;
  chartEmpty: string;
  loadError: string;
  retry: string;
  piRefLabel: string;
  piNotOnBybit: string;
  piUnavailable: string;
  mcpTitle: string;
  mcpDesc: string;
  mcpCopy: string;
  mcpCopied: string;
  mcpRepo: string;
  legacyLink: string;
  safetyNotice: string;
  updatedPrefix: string;
}

const DESK_COPY: Record<Language, DeskCopy> = {
  en: {
    title: "AI Trading — Live Bybit V5 Desk",
    subtitle: "Real public market feeds pinned to fra1 (EU) · Zero mock data · Zero raw keys",
    liveBadge: "LIVE FEED",
    pausedBadge: "PAUSED",
    readOnlyBadge: "READ-ONLY PUBLIC",
    pause: "Pause",
    resume: "Resume",
    refresh: "Refresh",
    spot: "Spot",
    linear: "Linear Perp",
    high24: "24h High",
    low24: "24h Low",
    vol24: "24h Turnover",
    funding: "Funding Rate",
    openInterest: "Open Interest",
    markPrice: "Mark Price",
    orderbookTitle: "Live Orderbook Depth",
    priceCol: "Price",
    sizeCol: "Size",
    spreadLabel: "Spread",
    chartEmpty: "No candlestick data returned for this selection.",
    loadError: "Unable to reach live Bybit V5 public feed right now.",
    retry: "Retry Live Fetch",
    piRefLabel: "PI / USD Reference",
    piNotOnBybit: "CoinGecko (not on Bybit Spot)",
    piUnavailable: "Live quote unavailable",
    mcpTitle: "Official Bybit MCP Bridge",
    mcpDesc: "Connect PAI Agent, Antigravity, or Cursor to bybit-exchange/trading-mcp with trading disabled by default.",
    mcpCopy: "Copy MCP Config",
    mcpCopied: "Copied!",
    mcpRepo: "bybit-exchange/trading-mcp ↗",
    legacyLink: "Legacy trade.axiomid.app ↗",
    safetyNotice: "No API keys are stored in the browser. Private Demo/Live execution stays disabled unless explicitly configured server-side.",
    updatedPrefix: "Updated",
  },
  ar: {
    title: "التداول الذكي — منصة Bybit V5 الحية",
    subtitle: "بيانات سوق حية عبر منطقة fra1 (أوروبا) · بلا بيانات وهمية · بلا مفاتيح مكشوفة",
    liveBadge: "بث مباشر",
    pausedBadge: "متوقف مؤقتًا",
    readOnlyBadge: "قراءة عامة فقط",
    pause: "إيقاف",
    resume: "استئناف",
    refresh: "تحديث",
    spot: "فوري (Spot)",
    linear: "عقود دائمة",
    high24: "أعلى 24س",
    low24: "أدنى 24س",
    vol24: "حجم التداول 24س",
    funding: "معدل التمويل",
    openInterest: "الفائدة المفتوحة",
    markPrice: "السعر المرجعي",
    orderbookTitle: "عمق دفتر الأوامر الحي",
    priceCol: "السعر",
    sizeCol: "الحجم",
    spreadLabel: "الفارق",
    chartEmpty: "لا توجد بيانات شموع لهذا الاختيار حاليًا.",
    loadError: "تعذّر الوصول إلى بيانات Bybit V5 الحية الآن.",
    retry: "إعادة المحاولة",
    piRefLabel: "مرجع PI / USD",
    piNotOnBybit: "CoinGecko (غير مدرج في Bybit)",
    piUnavailable: "السعر الحي غير متاح حاليًا",
    mcpTitle: "جسر Bybit MCP الرسمي",
    mcpDesc: "اربط وكيل PAI أو Antigravity أو Cursor بخادم bybit-exchange/trading-mcp مع تعطيل التداول افتراضيًا.",
    mcpCopy: "نسخ إعداد MCP",
    mcpCopied: "تم النسخ!",
    mcpRepo: "bybit-exchange/trading-mcp ↗",
    legacyLink: "اللوحة القديمة trade.axiomid.app ↗",
    safetyNotice: "لا تُخزَّن أي مفاتيح API في المتصفح. تنفيذ الصفقات معطّل افتراضيًا (`BYBIT_TRADING_ENABLED=false`) للحماية.",
    updatedPrefix: "آخر تحديث",
  },
  zh: {
    title: "AI 交易 — Bybit V5 实时行情台",
    subtitle: "fra1 (欧洲) 实时公共行情 · 零模拟数据 · 零前端密钥",
    liveBadge: "实时行情",
    pausedBadge: "已暂停",
    readOnlyBadge: "只读公共数据",
    pause: "暂停",
    resume: "继续",
    refresh: "刷新",
    spot: "现货",
    linear: "永续合约",
    high24: "24h 最高",
    low24: "24h 最低",
    vol24: "24h 成交额",
    funding: "资金费率",
    openInterest: "未平仓量",
    markPrice: "标记价格",
    orderbookTitle: "实时订单簿深度",
    priceCol: "价格",
    sizeCol: "数量",
    spreadLabel: "价差",
    chartEmpty: "当前选择暂无 K 线数据。",
    loadError: "暂时无法连接 Bybit V5 实时行情源。",
    retry: "重试",
    piRefLabel: "PI / USD 参考价",
    piNotOnBybit: "CoinGecko（Bybit 现货未上线）",
    piUnavailable: "暂无实时报价",
    mcpTitle: "官方 Bybit MCP 桥接",
    mcpDesc: "通过默认只读模式连接 bybit-exchange/trading-mcp（禁用实盘下单）。",
    mcpCopy: "复制 MCP 配置",
    mcpCopied: "已复制！",
    mcpRepo: "bybit-exchange/trading-mcp ↗",
    legacyLink: "旧版 trade.axiomid.app ↗",
    safetyNotice: "浏览器不保存任何 API 密钥；交易执行默认禁用 (`BYBIT_TRADING_ENABLED=false`)。",
    updatedPrefix: "更新于",
  },
  hi: {
    title: "AI ट्रेडिंग — लाइव Bybit V5 डेस्क",
    subtitle: "fra1 (EU) से वास्तविक सार्वजनिक बाज़ार फ़ीड · शून्य मॉक डेटा · शून्य रॉ की",
    liveBadge: "लाइव फ़ीड",
    pausedBadge: "रोका गया",
    readOnlyBadge: "केवल पढ़ने योग्य",
    pause: "रोकें",
    resume: "जारी रखें",
    refresh: "रीफ़्रेश",
    spot: "स्पॉट",
    linear: "लीनियर पर्फ़",
    high24: "24घं उच्च",
    low24: "24घं निम्न",
    vol24: "24घं टर्नओवर",
    funding: "फंडिंग दर",
    openInterest: "ओपन इंटरेस्ट",
    markPrice: "मार्क प्राइस",
    orderbookTitle: "लाइव ऑर्डरबुक गहराई",
    priceCol: "कीमत",
    sizeCol: "मात्रा",
    spreadLabel: "स्प्रेड",
    chartEmpty: "इस चयन के लिए कोई कैंडल डेटा उपलब्ध नहीं है।",
    loadError: "अभी लाइव Bybit V5 डेटा उपलब्ध नहीं है।",
    retry: "पुनः प्रयास करें",
    piRefLabel: "PI / USD संदर्भ",
    piNotOnBybit: "CoinGecko (Bybit स्पॉट पर नहीं)",
    piUnavailable: "लाइव भाव उपलब्ध नहीं",
    mcpTitle: "आधिकारिक Bybit MCP ब्रिज",
    mcpDesc: "डिफ़ॉल्ट रूप से ट्रेडिंग बंद रखते हुए bybit-exchange/trading-mcp जोड़ें।",
    mcpCopy: "MCP कॉन्फ़िग कॉपी करें",
    mcpCopied: "कॉपी हो गया!",
    mcpRepo: "bybit-exchange/trading-mcp ↗",
    legacyLink: "पुराना trade.axiomid.app ↗",
    safetyNotice: "ब्राउज़र में कोई API कुंजी संग्रहीत नहीं होती। ट्रेडिंग डिफ़ॉल्ट रूप से अक्षम है।",
    updatedPrefix: "अपडेट",
  },
};

function formatPrice(val: number): string {
  if (!Number.isFinite(val)) return "—";
  if (val >= 1000) return val.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (val >= 1) return val.toLocaleString("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 4 });
  return val.toLocaleString("en-US", { minimumFractionDigits: 4, maximumFractionDigits: 6 });
}

function formatCompact(val: number): string {
  if (!Number.isFinite(val)) return "—";
  if (val >= 1e9) return `$${(val / 1e9).toFixed(2)}B`;
  if (val >= 1e6) return `$${(val / 1e6).toFixed(2)}M`;
  if (val >= 1e3) return `$${(val / 1e3).toFixed(1)}K`;
  return `$${val.toFixed(0)}`;
}

function CandlestickChart({
  klines,
  emptyLabel,
}: {
  klines: MarketKline[];
  emptyLabel: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const bounds = useMemo(() => {
    if (klines.length === 0) return null;
    let minLow = Infinity;
    let maxHigh = -Infinity;
    let maxVol = 0;
    for (const k of klines) {
      if (k.low < minLow) minLow = k.low;
      if (k.high > maxHigh) maxHigh = k.high;
      if (k.volume > maxVol) maxVol = k.volume;
    }
    const pad = (maxHigh - minLow) * 0.08 || maxHigh * 0.01 || 1;
    return {
      min: minLow - pad,
      max: maxHigh + pad,
      maxVol: maxVol || 1,
    };
  }, [klines]);

  if (!bounds || klines.length === 0) {
    return (
      <div className="flex h-[280px] items-center justify-center rounded-2xl border border-white/10 bg-[#080c16] font-mono text-xs text-slate-400">
        {emptyLabel}
      </div>
    );
  }

  const width = 760;
  const height = 290;
  const chartTop = 18;
  const chartBottom = 216;
  const volTop = 230;
  const volBottom = 276;
  const padLeft = 10;
  const padRight = 72;
  const plotW = width - padLeft - padRight;
  const plotH = chartBottom - chartTop;
  const volH = volBottom - volTop;
  const stepX = plotW / klines.length;
  const bodyW = Math.max(2, Math.min(11, stepX * 0.66));

  const yForPrice = (price: number) =>
    chartTop + ((bounds.max - price) / (bounds.max - bounds.min)) * plotH;

  const active = hoveredIdx !== null && klines[hoveredIdx] ? klines[hoveredIdx] : klines[klines.length - 1];
  const gridLevels = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="rounded-2xl border border-white/10 bg-[#080c16] p-3">
      <div
        data-testid="trade-ohlc-bar"
        className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-slate-300"
      >
        <span className="text-slate-500">
          {new Date(active.startTime).toLocaleString("en-US", {
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          })}
        </span>
        <span>O <b className="text-white">{formatPrice(active.open)}</b></span>
        <span>H <b className="text-emerald-300">{formatPrice(active.high)}</b></span>
        <span>L <b className="text-rose-300">{formatPrice(active.low)}</b></span>
        <span>C <b className="text-cyan-200">{formatPrice(active.close)}</b></span>
        <span>V <b className="text-slate-200">{active.volume.toFixed(2)}</b></span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-[250px] w-full sm:h-[290px]"
        role="img"
        aria-label="Live Bybit candlestick chart"
        onMouseLeave={() => setHoveredIdx(null)}
      >
        {gridLevels.map((frac) => {
          const price = bounds.max - (bounds.max - bounds.min) * frac;
          const y = chartTop + plotH * frac;
          return (
            <g key={frac}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="rgba(148,163,184,0.12)"
                strokeDasharray="3 4"
              />
              <text
                x={width - padRight + 6}
                y={y + 3}
                fill="rgba(148,163,184,0.75)"
                fontSize="10"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                {formatPrice(price)}
              </text>
            </g>
          );
        })}

        {klines.map((k, idx) => {
          const cx = padLeft + idx * stepX + stepX / 2;
          const bull = k.close >= k.open;
          const color = bull ? "#10b981" : "#f43f5e";
          const yHigh = yForPrice(k.high);
          const yLow = yForPrice(k.low);
          const yOpen = yForPrice(k.open);
          const yClose = yForPrice(k.close);
          const bodyTop = Math.min(yOpen, yClose);
          const bodyH = Math.max(1.5, Math.abs(yClose - yOpen));
          const vBarH = Math.max(1, (k.volume / bounds.maxVol) * volH);

          return (
            <g
              key={k.startTime}
              onMouseEnter={() => setHoveredIdx(idx)}
              className="cursor-crosshair"
            >
              {hoveredIdx === idx && (
                <rect
                  x={cx - stepX / 2}
                  y={chartTop}
                  width={stepX}
                  height={volBottom - chartTop}
                  fill="rgba(34,211,238,0.08)"
                />
              )}
              <line x1={cx} x2={cx} y1={yHigh} y2={yLow} stroke={color} strokeWidth={1.2} />
              <rect
                x={cx - bodyW / 2}
                y={bodyTop}
                width={bodyW}
                height={bodyH}
                fill={color}
                rx={1}
              />
              <rect
                x={cx - bodyW / 2}
                y={volBottom - vBarH}
                width={bodyW}
                height={vBarH}
                fill={color}
                opacity={0.35}
                rx={0.5}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function LiveTradingDesk() {
  const { language } = useLanguage();
  const lang: Language =
    language === "ar" || language === "zh" || language === "hi" ? language : "en";
  const copy = DESK_COPY[lang];

  const [symbol, setSymbol] = useState<BybitSymbol>("BTCUSDT");
  const [interval, setIntervalValue] = useState<BybitInterval>("60");
  const [category, setCategory] = useState<BybitCategory>("spot");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<TradeMarketPayload | null>(null);
  const [copiedMcp, setCopiedMcp] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadMarket = useCallback(async () => {
    setFetching(true);
    try {
      const res = await fetch(
        `/api/trade/market?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}&category=${encodeURIComponent(category)}&limit=60`,
        { cache: "no-store" },
      );
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? `HTTP ${res.status}`);
      }
      const json = (await res.json()) as TradeMarketPayload;
      setData(json);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : copy.loadError);
    } finally {
      setLoading(false);
      setFetching(false);
    }
  }, [symbol, interval, category, copy.loadError]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(
      `/api/trade/market?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}&category=${encodeURIComponent(category)}&limit=60`,
      { cache: "no-store", signal: controller.signal },
    )
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? `HTTP ${res.status}`);
        }
        return (await res.json()) as TradeMarketPayload;
      })
      .then((json) => {
        if (controller.signal.aborted) return;
        setData(json);
        setError(null);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : copy.loadError);
      })
      .finally(() => {
        if (controller.signal.aborted) return;
        setLoading(false);
        setFetching(false);
      });
    return () => controller.abort();
  }, [symbol, interval, category, copy.loadError]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = window.setInterval(() => {
      void loadMarket();
    }, 5000);
    return () => window.clearInterval(id);
  }, [autoRefresh, loadMarket]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const selectionMatches =
    data !== null &&
    data.symbol === symbol &&
    data.category === category &&
    data.interval === interval;

  const activeTicker = useMemo(
    () => data?.tickers.find((t) => t.symbol === symbol) ?? null,
    [data, symbol],
  );

  const asksDescending = useMemo(() => {
    if (!selectionMatches || !data?.orderbook?.asks) return [];
    return [...data.orderbook.asks].slice(0, 10).reverse();
  }, [data, selectionMatches]);

  const bids = useMemo(() => {
    if (!selectionMatches || !data?.orderbook?.bids) return [];
    return data.orderbook.bids.slice(0, 10);
  }, [data, selectionMatches]);

  const maxDepth = useMemo(() => {
    let max = 0;
    for (const lvl of asksDescending) if (lvl.size > max) max = lvl.size;
    for (const lvl of bids) if (lvl.size > max) max = lvl.size;
    return max || 1;
  }, [asksDescending, bids]);

  const spread = useMemo(() => {
    if (!selectionMatches) return null;
    const bestAsk = data?.orderbook?.asks?.[0]?.price;
    const bestBid = data?.orderbook?.bids?.[0]?.price;
    if (bestAsk === undefined || bestBid === undefined) return null;
    return bestAsk - bestBid;
  }, [data, selectionMatches]);

  const handleCopyMcp = async () => {
    try {
      await navigator.clipboard.writeText(BYBIT_MCP_CONFIG);
      setCopiedMcp(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedMcp(false), 1800);
    } catch {
      setCopiedMcp(false);
    }
  };

  return (
    <div
      data-testid="live-trading-desk"
      dir={lang === "ar" ? "rtl" : "ltr"}
      className="mx-auto w-full max-w-6xl space-y-4 text-white"
    >
      {/* Top Control Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0d1323]/85 p-4 backdrop-blur-xl">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Activity className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            <h1 className="font-sans text-base sm:text-lg font-bold tracking-tight text-white">
              {copy.title}
            </h1>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                autoRefresh && !error
                  ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
                  : "border-amber-400/35 bg-amber-500/15 text-amber-200"
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {autoRefresh && !error ? copy.liveBadge : copy.pausedBadge}
            </span>
            <span className="rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-200">
              {copy.readOnlyBadge}
            </span>
          </div>
          <p className="font-mono text-[11px] text-slate-400">{copy.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="trade-autorefresh-toggle"
            onClick={() => setAutoRefresh((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 font-mono text-[11px] text-slate-200 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            {autoRefresh ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {autoRefresh ? copy.pause : copy.resume}
          </button>
          <button
            type="button"
            data-testid="trade-manual-refresh"
            onClick={() => void loadMarket()}
            disabled={fetching}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-500/15 px-3 py-1.5 font-mono text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${fetching ? "animate-spin" : ""}`} />
            {copy.refresh}
          </button>
        </div>
      </header>

      {/* Honest Error Banner (never fabricates mock prices) */}
      {error && (
        <div
          role="alert"
          data-testid="trade-error-banner"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 font-mono text-xs text-rose-200"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {copy.loadError} ({error})
          </span>
          <button
            type="button"
            onClick={() => void loadMarket()}
            className="rounded-lg border border-rose-400/40 bg-rose-500/20 px-3 py-1 text-[11px] font-semibold text-white hover:bg-rose-500/30"
          >
            {copy.retry}
          </button>
        </div>
      )}

      {/* Live Ticker Strip + Honest PI/USD Reference Card */}
      <section aria-label="Live market tickers" className="flex gap-2 overflow-x-auto pb-1">
        {BYBIT_ALLOWED_SYMBOLS.map((sym) => {
          const item = data?.tickers.find((t) => t.symbol === sym);
          const selected = sym === symbol;
          const up = (item?.price24hPcnt ?? 0) >= 0;
          return (
            <button
              key={sym}
              type="button"
              data-testid={`trade-ticker-${sym}`}
              onClick={() => setSymbol(sym)}
              className={`flex min-w-[136px] shrink-0 flex-col items-start gap-1 rounded-2xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                selected
                  ? "border-cyan-400/60 bg-cyan-500/15"
                  : "border-white/10 bg-[#0d1323]/75 hover:border-white/25 hover:bg-white/[0.06]"
              }`}
            >
              <span className="font-mono text-[11px] font-semibold text-slate-300">{sym}</span>
              <span className="font-mono text-sm font-bold text-white">
                {item ? `$${formatPrice(item.lastPrice)}` : loading ? "…" : "—"}
              </span>
              <span
                className={`inline-flex items-center gap-0.5 font-mono text-[10px] ${
                  up ? "text-emerald-300" : "text-rose-300"
                }`}
              >
                {item ? (
                  <>
                    {up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                    {up ? "+" : ""}
                    {item.price24hPcnt.toFixed(2)}%
                  </>
                ) : (
                  "—"
                )}
              </span>
            </button>
          );
        })}

        {/* Separate transparent PI/USD card (never falsely labeled as Bybit) */}
        <div
          data-testid="trade-pi-reference-card"
          className="flex min-w-[180px] shrink-0 flex-col items-start gap-1 rounded-2xl border border-purple-400/35 bg-purple-500/10 px-3 py-2.5"
        >
          <span className="font-mono text-[10px] font-semibold text-purple-200">
            {copy.piRefLabel}
          </span>
          <span className="font-mono text-sm font-bold text-white">
            {data?.piSpot ? `$${formatPrice(data.piSpot.usdPrice)}` : copy.piUnavailable}
          </span>
          <span className="font-mono text-[9px] text-purple-200/80">
            {data?.piSpot?.source === "okx"
              ? "OKX Spot (not on Bybit)"
              : copy.piNotOnBybit}
          </span>
        </div>
      </section>

      {/* Main Grid: Chart + Orderbook */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Candlestick Chart Panel */}
        <section className="space-y-3 rounded-2xl border border-white/10 bg-[#0d1323]/80 p-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-baseline gap-2.5">
                <h2 className="font-mono text-lg font-bold text-white">{symbol}</h2>
                <span className="font-mono text-lg font-semibold text-cyan-200">
                  {activeTicker ? `$${formatPrice(activeTicker.lastPrice)}` : "—"}
                </span>
              </div>
              {data?.updatedAt && (
                <p className="font-mono text-[10px] text-slate-500">
                  {copy.updatedPrefix}: {new Date(data.updatedAt).toLocaleTimeString()} ·{" "}
                  {data.upstreamHost.replace("https://", "")} ({data.region})
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(["spot", "linear"] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  data-testid={`trade-cat-${cat}`}
                  onClick={() => setCategory(cat)}
                  className={`rounded-lg border px-2.5 py-1 font-mono text-[10px] font-semibold transition-colors ${
                    category === cat
                      ? "border-cyan-400/50 bg-cyan-500/20 text-cyan-100"
                      : "border-white/10 bg-white/5 text-slate-400 hover:text-white"
                  }`}
                >
                  {cat === "spot" ? copy.spot : copy.linear}
                </button>
              ))}
              <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/30 p-0.5">
                {BYBIT_ALLOWED_INTERVALS.map((iv) => (
                  <button
                    key={iv}
                    type="button"
                    data-testid={`trade-interval-${iv}`}
                    onClick={() => setIntervalValue(iv)}
                    className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-medium transition-colors ${
                      interval === iv
                        ? "bg-white/15 text-white"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {INTERVAL_LABELS[iv]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <CandlestickChart
            klines={selectionMatches ? (data?.klines ?? []) : []}
            emptyLabel={copy.chartEmpty}
          />

          {/* 24h & Linear Perpetual Stats */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-6">
            <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
              <div className="font-mono text-[9px] text-slate-500">{copy.high24}</div>
              <div className="font-mono text-xs font-semibold text-emerald-300">
                {activeTicker ? `$${formatPrice(activeTicker.highPrice24h)}` : "—"}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
              <div className="font-mono text-[9px] text-slate-500">{copy.low24}</div>
              <div className="font-mono text-xs font-semibold text-rose-300">
                {activeTicker ? `$${formatPrice(activeTicker.lowPrice24h)}` : "—"}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
              <div className="font-mono text-[9px] text-slate-500">{copy.vol24}</div>
              <div className="font-mono text-xs font-semibold text-white">
                {activeTicker ? formatCompact(activeTicker.turnover24h) : "—"}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
              <div className="font-mono text-[9px] text-slate-500">{copy.markPrice}</div>
              <div className="font-mono text-xs font-semibold text-cyan-200">
                {data?.linearStats?.markPrice ? `$${formatPrice(data.linearStats.markPrice)}` : "—"}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
              <div className="font-mono text-[9px] text-slate-500">{copy.funding}</div>
              <div className="font-mono text-xs font-semibold text-amber-200">
                {data?.linearStats?.fundingRate !== null &&
                data?.linearStats?.fundingRate !== undefined
                  ? `${(data.linearStats.fundingRate * 100).toFixed(4)}%`
                  : "—"}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
              <div className="font-mono text-[9px] text-slate-500">{copy.openInterest}</div>
              <div className="font-mono text-xs font-semibold text-purple-200">
                {data?.linearStats?.openInterestValue
                  ? formatCompact(data.linearStats.openInterestValue)
                  : "—"}
              </div>
            </div>
          </div>
        </section>

        {/* Orderbook Panel */}
        <section className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-[#0d1323]/80 p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-sans text-xs font-bold uppercase tracking-wider text-slate-200">
              {copy.orderbookTitle}
            </h2>
            <span className="font-mono text-[10px] text-slate-500">{symbol}</span>
          </div>

          <div className="flex justify-between font-mono text-[10px] text-slate-500 px-1">
            <span>{copy.priceCol}</span>
            <span>{copy.sizeCol}</span>
          </div>

          <div className="space-y-0.5">
            {asksDescending.map((lvl) => (
              <div
                key={`ask-${lvl.price}`}
                className="relative flex items-center justify-between overflow-hidden rounded px-1.5 py-0.5 font-mono text-[11px]"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 bg-rose-500/15"
                  style={{ width: `${Math.min(100, (lvl.size / maxDepth) * 100)}%` }}
                />
                <span className="relative text-rose-300">{formatPrice(lvl.price)}</span>
                <span className="relative text-slate-300">{lvl.size.toFixed(4)}</span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between rounded-lg border border-white/10 bg-black/40 px-2 py-1 font-mono text-[10px] text-slate-300">
            <span>{copy.spreadLabel}</span>
            <span className="text-cyan-200">
              {spread !== null ? `$${formatPrice(spread)}` : "—"}
            </span>
          </div>

          <div className="space-y-0.5">
            {bids.map((lvl) => (
              <div
                key={`bid-${lvl.price}`}
                className="relative flex items-center justify-between overflow-hidden rounded px-1.5 py-0.5 font-mono text-[11px]"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 bg-emerald-500/15"
                  style={{ width: `${Math.min(100, (lvl.size / maxDepth) * 100)}%` }}
                />
                <span className="relative text-emerald-300">{formatPrice(lvl.price)}</span>
                <span className="relative text-slate-300">{lvl.size.toFixed(4)}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Official Bybit MCP Bridge Card */}
      <section className="rounded-2xl border border-white/10 bg-[#0d1323]/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-cyan-300" aria-hidden="true" />
            <h2 className="font-sans text-sm font-bold text-white">{copy.mcpTitle}</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="copy-bybit-mcp-btn"
              onClick={() => void handleCopyMcp()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-1 font-mono text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              {copiedMcp ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copiedMcp ? copy.mcpCopied : copy.mcpCopy}
            </button>
            <a
              href="https://github.com/bybit-exchange/trading-mcp"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[10px] text-slate-200 hover:bg-white/10"
            >
              {copy.mcpRepo}
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            <a
              href="https://trade.axiomid.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 font-mono text-[10px] text-slate-400 hover:text-slate-200"
            >
              {copy.legacyLink}
            </a>
          </div>
        </div>
        <p className="font-mono text-[11px] text-slate-400">{copy.mcpDesc}</p>
        <pre className="overflow-x-auto rounded-xl border border-white/10 bg-[#070b14] p-3 font-mono text-[11px] text-cyan-100">
          {BYBIT_MCP_CONFIG}
        </pre>
        <p className="font-mono text-[10px] text-amber-200/90">{copy.safetyNotice}</p>
      </section>
    </div>
  );
}
