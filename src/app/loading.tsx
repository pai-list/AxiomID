import { ShieldCheck } from "lucide-react";

export default function Loading() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading AxiomID"
      className="relative flex min-h-dvh w-full flex-col items-center justify-between overflow-hidden bg-[#10131a] p-6 text-[#fafafa] select-none"
    >
      {/* Dual radial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 blur-[28px] bg-[radial-gradient(circle_at_38%_38%,rgba(6,182,212,0.14),transparent_46%),radial-gradient(circle_at_64%_52%,rgba(99,102,241,0.13),transparent_48%)]"
      />
      {/* Masked 44px architectural grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[linear-gradient(to_right,rgba(66,71,84,0.14)_1px,transparent_1px),linear-gradient(to_bottom,rgba(66,71,84,0.14)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:radial-gradient(ellipse_75%_70%_at_50%_45%,#000_35%,transparent_100%)]"
      />

      {/* Top Aura OS Brand Header */}
      <header className="relative z-10 flex w-full items-center gap-2.5">
        <span
          aria-hidden="true"
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-cyan-400/50 bg-cyan-500/15 text-xs font-bold text-cyan-200 shadow-[0_0_16px_rgba(34,211,238,0.28)]"
        >
          ◉
        </span>
        <span className="text-sm font-semibold tracking-tight text-white/95">Aura OS</span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-[0.08em] text-emerald-300 uppercase">
          <i className="h-1.5 w-1.5 rounded-full bg-current animate-pulse motion-reduce:animate-none" aria-hidden="true" />
          AuraOS · LIVE
        </span>
      </header>

      {/* Center Sovereign Shield Crest + Wordmark */}
      <div className="relative z-10 flex flex-col items-center gap-6">
        <div className="relative flex h-28 w-28 items-center justify-center">
          <div
            aria-hidden="true"
            className="absolute inset-0 rotate-[10deg] rounded-[28px] border-[3px] border-slate-300/75"
          />
          <div className="relative flex h-24 w-24 items-center justify-center rounded-[24px] border-[3px] border-white/95 bg-[#10131a]/80 shadow-[0_0_40px_rgba(34,211,238,0.22)]">
            <ShieldCheck className="h-11 w-11 text-cyan-200" strokeWidth={2.1} aria-hidden="true" />
          </div>
        </div>
        <span className="font-sans text-3xl sm:text-5xl font-bold tracking-tight text-white">
          AxiomID.app
        </span>
      </div>

      {/* Bottom Boot Stage Pills & Progress Shimmer */}
      <footer className="relative z-10 flex flex-col items-center gap-3 pb-4">
        <p className="font-mono text-[11px] sm:text-xs tracking-[0.24em] text-slate-400 uppercase">
          AURAOS · SOVEREIGN AGENT OS
        </p>
        <ul aria-label="Boot stages" className="flex flex-wrap justify-center gap-2">
          {["PiVerify DID", "AuraOS Desktop", "Pi MCP Ready"].map((label) => (
            <li
              key={label}
              className="flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-[#14171e]/75 px-2.5 py-0.5 text-[10px] font-medium text-cyan-100 backdrop-blur-xl"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse motion-reduce:animate-none" />
              {label}
            </li>
          ))}
        </ul>
        <div className="mt-1 h-[2px] w-40 overflow-hidden rounded-full bg-[#1f2430]">
          <div className="aura-loading-shimmer h-full w-2/5 rounded-full bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.7)]" />
        </div>
      </footer>
    </div>
  );
}
