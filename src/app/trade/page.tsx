import type { Metadata, Viewport } from "next";
import { ArrowLeft } from "lucide-react";
import { StatusBar } from "@/components/os/StatusBar";
import { LiveTradingDesk } from "@/components/trade/LiveTradingDesk";

export const metadata: Metadata = {
  title: "AI Trading — Live Bybit V5 Desk",
  description:
    "Live read-only Bybit V5 public market data (tickers, candlesticks, orderbook, funding rate), transparent PI/USD reference, and official Bybit MCP configuration.",
  alternates: {
    canonical: "https://trade.axiomid.app",
  },
  openGraph: {
    title: "AI Trading — Live Bybit V5 Desk",
    description:
      "Live read-only Bybit V5 public market data, candlesticks, orderbook, OKX PI-USDT reference, and Bybit MCP configuration.",
    url: "https://trade.axiomid.app",
    siteName: "AxiomID Aura OS",
    type: "website",
    images: [
      {
        url: "https://www.axiomid.app/api/og?title=AI%20Trading%20%E2%80%94%20Live%20Bybit%20V5&domain=trade.axiomid.app",
        width: 1200,
        height: 630,
        alt: "AI Trading — Live Bybit V5 Desk",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "AI Trading — Live Bybit V5 Desk",
    description:
      "Live read-only Bybit V5 public market data, OKX PI-USDT reference, and Bybit MCP configuration.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#060913",
};

export default function TradePage() {
  return (
    <main
      id="main-content"
      role="main"
      className="relative min-h-dvh overflow-x-hidden bg-[#060913] px-3 pt-14 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-16 sm:pb-12"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.12),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(34,211,238,0.09),transparent_55%)]"
      />
      <StatusBar />
      <div className="mx-auto mb-3 max-w-6xl">
        <a
          href="https://www.axiomid.app"
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[10px] text-white/80 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <ArrowLeft className="h-3 w-3" aria-hidden="true" />
          AuraOS Desktop
        </a>
      </div>
      <LiveTradingDesk />
    </main>
  );
}
