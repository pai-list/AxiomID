'use client'
import { useState } from 'react'
import { InductHero } from '@/components/pai/InductHero'
import { EndpointsGrid } from '@/components/pai/EndpointsGrid'
import { WhyPai } from '@/components/pai/WhyPai'
import { InductTerminalDemo } from '@/components/pai/InductTerminalDemo'
import { InductFooter } from '@/components/pai/InductFooter'

export default function InductPage() {
  const [realMode, setRealMode] = useState(false)
  const [showArch, setShowArch] = useState(false)
  const [viewMode, setViewMode] = useState<'graph' | 'canvas' | 'split'>('canvas')

  return (
    <main style={{ background: 'var(--bg-deepest)', minHeight: '100vh', color: 'var(--text-primary)', overflow: 'hidden' }}>
      {/* Mode toggle bar */}
      <div className="fixed top-0 left-0 right-0 z-50 flex items-center justify-center gap-4 p-3"
        style={{ background: 'rgba(10,10,15,0.9)', backdropFilter: 'blur(12px)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <span className="text-[10px] font-mono uppercase tracking-widest" style={{ color: 'var(--text-tertiary)' }}>Execution Mode</span>
        <button onClick={() => setRealMode(false)}
          className="px-3 py-1.5 rounded-lg text-[10px] font-mono tracking-wider transition-all"
          style={{
            background: !realMode ? 'rgba(57,255,20,0.15)' : 'rgba(255,255,255,0.04)',
            color: !realMode ? '#39FF14' : 'var(--text-tertiary)',
            border: `1px solid ${!realMode ? 'rgba(57,255,20,0.3)' : 'rgba(255,255,255,0.08)'}`,
          }}>
          ◇ Simulated
        </button>
        <button onClick={() => setRealMode(true)}
          className="px-3 py-1.5 rounded-lg text-[10px] font-mono tracking-wider transition-all"
          style={{
            background: realMode ? 'rgba(107,91,255,0.15)' : 'rgba(255,255,255,0.04)',
            color: realMode ? '#6b5bff' : 'var(--text-tertiary)',
            border: `1px solid ${realMode ? 'rgba(107,91,255,0.3)' : 'rgba(255,255,255,0.08)'}`,
          }}>
          ⚡ Real (ZeroLang + packnplay)
        </button>
        <span className="text-[9px] font-mono" style={{ color: realMode ? '#6b5bff' : '#39FF14', opacity: 0.5 }}>
          {realMode ? 'zero.graph is the program' : '7-state self-play loop'}
        </span>
      </div>

      {/* View Mode Toggle */}
      <div className="fixed top-16 left-4 z-50 flex items-center gap-2 p-2 pointer-events-auto"
        style={{ background: 'rgba(10,10,15,0.9)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px' }}>
        <span className="text-[10px] font-mono uppercase tracking-widest" style={{ color: 'var(--text-tertiary)' }}>VIEW</span>
        <button onClick={() => setViewMode('graph')}
          className={`px-3 py-1.5 rounded-lg text-[10px] font-mono tracking-wider transition-all ${viewMode === 'graph' ? 'bg-[#39FF14]/20 text-[#39FF14] border-[#39FF14]/40' : 'bg-white/5 text-white/40 border-white/10'}`}
        >
          GRAPH
        </button>
        <button onClick={() => setViewMode('canvas')}
          className={`px-3 py-1.5 rounded-lg text-[10px] font-mono tracking-wider transition-all ${viewMode === 'canvas' ? 'bg-[#6B5BFF]/20 text-[#6B5BFF] border-[#6B5BFF]/40' : 'bg-white/5 text-white/40 border-white/10'}`}
        >
          CANVAS
        </button>
        <button onClick={() => setViewMode('split')}
          className={`px-3 py-1.5 rounded-lg text-[10px] font-mono tracking-wider transition-all ${viewMode === 'split' ? 'bg-[#F7A41D]/20 text-[#F7A41D] border-[#F7A41D]/40' : 'bg-white/5 text-white/40 border-white/10'}`}
        >
          SPLIT
        </button>
      </div>

      {/* Architecture toggle */}
      <div className="fixed top-16 right-4 z-50 pointer-events-auto">
        <button onClick={() => setShowArch(!showArch)}
          className="px-4 py-2 rounded-xl font-mono text-[10px] tracking-wider transition-all"
          style={{
            background: showArch ? 'rgba(57,255,20,0.15)' : 'rgba(255,255,255,0.04)',
            color: showArch ? '#39FF14' : 'var(--text-tertiary)',
            border: `1px solid ${showArch ? 'rgba(57,255,20,0.3)' : 'rgba(255,255,255,0.08)'}`,
          }}>
        {showArch ? 'HIDE' : 'SHOW'} GRAPH ARCH
        </button>
      </div>

      <div style={{ background: 'var(--bg-deepest)', minHeight: '100vh', color: 'var(--text-primary)', overflow: 'hidden' }}>
        <InductHero />
        <EndpointsGrid />
        <WhyPai />
        <InductTerminalDemo />
        <InductFooter />
      </div>
    </main>
  )
}

