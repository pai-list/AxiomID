import { ShieldCheck } from "lucide-react";

export default function RouteLoadingSkeleton() {
  return (
    <div
      className="relative min-h-screen bg-grid flex items-center justify-center p-4 animate-fadeIn overflow-hidden"
      role="status"
      aria-busy="true"
      aria-label="Page loading"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(6,182,212,0.1)_0%,transparent_60%)]"
      />
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-white/12 bg-[#0c1222]/85 p-6 shadow-[0_24px_64px_rgba(0,0,0,0.55)] backdrop-blur-2xl">
        {/* Top sliding shimmer progress bar */}
        <div className="absolute inset-x-0 top-0 h-1 overflow-hidden bg-white/[0.06]">
          <div className="aura-loading-shimmer h-full w-2/5 rounded-full bg-gradient-to-r from-cyan-400 via-blue-400 to-emerald-400" />
        </div>

        {/* Branded AxiomID crest */}
        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-500/15">
              <ShieldCheck className="h-4 w-4 text-cyan-300" />
            </div>
            <div className="leading-tight">
              <p className="font-sans text-xs font-bold tracking-widest text-white">
                AXIOM<span className="text-cyan-300">ID</span>
              </p>
              <p className="font-mono text-[10px] text-white/45">AuraOS · Sovereign Runtime</p>
            </div>
          </div>
          <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" aria-hidden="true" />
        </div>

        {/* Preserves the 4 canonical bg-glass skeleton bars */}
        <div className="animate-pulse space-y-3.5 w-full">
          <div className="h-7 bg-glass rounded-lg w-1/3" />
          <div className="h-4 bg-glass rounded-lg w-2/3" />
          <div className="h-4 bg-glass rounded-lg w-1/2" />
          <div className="h-28 bg-glass rounded-xl w-full" />
        </div>
      </div>
    </div>
  );
}
