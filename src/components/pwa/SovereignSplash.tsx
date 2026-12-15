"use client";

import { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ShieldCheck, Sparkles, Cpu } from "lucide-react";
import { useLanguage, type Language } from "@/app/context/language-context";

const SPLASH_LOCALE: Record<
  Language,
  {
    subtitle: string;
    initializing: string;
    skip: string;
    stages: readonly [string, string, string];
  }
> = {
  en: {
    subtitle: "AuraOS · Sovereign Agent Operating System",
    initializing: "Verifying sovereign workspace & MCP bridges...",
    skip: "Skip",
    stages: ["PiVerify DID", "AuraOS Desktop", "Pi MCP Ready"],
  },
  ar: {
    subtitle: "AuraOS · نظام تشغيل الوكلاء السيادي",
    initializing: "جارٍ تهيئة مساحة العمل السيادية وجسور MCP...",
    skip: "تخطي",
    stages: ["هوية PiVerify", "سطح AuraOS", "جاهزية Pi MCP"],
  },
  zh: {
    subtitle: "AuraOS · 主权智能体操作系统",
    initializing: "正在初始化主权工作区与 MCP 桥接...",
    skip: "跳过",
    stages: ["PiVerify 身份", "AuraOS 桌面", "Pi MCP 就绪"],
  },
  hi: {
    subtitle: "AuraOS · सॉवरेन एजेंट ऑपरेटिंग सिस्टम",
    initializing: "सॉवरेन वर्कस्पेस और MCP ब्रिज प्रारंभ हो रहे हैं...",
    skip: "छोड़ें",
    stages: ["PiVerify DID", "AuraOS डेस्कटॉप", "Pi MCP तैयार"],
  },
};

export default function SovereignSplash() {
  const { language } = useLanguage();
  const lang: Language =
    language === "ar" || language === "zh" || language === "hi" ? language : "en";
  const copy = SPLASH_LOCALE[lang];
  const [isVisible, setIsVisible] = useState(false);
  const [activeStage, setActiveStage] = useState(0);

  const dismiss = useCallback(() => {
    setIsVisible(false);
  }, []);

  useEffect(() => {
    // Only show once per session and never block reduced-motion users.
    if (typeof window === "undefined") return;
    if (sessionStorage.getItem("axiom_splash_shown") === "true") return;
    const prefersReduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    sessionStorage.setItem("axiom_splash_shown", "true");
    if (prefersReduced) return;

    const initTimer = setTimeout(() => {
      setIsVisible(true);
    }, 0);
    const stage1Timer = setTimeout(() => setActiveStage(1), 360);
    const stage2Timer = setTimeout(() => setActiveStage(2), 740);
    const dismissTimer = setTimeout(() => {
      setIsVisible(false);
    }, 1200);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsVisible(false);
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      clearTimeout(initTimer);
      clearTimeout(stage1Timer);
      clearTimeout(stage2Timer);
      clearTimeout(dismissTimer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          role="status"
          aria-busy="true"
          aria-label={copy.initializing}
          data-testid="sovereign-splash"
          dir={lang === "ar" ? "rtl" : "ltr"}
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.015, transition: { duration: 0.38, ease: [0.16, 1, 0.3, 1] } }}
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden bg-[#070b14] px-6 text-white"
        >
          {/* Ambient aurora backdrop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,rgba(6,182,212,0.16)_0%,rgba(139,92,246,0.08)_38%,transparent_72%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:36px_36px] [mask-image:radial-gradient(circle_at_center,black_30%,transparent_75%)]"
          />

          {/* Skip control so user is never trapped */}
          <button
            type="button"
            onClick={dismiss}
            data-testid="sovereign-splash-skip"
            className="absolute right-5 top-5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 font-mono text-[11px] font-medium text-white/70 backdrop-blur-xl transition-colors hover:border-cyan-400/40 hover:bg-white/[0.12] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            {copy.skip}
          </button>

          <motion.div
            initial={{ scale: 0.92, opacity: 0, y: 8 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="relative flex w-full max-w-sm flex-col items-center text-center"
          >
            {/* Concentric macOS/AuraOS Orbital Crest */}
            <div className="relative mb-6 flex h-24 w-24 items-center justify-center">
              <motion.div
                aria-hidden="true"
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 8, ease: "linear" }}
                className="absolute inset-0 rounded-[28px] border border-cyan-400/35 bg-gradient-to-br from-cyan-500/15 via-blue-500/10 to-purple-500/15 shadow-[0_0_40px_rgba(6,182,212,0.22)]"
              />
              <div className="relative flex h-16 w-16 items-center justify-center rounded-[20px] border border-white/20 bg-[#0c1222]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] backdrop-blur-2xl">
                <ShieldCheck className="h-8 w-8 text-cyan-300 drop-shadow-[0_0_12px_rgba(34,211,238,0.65)]" />
              </div>
            </div>

            <h2 className="font-sans text-2xl font-bold tracking-[0.18em] text-white">
              AXIOM<span className="bg-gradient-to-r from-cyan-300 to-emerald-300 bg-clip-text text-transparent">ID</span>
            </h2>
            <p className="mt-1.5 font-sans text-xs text-white/60">
              {copy.subtitle}
            </p>

            {/* Smooth Sliding Shimmer Progress Track */}
            <div className="mt-6 h-1.5 w-56 overflow-hidden rounded-full border border-white/10 bg-white/[0.06]">
              <div className="aura-loading-shimmer h-full w-2/5 rounded-full bg-gradient-to-r from-cyan-400 via-blue-400 to-emerald-400 shadow-[0_0_12px_rgba(34,211,238,0.6)]" />
            </div>

            {/* 3-Stage Subsystem Boot Pills */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5">
              {copy.stages.map((label, idx) => {
                const isReady = activeStage >= idx;
                const StageIcon = idx === 0 ? ShieldCheck : idx === 1 ? Sparkles : Cpu;
                return (
                  <span
                    key={label}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[10px] transition-all duration-300 ${
                      isReady
                        ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                        : "border-white/10 bg-white/[0.04] text-white/40"
                    }`}
                  >
                    <StageIcon className="h-3 w-3" />
                    {label}
                  </span>
                );
              })}
            </div>

            <p className="mt-4 font-mono text-[10px] tracking-wide text-white/45">
              {copy.initializing}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
