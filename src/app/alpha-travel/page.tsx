import type { Metadata, Viewport } from "next";
import { StayXAgencyApp } from "@/components/stayx/StayXAgencyApp";

export const metadata: Metadata = {
  title: "Alpha Travel — Live Flights, Hotels & AI Concierge",
  description:
    "Compare live hotel OTA rates, real-time flight tickets, and book with personal WhatsApp concierge alerts via Alpha Travel on Aura OS.",
  alternates: {
    canonical: "https://axiomid.app/alpha-travel",
  },
  openGraph: {
    title: "Alpha Travel — Live Flights, Hotels & Concierge",
    description:
      "Real-time hotel rates (Xotelo / TripAdvisor) and live flight tickets (Aviasales GDS) with instant WhatsApp & Email concierge alerts.",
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

export default function AlphaTravelPage() {
  return (
    <main id="main-content" role="main">
      <StayXAgencyApp />
    </main>
  );
}
