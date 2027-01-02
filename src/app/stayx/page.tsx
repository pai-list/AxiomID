import type { Metadata, Viewport } from "next";
import { StayXAgencyApp } from "@/components/stayx/StayXAgencyApp";

export const metadata: Metadata = {
  title: "Alpha Travel (StayX) — Live Google Flights (fli MCP), Hotels & AI Concierge",
  description:
    "Compare live Google Flights fares & cheapest-dates calendars (powered by fli MCP), real-time Xotelo hotel OTA rates, and book with personal WhatsApp concierge alerts on Aura OS.",
  alternates: {
    canonical: "https://axiomid.app/alpha-travel",
  },
  openGraph: {
    title: "Alpha Travel (StayX) — Live Google Flights (fli MCP), Hotels & Concierge",
    description:
      "Real-time Google Flights fares (fli MCP) and live hotel rates (Xotelo / TripAdvisor) with instant WhatsApp & Email concierge alerts.",
    url: "https://axiomid.app/alpha-travel",
    siteName: "AxiomID Aura OS",
    type: "website",
    images: [
      {
        url: "https://axiomid.app/api/og?title=Alpha%20Travel%20%E2%80%94%20Live%20Flights%20%26%20Hotels&domain=axiomid.app/alpha-travel",
        width: 1200,
        height: 630,
        alt: "Alpha Travel — Live Flights & Hotels",
      },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#060913",
};

export default function StayXPage() {
  return (
    <main id="main-content" role="main">
      <StayXAgencyApp />
    </main>
  );
}
