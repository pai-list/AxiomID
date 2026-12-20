export const BYBIT_ALLOWED_SYMBOLS = [
  "BTCUSDT",
  "ETHUSDT",
  "SOLUSDT",
  "XRPUSDT",
  "BNBUSDT",
  "SUIUSDT",
  "DOGEUSDT",
  "AVAXUSDT",
] as const;

export type BybitSymbol = (typeof BYBIT_ALLOWED_SYMBOLS)[number];

export const BYBIT_ALLOWED_INTERVALS = ["1", "5", "15", "60", "240", "D"] as const;
export type BybitInterval = (typeof BYBIT_ALLOWED_INTERVALS)[number];

export const BYBIT_ALLOWED_CATEGORIES = ["spot", "linear"] as const;
export type BybitCategory = (typeof BYBIT_ALLOWED_CATEGORIES)[number];

export interface MarketTickerItem {
  symbol: BybitSymbol;
  lastPrice: number;
  price24hPcnt: number;
  highPrice24h: number;
  lowPrice24h: number;
  volume24h: number;
  turnover24h: number;
}

export interface MarketKline {
  startTime: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  turnover: number;
}

export interface OrderbookLevel {
  price: number;
  size: number;
}

export interface MarketOrderbook {
  bids: OrderbookLevel[];
  asks: OrderbookLevel[];
  timestamp: number;
}

export interface LinearPerpStats {
  markPrice: number | null;
  indexPrice: number | null;
  fundingRate: number | null;
  openInterest: number | null;
  openInterestValue: number | null;
  nextFundingTime: number | null;
}

export interface PiSpotQuote {
  source: "okx" | "coingecko";
  usdPrice: number;
  change24hPcnt: number | null;
  volume24hUsd: number | null;
  updatedAt: string;
}

export interface TradeMarketPayload {
  source: "bybit-v5-public";
  upstreamHost: string;
  region: "fra1";
  readOnly: true;
  updatedAt: string;
  symbol: BybitSymbol;
  category: BybitCategory;
  interval: BybitInterval;
  tickers: MarketTickerItem[];
  klines: MarketKline[];
  orderbook: MarketOrderbook | null;
  linearStats: LinearPerpStats | null;
  piSpot: PiSpotQuote | null;
  piNote: string;
  warnings: string[];
}
