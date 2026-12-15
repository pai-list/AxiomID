import type { Metadata } from "next";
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

export default function CameraPage() {
  return (
    <main className="min-h-screen bg-[#0a0a0f] px-4 pt-16 pb-12" id="main-content" role="main">
      <StatusBar />
      <SecurityCenter />
      <DesktopWindowManager initialApp="camera" standalone />
    </main>
  );
}
