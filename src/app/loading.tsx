import { ShieldCheck } from "lucide-react";

export default function Loading() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading AxiomID"
      className="relative min-h-screen overflow-hidden bg-[#070b14] bg-grid p-6 sm:p-8 flex flex-col justify-center animate-fadeIn"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(6,182,212,0.12)_0%,transparent_60%)]"
      />
      <div className="relative mx-auto w-full max-w-4xl space-y-6">
        {/* Branded AuraOS Loading Header */}
        <div className="bento-card relative overflow-hidden border border-white/12 bg-[#0d1323]/80 p-6 sm:p-8 backdrop-blur-2xl">
          <div className="absolute inset-x-0 top-0 h-1 overflow-hidden bg-white/[0.06]">
            <div className="aura-loading-shimmer h-full w-2/5 rounded-full bg-gradient-to-r from-cyan-400 via-blue-400 to-emerald-400" />
          </div>
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-cyan-400/30 bg-cyan-500/15 shadow-[0_0_24px_rgba(6,182,212,0.2)]">
              <ShieldCheck className="h-6 w-6 text-cyan-300" />
            </div>
            <div className="flex-1 space-y-2">
              <div className="flex items-center gap-2">
                <span className="font-sans text-sm font-bold tracking-widest text-white">
                  AXIOM<span className="text-cyan-300">ID</span>
                </span>
                <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                  AuraOS · LIVE
                </span>
              </div>
              <div className="h-3 w-3/5 rounded-full bg-glass animate-pulse" />
            </div>
          </div>
        </div>

        {/* Bento Skeleton Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="bento-card relative overflow-hidden border border-white/10 bg-[#0d1323]/70 p-6 backdrop-blur-xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="h-8 w-8 rounded-xl bg-glass animate-pulse" />
                <div className="h-4 w-16 rounded-full bg-glass animate-pulse" />
              </div>
              <div className="h-5 w-2/3 rounded-lg bg-glass animate-pulse mb-2.5" />
              <div className="h-3.5 w-full rounded-lg bg-glass animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
