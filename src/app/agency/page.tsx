import type { Metadata, Viewport } from "next";
import { AgencyPageShell } from "@/components/agency/AgencyStudio";

export const metadata: Metadata = {
  title: "AI Agency — Live Autonomous Orchestration Studio",
  description:
    "Live zero-mock AI Agency console powered by real AxiomID database metrics, service health checks, Gspace edge telemetry, and persisted AgentLog orchestration runs.",
  alternates: {
    canonical: "https://agency.axiomid.app",
  },
  openGraph: {
    title: "AI Agency — Live Autonomous Orchestration Studio",
    description:
      "Live zero-mock AI Agency console powered by real AxiomID database metrics, service health checks, Gspace edge telemetry, and AgentLog orchestration.",
    url: "https://agency.axiomid.app",
    siteName: "AxiomID Aura OS",
    type: "website",
    images: [
      {
        url: "https://www.axiomid.app/api/og?title=AI%20Agency%20%E2%80%94%20Live%20Orchestration&domain=agency.axiomid.app",
        width: 1200,
        height: 630,
        alt: "AI Agency — Live Autonomous Orchestration Studio",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "AI Agency — Live Autonomous Orchestration Studio",
    description:
      "Real-time agent orchestration console with zero mock data across EN / AR / ZH / HI.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#060913",
};

export default function AgencyPage() {
  return <AgencyPageShell />;
}
