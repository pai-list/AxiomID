import type { Metadata, Viewport } from "next";
import { StatusBar } from "@/components/os/StatusBar";
import { DesktopWindowManager } from "@/components/os/DesktopWindowManager";
import { SecurityCenter } from "@/components/os/SecurityCenter";

export const metadata: Metadata = {
  title: "AI Camera — 24 Pro Filters & Nano Banana Studio | Aura OS",
  description:
    "Live WebRTC AI Camera with 24 real-time film, cinematic, monochrome, and neon filters, intensity & fine-tune sliders, aspect ratios, local-first capture, and browser permission guidance.",
  applicationName: "Aura OS AI Camera",
  keywords: [
    "AI Camera",
    "Nano Banana Cam",
    "WebRTC Camera",
    "Photo Filters",
    "AxiomID",
    "Aura OS",
    "Pi Network",
  ],
  alternates: {
    canonical: "https://camera.axiomid.app",
  },
  openGraph: {
    title: "AI Camera — 24 Pro Filters & Nano Banana Studio",
    description:
      "Local-first WebRTC camera studio with 24 real-time filters, intensity & fine-tune controls, and instant PNG capture.",
    url: "https://camera.axiomid.app",
    siteName: "AxiomID Aura OS",
    type: "website",
    images: [
      {
        url: "https://www.axiomid.app/api/og?title=AI%20Camera%20%E2%80%94%2024%20Pro%20Filters&domain=camera.axiomid.app",
        width: 1200,
        height: 630,
        alt: "AI Camera — 24 Pro Filters & Nano Banana Studio",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "AI Camera — 24 Pro Filters & Nano Banana Studio",
    description:
      "Local-first WebRTC camera studio with 24 real-time filters, fine-tune controls, and instant PNG export.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#060913",
};

export default function CameraPage() {
  return (
    <main
      className="relative min-h-dvh overflow-x-hidden bg-[#060913] px-2 pt-14 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-16 sm:pb-12"
      id="main-content"
      role="main"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(250,204,21,0.12),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(34,211,238,0.09),transparent_55%)]"
      />
      <StatusBar />
      <SecurityCenter />
      <div className="mx-auto w-full max-w-4xl">
        <DesktopWindowManager initialApp="camera" standalone />
      </div>
    </main>
  );
}
