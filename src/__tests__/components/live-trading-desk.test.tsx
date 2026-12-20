import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { LiveTradingDesk } from "@/components/trade/LiveTradingDesk";
import { useLanguage } from "@/app/context/language-context";

jest.mock("@/app/context/language-context", () => ({
  useLanguage: jest.fn(),
}));

const MOCK_PAYLOAD = {
  source: "bybit-v5-public",
  upstreamHost: "https://api.bybit.com",
  region: "fra1",
  readOnly: true,
  updatedAt: "2026-12-20T12:00:00.000Z",
  symbol: "BTCUSDT",
  category: "spot",
  interval: "60",
  tickers: [
    {
      symbol: "BTCUSDT",
      lastPrice: 95123.45,
      price24hPcnt: 2.34,
      highPrice24h: 96000,
      lowPrice24h: 93000,
      volume24h: 1200,
      turnover24h: 114000000,
    },
    {
      symbol: "ETHUSDT",
      lastPrice: 3450.25,
      price24hPcnt: -1.12,
      highPrice24h: 3520,
      lowPrice24h: 3400,
      volume24h: 9500,
      turnover24h: 32000000,
    },
  ],
  klines: [
    { startTime: 1700000000000, open: 94800, high: 95150, low: 94700, close: 95100, volume: 18.2, turnover: 1730000 },
    { startTime: 1700003600000, open: 95100, high: 95250, low: 95050, close: 95123.45, volume: 12.4, turnover: 1180000 },
  ],
  orderbook: {
    bids: [{ price: 95123, size: 0.55 }],
    asks: [{ price: 95124, size: 0.42 }],
    timestamp: 1700003600123,
  },
  linearStats: {
    markPrice: 95125,
    indexPrice: 95120,
    fundingRate: 0.0001,
    openInterest: 45000,
    openInterestValue: 4280000000,
    nextFundingTime: 1700020800000,
  },
  piSpot: {
    source: "coingecko",
    usdPrice: 0.62,
    change24hPcnt: 1.5,
    volume24hUsd: 42000000,
    updatedAt: "2026-12-20T12:00:00.000Z",
  },
  piNote: "PIUSDT is not listed on Bybit Spot (retCode 10001).",
  warnings: [],
};

describe("LiveTradingDesk — Bybit V5 live market dashboard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useLanguage as jest.Mock).mockReturnValue({
      language: "en",
      setLanguage: jest.fn(),
      t: (k: string) => k,
    });
  });

  it("renders real Bybit tickers, chart, orderbook, transparent PI CoinGecko card, and switches symbol/timeframe", async () => {
    const fetchMock = jest.fn(async () => new Response(JSON.stringify(MOCK_PAYLOAD), { status: 200 }));
    global.fetch = fetchMock as unknown as typeof fetch;

    render(<LiveTradingDesk />);

    await waitFor(() => {
      expect(screen.getByTestId("trade-ticker-BTCUSDT")).toHaveTextContent("$95,123.45");
    });

    expect(screen.getByTestId("trade-pi-reference-card")).toHaveTextContent("$0.62");
    expect(screen.getByTestId("trade-pi-reference-card")).toHaveTextContent(/CoinGecko/i);
    expect(screen.getByRole("img", { name: /Live Bybit candlestick chart/i })).toBeInTheDocument();
    expect(screen.getByText(/BYBIT_TRADING_ENABLED/)).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByTestId("trade-ticker-ETHUSDT"));
    });
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("symbol=ETHUSDT"),
        expect.anything(),
      );
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId("trade-interval-15"));
    });
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("interval=15"),
        expect.anything(),
      );
    });
  });

  it("shows an honest error alert with Retry when live feed fails (zero mock fallback)", async () => {
    global.fetch = jest.fn(async () =>
      new Response(JSON.stringify({ error: "Bybit HTTP 403" }), { status: 502 }),
    ) as unknown as typeof fetch;

    render(<LiveTradingDesk />);

    await waitFor(() => {
      expect(screen.getByTestId("trade-error-banner")).toBeInTheDocument();
    });
    expect(screen.getByTestId("trade-error-banner")).toHaveTextContent("Bybit HTTP 403");
    expect(screen.getByTestId("trade-ticker-BTCUSDT")).not.toHaveTextContent("$95,123.45");
  });
});
