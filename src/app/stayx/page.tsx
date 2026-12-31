import type { Metadata, Viewport } from "next";
import { StayXAgencyApp } from "@/components/stayx/StayXAgencyApp";

export const metadata: Metadata = {
  title: "StayX — AI Travel Agency · Hotels, Flights & Concierge",
  description:
    "Book hotels, luxury stays, flight tickets, and AI-planned travel packages inside Aura OS with real-time Cloudflare Email confirmations via travel@axiomid.app.",
  alternates: {
    canonical: "https://stayx.axiomid.app",
  },
  openGraph: {
    title: "StayX — AI Travel Agency · Hotels & Flights",
    description:
      "Sovereign AI travel agency for hotels, flight tickets, and VIP packages powered by Cloudflare Email Routing (travel@axiomid.app).",
    url: "https://stayx.axiomid.app",
    siteName: "AxiomID Aura OS",
    type: "website",
    images: [
      {
        url: "https://axiomid.app/api/og?title=StayX%20%E2%80%94%20AI%20Travel%20Agency&domain=stayx.axiomid.app",
        width: 1200,
        height: 630,
        alt: "StayX — AI Travel Agency",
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
