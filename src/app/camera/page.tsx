import type { Metadata, Viewport } from "next";
import { StatusBar } from "@/components/os/StatusBar";
import { DesktopWindowManager } from "@/components/os/DesktopWindowManager";
import { SecurityCenter } from "@/components/os/SecurityCenter";

export const metadata: Metadata = {
  title: "AI Camera — Nano Banana Cam Studio | Aura OS",
  description:
    "Live WebRTC AI Camera & Nano Banana Cam Studio with style presets, local-first capture, and browser permission guidance on camera.axiomid.app.",
  alternates: {
    canonical: "https://camera.axiomid.app",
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
