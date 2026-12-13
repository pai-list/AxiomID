"use client";

import React from "react";
import { ExternalLink, ShieldCheck, Sparkles, X } from "lucide-react";

interface PiConnectFallbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExploreDemo: () => void;
  piNetUrl?: string;
}

export function PiConnectFallbackModal({
  isOpen,
  onClose,
  onExploreDemo,
  piNetUrl = "https://axiomid.pinet.com",
}: PiConnectFallbackModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pi-connect-fallback-title"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-white/15 bg-zinc-950 p-6 text-zinc-100 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/15 text-amber-300">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2
              id="pi-connect-fallback-title"
              className="text-base font-semibold tracking-tight text-white"
            >
              Open in Pi Browser
            </h2>
            <p className="text-xs text-zinc-400">
              PiNet Deep Link &amp; Sovereign Demo Mode
            </p>
          </div>
        </div>

        <p className="mb-5 text-sm leading-relaxed text-zinc-300">
          Live Pi Network wallet authentication and Pi Payments run inside{" "}
          <span className="font-semibold text-amber-300">Pi Browser</span>. You
          can launch AxiomID directly via PiNet or explore the full dashboard in
          Demo Mode right now.
        </p>

        <div className="flex flex-col gap-2.5">
          <a
            href={piNetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-sm font-semibold text-zinc-950 hover:bg-amber-400 transition-colors"
          >
            <span>Open in Pi Browser (PiNet)</span>
            <ExternalLink className="h-4 w-4" />
          </a>

          <button
            type="button"
            onClick={() => {
              onExploreDemo();
              onClose();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-3 text-sm font-semibold text-cyan-200 hover:bg-cyan-500/25 transition-colors"
          >
            <Sparkles className="h-4 w-4" />
            <span>EXPLORE DEMO MODE</span>
          </button>
        </div>
      </div>
    </div>
  );
}
