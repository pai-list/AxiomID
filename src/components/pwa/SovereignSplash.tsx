"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLanguage, type Language } from "@/app/context/language-context";

type BootStageId = "did" | "desktop" | "mcp";
type BootStageState = "pending" | "active" | "ok" | "error";
type LiveState = "booting" | "live" | "error";

interface AuraBootApi {
  setProgress: (progress: number, label?: string) => void;
  setStage: (stage: BootStageId, state: BootStageState) => void;
  fail: (stage: BootStageId, message?: string) => void;
  complete: () => void;
}

declare global {
  interface Window {
    AuraBoot?: AuraBootApi;
    __AURA_DRIVEN__?: boolean;
  }
}

const SPLASH_LOCALE: Record<
  Language,
  {
    tagline: string;
    initializing: string;
    ready: string;
    skip: string;
    booting: string;
    live: string;
    error: string;
    stages: Record<BootStageId, string>;
    demoLabels: readonly [number, string][];
  }
> = {
  en: {
    tagline: "AURAOS · SOVEREIGN AGENT OS",
    initializing: "Verifying sovereign workspace & MCP bridges...",
    ready: "Aura OS Ready · AxiomID.app",
    skip: "Skip",
    booting: "BOOTING",
    live: "LIVE",
    error: "ERROR",
    stages: {
      did: "PiVerify DID",
      desktop: "AuraOS Desktop",
      mcp: "Pi MCP Ready",
    },
    demoLabels: [
      [0, "Verifying sovereign workspace & MCP bridges..."],
      [30, "Resolving PiVerify DID..."],
      [64, "Starting AuraOS Desktop..."],
      [92, "Binding Pi MCP bridges..."],
    ],
  },
  ar: {
    tagline: "AURAOS · نظام تشغيل الوكلاء السيادي",
    initializing: "جارٍ التحقق من مساحة العمل السيادية وجسور MCP...",
    ready: "نظام Aura OS جاهز · AxiomID.app",
    skip: "تخطي",
    booting: "جارٍ التشغيل",
    live: "مباشر",
    error: "خطأ",
    stages: {
      did: "PiVerify DID",
      desktop: "سطح AuraOS",
      mcp: "جاهزية Pi MCP",
    },
    demoLabels: [
      [0, "جارٍ التحقق من مساحة العمل السيادية وجسور MCP..."],
      [30, "جارٍ التحقق من هوية PiVerify DID..."],
      [64, "جارٍ تشغيل سطح مكتب AuraOS..."],
      [92, "جارٍ ربط جسور Pi MCP..."],
    ],
  },
  zh: {
    tagline: "AURAOS · 主权智能体操作系统",
    initializing: "正在验证主权工作区与 MCP 桥接...",
    ready: "Aura OS 已就绪 · AxiomID.app",
    skip: "跳过",
    booting: "启动中",
    live: "已就绪",
    error: "错误",
    stages: {
      did: "PiVerify 身份",
      desktop: "AuraOS 桌面",
      mcp: "Pi MCP 就绪",
    },
    demoLabels: [
      [0, "正在验证主权工作区与 MCP 桥接..."],
      [30, "正在解析 PiVerify DID..."],
      [64, "正在启动 AuraOS 桌面..."],
      [92, "正在绑定 Pi MCP 桥接..."],
    ],
  },
  hi: {
    tagline: "AURAOS · सॉवरेन एजेंट ऑपरेटिंग सिस्टम",
    initializing: "सॉवरेन वर्कस्पेस और MCP ब्रिज सत्यापित हो रहे हैं...",
    ready: "Aura OS तैयार · AxiomID.app",
    skip: "छोड़ें",
    booting: "बूटिंग",
    live: "लाइव",
    error: "त्रुटि",
    stages: {
      did: "PiVerify DID",
      desktop: "AuraOS डेस्कटॉप",
      mcp: "Pi MCP तैयार",
    },
    demoLabels: [
      [0, "सॉवरेन वर्कस्पेस और MCP ब्रिज सत्यापित हो रहे हैं..."],
      [30, "PiVerify DID सत्यापित हो रहा है..."],
      [64, "AuraOS डेस्कटॉप शुरू हो रहा है..."],
      [92, "Pi MCP ब्रिज जुड़ रहे हैं..."],
    ],
  },
};

const STAGE_ORDER: readonly BootStageId[] = ["did", "desktop", "mcp"];
export const SPLASH_MIN_DISPLAY_MS = 4500;
export const SPLASH_REDUCED_MOTION_MIN_MS = 2500;
export const SPLASH_READY_HOLD_MS = 950;
export const SPLASH_SAFETY_CAP_MS = 6500;
const MAX_PARTICLES = 3200;
const LEVELS = 10;
const REPULSE = 95;
const REPULSE_SQ = REPULSE * REPULSE;
const GLOW = 210;
const GLOW_SQ = GLOW * GLOW;
const DT = 1 / 60;
const WAVE_W = 70;
const BASE_RGB: readonly [number, number, number] = [238, 242, 248];
const ACCENT_RGB: readonly [number, number, number] = [34, 211, 238];
const PARTICLE_COLORS = Array.from({ length: LEVELS + 1 }, (_, i) => {
  const t = i / LEVELS;
  const r = Math.round(BASE_RGB[0] + (ACCENT_RGB[0] - BASE_RGB[0]) * t);
  const g = Math.round(BASE_RGB[1] + (ACCENT_RGB[1] - BASE_RGB[1]) * t);
  const b = Math.round(BASE_RGB[2] + (ACCENT_RGB[2] - BASE_RGB[2]) * t);
  return `rgb(${r},${g},${b})`;
});

function roundRectPath(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rad, y);
  c.lineTo(x + w - rad, y);
  c.quadraticCurveTo(x + w, y, x + w, y + rad);
  c.lineTo(x + w, y + h - rad);
  c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  c.lineTo(x + rad, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - rad);
  c.lineTo(x, y + rad);
  c.quadraticCurveTo(x, y, x + rad, y);
  c.closePath();
}

const SovereignSplashActive = memo(function SovereignSplashActive({
  onDismiss,
}: {
  onDismiss: () => void;
}) {
  const { language } = useLanguage();
  const lang: Language =
    language === "ar" || language === "zh" || language === "hi" ? language : "en";
  const copy = SPLASH_LOCALE[lang];
  const copyRef = useRef(copy);
  const onDismissRef = useRef(onDismiss);

  useEffect(() => {
    copyRef.current = copy;
  }, [copy]);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  const [liveState, setLiveState] = useState<LiveState>("booting");
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState(copy.initializing);
  const [isError, setIsError] = useState(false);
  const [stages, setStages] = useState<Record<BootStageId, BootStageState>>({
    did: "pending",
    desktop: "pending",
    mcp: "pending",
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLElement | null>(null);
  const triggerWaveRef = useRef<(() => void) | null>(null);

  // Interactive Particle-Logo Canvas & Boot State Controller
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("aura:surface-active", {
        detail: { id: "sovereign-splash", active: true, opaque: true },
      }),
    );
    const canvas = canvasRef.current;
    const overlay = overlayRef.current;
    if (!canvas) return;

    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext("2d");
    } catch {
      ctx = null;
    }

    const reduceMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = 0;
    let H = 0;
    let dpr = 1;
    let N = 0;
    let psize = 1.45;
    let curStep = 3;
    let minStep = 0;
    let X = new Float32Array(0);
    let Y = new Float32Array(0);
    let TX = new Float32Array(0);
    let TY = new Float32Array(0);
    let VX = new Float32Array(0);
    let VY = new Float32Array(0);
    let EASE = new Float32Array(0);
    let FRIC = new Float32Array(0);
    let LVL = new Uint8Array(0);
    let logo = { cx: 0, cy: 0 };
    let rafId = 0;
    let lastT = 0;
    let acc = 0;
    let perf = { frames: 0, sum: 0, checked: false };
    const buckets: number[][] = Array.from({ length: LEVELS + 1 }, () => []);
    const pointer = { x: -9999, y: -9999, active: false };
    const wave = { on: false, r: 0, max: 0 };
    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;

    const build = (scatter: boolean) => {
      if (!ctx || W === 0 || H === 0) return;
      const off = document.createElement("canvas");
      off.width = W;
      off.height = H;
      const o = off.getContext("2d", { willReadFrequently: true });
      if (!o) return;

      const small = W < 600;
      const areaTop = 56;
      const overlayTop = overlay ? overlay.getBoundingClientRect().top : H - 150;
      const areaBottom = Math.max(areaTop + 160, overlayTop - 12);
      const areaH = areaBottom - areaTop;
      const badge = Math.max(64, Math.min(126, Math.min(W, H) * 0.19, areaH * 0.34));
      const font = Math.max(28, Math.min(72, W * (small ? 0.115 : 0.068), areaH * 0.16));
      const above = badge * 0.565;
      const below = badge * 0.96 + font * 0.98;
      const cx = W / 2;
      const by = areaTop + (areaH - (above + below)) / 2 + above;
      logo = { cx, cy: by - above + (above + below) / 2 };

      // Rotated outer frame
      o.save();
      o.translate(cx, by);
      o.rotate(Math.PI / 18);
      const outer = badge * 1.13;
      roundRectPath(o, -outer / 2, -outer / 2, outer, outer, outer * 0.24);
      o.strokeStyle = "#d1d5db";
      o.lineWidth = Math.max(2.5, badge * 0.036);
      o.stroke();
      o.restore();

      // Inner badge + shield + check
      o.save();
      o.translate(cx, by);
      roundRectPath(o, -badge / 2, -badge / 2, badge, badge, badge * 0.23);
      o.strokeStyle = "#fff";
      o.lineWidth = Math.max(3.5, badge * 0.048);
      o.stroke();

      const s = badge * 0.3;
      o.beginPath();
      o.moveTo(0, -s * 1.12);
      o.lineTo(s * 0.96, -s * 0.68);
      o.lineTo(s * 0.96, s * 0.12);
      o.bezierCurveTo(s * 0.96, s * 0.72, s * 0.38, s * 1.05, 0, s * 1.24);
      o.bezierCurveTo(-s * 0.38, s * 1.05, -s * 0.96, s * 0.72, -s * 0.96, s * 0.12);
      o.lineTo(-s * 0.96, -s * 0.68);
      o.closePath();
      o.lineWidth = Math.max(3.5, badge * 0.055);
      o.lineJoin = "round";
      o.stroke();

      o.beginPath();
      o.moveTo(-s * 0.38, s * 0.02);
      o.lineTo(-s * 0.08, s * 0.34);
      o.lineTo(s * 0.44, -s * 0.26);
      o.lineWidth = Math.max(4, badge * 0.06);
      o.lineCap = "round";
      o.stroke();
      o.restore();

      // Wordmark
      o.font = `700 ${font}px "Inter", system-ui, -apple-system, sans-serif`;
      o.textAlign = "center";
      o.textBaseline = "middle";
      o.fillStyle = "#fff";
      o.fillText("AxiomID.app", cx, by + badge * 0.96 + font * 0.48);

      const data = o.getImageData(0, 0, W, H).data;
      const sample = (st: number) => {
        const a: number[] = [];
        for (let y = 0; y < H; y += st) {
          for (let x = 0; x < W; x += st) {
            if (data[(y * W + x) * 4 + 3] > 125) a.push(x, y);
          }
        }
        return a;
      };
      let step = Math.max(minStep, small ? 2 : 3);
      let pts = sample(step);
      while (pts.length / 2 > MAX_PARTICLES && step < 6) {
        step += 1;
        pts = sample(step);
      }
      curStep = step;
      psize = step <= 2 ? 1.25 : 1.45;

      N = pts.length / 2;
      X = new Float32Array(N);
      Y = new Float32Array(N);
      TX = new Float32Array(N);
      TY = new Float32Array(N);
      VX = new Float32Array(N);
      VY = new Float32Array(N);
      EASE = new Float32Array(N);
      FRIC = new Float32Array(N);
      LVL = new Uint8Array(N);

      for (let i = 0; i < N; i += 1) {
        const tx = pts[i * 2] + (Math.random() - 0.5) * 0.9;
        const ty = pts[i * 2 + 1] + (Math.random() - 0.5) * 0.9;
        TX[i] = tx;
        TY[i] = ty;
        if (scatter) {
          const a = Math.random() * Math.PI * 2;
          const d = 60 + Math.random() * Math.min(W, H) * 0.36;
          X[i] = logo.cx + Math.cos(a) * d;
          Y[i] = logo.cy + Math.sin(a) * d;
        } else {
          X[i] = tx;
          Y[i] = ty;
        }
        EASE[i] = 0.065 + Math.random() * 0.035;
        FRIC[i] = 0.84 + Math.random() * 0.03;
      }
      perf = { frames: 0, sum: 0, checked: false };
    };

    const physics = () => {
      const usePointer = pointer.active && !reduceMotion;
      if (wave.on) {
        wave.r += 15;
        if (wave.r > wave.max + WAVE_W) wave.on = false;
      }
      for (let i = 0; i < N; i += 1) {
        let x = X[i];
        let y = Y[i];
        let vx = VX[i];
        let vy = VY[i];
        let blend = 0;

        if (usePointer) {
          const dx = x - pointer.x;
          const dy = y - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < GLOW_SQ) {
            const d = Math.sqrt(d2);
            if (d2 < REPULSE_SQ && d2 > 0.001) {
              const push = ((REPULSE - d) / REPULSE) * 8.8;
              vx += (dx / d) * push;
              vy += (dy / d) * push;
            }
            blend = Math.min(1, Math.max(0, 1 - d / GLOW) * 1.45);
          }
        }

        if (wave.on) {
          const dx = x - logo.cx;
          const dy = y - logo.cy;
          const d = Math.sqrt(dx * dx + dy * dy) || 1;
          const k = 1 - Math.abs(d - wave.r) / WAVE_W;
          if (k > 0) {
            if (k > blend) blend = k;
            vx += (dx / d) * k * 0.9;
            vy += (dy / d) * k * 0.9;
          }
        }

        vx = (vx + (TX[i] - x) * EASE[i]) * FRIC[i];
        vy = (vy + (TY[i] - y) * EASE[i]) * FRIC[i];
        x += vx;
        y += vy;

        const sp = Math.abs(vx) + Math.abs(vy);
        if (sp > 2.2) {
          const b = Math.min(1, (sp - 2.2) / 6);
          if (b > blend) blend = b;
        }

        X[i] = x;
        Y[i] = y;
        VX[i] = vx;
        VY[i] = vy;
        LVL[i] = Math.round(blend * LEVELS);
      }
    };

    const draw = () => {
      if (!ctx) return;
      ctx.clearRect(0, 0, W, H);
      for (let l = 0; l <= LEVELS; l += 1) buckets[l].length = 0;
      for (let i = 0; i < N; i += 1) buckets[LVL[i]].push(i);
      for (let l = 0; l <= LEVELS; l += 1) {
        const b = buckets[l];
        if (!b.length) continue;
        ctx.fillStyle = PARTICLE_COLORS[l];
        for (let j = 0; j < b.length; j += 1) {
          const i = b[j];
          ctx.fillRect(X[i], Y[i], psize, psize);
        }
      }
    };

    const frame = (t: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (t - lastT) / 1000 || DT);
      lastT = t;
      acc += dt;
      let n = 0;
      while (acc >= DT && n < 2) {
        physics();
        acc -= DT;
        n += 1;
      }
      if (n === 2) acc = 0;
      draw();

      if (!perf.checked) {
        perf.frames += 1;
        perf.sum += dt;
        if (perf.frames >= 90) {
          perf.checked = true;
          if (perf.sum / perf.frames > 0.026 && curStep < 6) {
            minStep = curStep + 1;
            build(false);
          }
        }
      }
    };

    const start = () => {
      if (rafId || !ctx) return;
      lastT = performance.now();
      acc = 0;
      rafId = requestAnimationFrame(frame);
    };

    const stop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const resize = (scatter: boolean) => {
      if (!ctx) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = Math.floor(window.innerWidth);
      H = Math.floor(window.innerHeight);
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      wave.max = Math.hypot(W, H) / 2;
      build(scatter);
    };

    const burst = (power: number) => {
      if (reduceMotion) return;
      for (let i = 0; i < N; i += 1) {
        const a = Math.atan2(Y[i] - logo.cy, X[i] - logo.cx) + (Math.random() - 0.5) * 0.6;
        const f = (0.4 + Math.random() * 0.9) * power;
        VX[i] += Math.cos(a) * f;
        VY[i] += Math.sin(a) * f;
      }
    };

    triggerWaveRef.current = () => {
      if (!reduceMotion) {
        wave.r = 0;
        wave.on = true;
      }
    };

    const onVisibility = () => (document.hidden ? stop() : start());
    const onResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => resize(false), 120);
    };
    const pointerOff = () => {
      pointer.active = false;
      pointer.x = -9999;
      pointer.y = -9999;
    };
    const pointerAt = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };
    const onPointerDown = (e: PointerEvent) => {
      pointerAt(e);
      burst(12);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") pointerOff();
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", onResize);
    canvas.addEventListener("pointermove", pointerAt);
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointerleave", pointerOff);
    canvas.addEventListener("pointercancel", pointerOff);

    // Boot progression + public window.AuraBoot API (REAL live readiness probes — zero mock timers)
    const failed = new Set<BootStageId>();
    let ready = false;
    let apiTouched = false;
    let minHoldTimer: ReturnType<typeof setTimeout> | null = null;
    let autoDismissTimer: ReturnType<typeof setTimeout> | null = null;
    let safetyCapTimer: ReturnType<typeof setTimeout> | null = null;
    const probeController = new AbortController();
    const splashShownAt = performance.now();
    const minDisplayMs = reduceMotion ? SPLASH_REDUCED_MOTION_MIN_MS : SPLASH_MIN_DISPLAY_MS;

    const finish = () => {
      if (ready || disposed) return;
      ready = true;
      setIsError(false);
      setStatusText(copyRef.current.ready);
      setLiveState("live");
      triggerWaveRef.current?.();
      window.dispatchEvent(new CustomEvent("aura:ready"));
      autoDismissTimer = setTimeout(() => {
        if (!disposed) onDismissRef.current();
      }, SPLASH_READY_HOLD_MS);
    };

    const applyStage = (name: BootStageId, state: BootStageState) => {
      if (state === "error") failed.add(name);
      else failed.delete(name);
      setStages((prev) => (prev[name] === state ? prev : { ...prev, [name]: state }));
    };

    const applyProgress = (p: number, label?: string) => {
      const clamped = Math.max(0, Math.min(100, p));
      setProgress(clamped);
      if (label) setStatusText(label);
      if (clamped >= 100 && failed.size === 0) finish();
    };

    const applyFail = (stage: BootStageId, msg?: string) => {
      applyStage(stage, "error");
      setStatusText(msg || "Boot failed");
      setIsError(true);
      setLiveState("error");
    };

    const runRealBootProbes = () => {
      if (process.env.NODE_ENV === "test") return;

      const completed = new Set<BootStageId>();
      const markDone = (stage: BootStageId, ok: boolean) => {
        if (disposed || apiTouched || completed.has(stage)) return;
        completed.add(stage);
        applyStage(stage, ok ? "ok" : "error");
        const nextPct = Math.round((completed.size / STAGE_ORDER.length) * 100);
        const label =
          completed.size < STAGE_ORDER.length
            ? copyRef.current.demoLabels[Math.min(completed.size, copyRef.current.demoLabels.length - 1)]?.[1]
            : undefined;
        setProgress(nextPct);
        if (label) setStatusText(label);
        if (completed.size === STAGE_ORDER.length) {
          const remainingMinMs = Math.max(0, minDisplayMs - (performance.now() - splashShownAt));
          if (failed.size === 0) {
            if (remainingMinMs > 0) {
              minHoldTimer = setTimeout(() => {
                if (!disposed && !apiTouched) finish();
              }, remainingMinMs);
            } else {
              finish();
            }
          } else {
            setLiveState("error");
            autoDismissTimer = setTimeout(() => {
              if (!disposed) onDismissRef.current();
            }, Math.max(1200, remainingMinMs));
          }
        }
      };

      // Mark all stages actively verifying right away
      applyStage("did", "active");
      applyStage("desktop", "active");
      applyStage("mcp", "active");
      setStatusText(copyRef.current.initializing);

      // Stage 2: AuraOS Desktop shell hydration & DOM readiness
      if (document.readyState === "complete" || document.readyState === "interactive") {
        markDone("desktop", true);
      } else {
        window.addEventListener("DOMContentLoaded", () => markDone("desktop", true), { once: true });
      }

      // Stage 1: Real Edge runtime health check (/api/healthz)
      void fetch("/api/healthz", { cache: "no-store", signal: probeController.signal })
        .then((res) => markDone("did", res.ok))
        .catch(() => {
          if (!probeController.signal.aborted) markDone("did", false);
        });

      // Stage 3: Real MCP discovery manifest check (/mcp.json)
      void fetch("/mcp.json", { signal: probeController.signal })
        .then((res) => markDone("mcp", res.ok))
        .catch(() => {
          if (!probeController.signal.aborted) markDone("mcp", false);
        });

      // Safety cap so a slow mobile network never traps the user — dismiss honestly
      // without marking pending/failed checks as ok or emitting fake ready state.
      safetyCapTimer = setTimeout(() => {
        if (disposed || apiTouched || ready) return;
        probeController.abort();
        if (!disposed) onDismissRef.current();
      }, SPLASH_SAFETY_CAP_MS);
    };

    window.AuraBoot = {
      setProgress: (p, label) => {
        apiTouched = true;
        probeController.abort();
        if (minHoldTimer) clearTimeout(minHoldTimer);
        if (safetyCapTimer) clearTimeout(safetyCapTimer);
        applyProgress(p, label);
      },
      setStage: (stage, state) => {
        apiTouched = true;
        probeController.abort();
        if (minHoldTimer) clearTimeout(minHoldTimer);
        if (safetyCapTimer) clearTimeout(safetyCapTimer);
        applyStage(stage, state);
      },
      fail: (stage, msg) => {
        apiTouched = true;
        probeController.abort();
        if (minHoldTimer) clearTimeout(minHoldTimer);
        if (safetyCapTimer) clearTimeout(safetyCapTimer);
        applyFail(stage, msg);
      },
      complete: () => {
        apiTouched = true;
        probeController.abort();
        if (minHoldTimer) clearTimeout(minHoldTimer);
        if (safetyCapTimer) clearTimeout(safetyCapTimer);
        STAGE_ORDER.forEach((s) => applyStage(s, "ok"));
        applyProgress(100);
      },
    };

    if (ctx) {
      resize(!reduceMotion);
      start();
    }

    const driven =
      new URLSearchParams(window.location.search).has("driven") ||
      window.__AURA_DRIVEN__ === true;
    if (!driven) {
      runRealBootProbes();
    }

    return () => {
      disposed = true;
      stop();
      probeController.abort();
      if (resizeTimer) clearTimeout(resizeTimer);
      if (minHoldTimer) clearTimeout(minHoldTimer);
      if (autoDismissTimer) clearTimeout(autoDismissTimer);
      if (safetyCapTimer) clearTimeout(safetyCapTimer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onResize);
      canvas.removeEventListener("pointermove", pointerAt);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointerleave", pointerOff);
      canvas.removeEventListener("pointercancel", pointerOff);
      delete window.AuraBoot;
      window.dispatchEvent(
        new CustomEvent("aura:surface-active", {
          detail: { id: "sovereign-splash", active: false, opaque: true },
        }),
      );
    };
  }, []);

  const liveBadgeLabel =
    liveState === "live" ? copy.live : liveState === "error" ? copy.error : copy.booting;

  return (
        <motion.div
          role="status"
          aria-busy="true"
          aria-label={copy.initializing}
          data-testid="sovereign-splash"
          dir={lang === "ar" ? "rtl" : "ltr"}
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.38, ease: [0.16, 1, 0.3, 1] } }}
          className="fixed inset-0 z-[9999] h-dvh w-full overflow-hidden bg-[#10131a] text-[#fafafa] select-none"
        >
          {/* Atmosphere: dual radial glow + masked 44px grid */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 blur-[28px]"
            style={{
              background:
                "radial-gradient(circle at 38% 38%, rgba(6, 182, 212, 0.14), transparent 46%), radial-gradient(circle at 64% 52%, rgba(99, 102, 241, 0.13), transparent 48%)",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0"
            style={{
              backgroundImage:
                "linear-gradient(to right, rgba(66, 71, 84, 0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(66, 71, 84, 0.14) 1px, transparent 1px)",
              backgroundSize: "44px 44px",
              WebkitMaskImage:
                "radial-gradient(ellipse 75% 70% at 50% 45%, #000 35%, transparent 100%)",
              maskImage:
                "radial-gradient(ellipse 75% 70% at 50% 45%, #000 35%, transparent 100%)",
            }}
          />

          {/* Interactive Particle Logo Canvas */}
          <canvas
            ref={canvasRef}
            role="img"
            aria-label="AxiomID.app interactive particle logo"
            className="absolute inset-0 block h-full w-full touch-none cursor-crosshair"
          />

          {/* Top Header */}
          <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between px-4 sm:px-6 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#22d3ee]/50 bg-[#06b6d4]/15 text-xs font-bold text-[#67e8f9] shadow-[0_0_16px_rgba(34,211,238,0.28)]"
              >
                ◉
              </span>
              <span className="text-sm font-semibold tracking-tight text-white/95">
                Aura OS
              </span>
              <span
                data-state={liveState}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase transition-colors duration-300 ${
                  liveState === "live"
                    ? "border-[#10b981]/35 bg-[#10b981]/15 text-[#34d399]"
                    : liveState === "error"
                      ? "border-[#f87171]/40 bg-[#f87171]/12 text-[#f87171]"
                      : "border-[#fbbf24]/35 bg-[#fbbf24]/12 text-[#fbbf24]"
                }`}
              >
                <i className="h-1.5 w-1.5 rounded-full bg-current animate-pulse motion-reduce:animate-none" aria-hidden="true" />
                <b>{liveBadgeLabel}</b>
              </span>
            </div>

            <button
              type="button"
              onClick={onDismiss}
              data-testid="sovereign-splash-skip"
              className="pointer-events-auto min-h-[36px] rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 font-mono text-[11px] font-medium text-white/75 backdrop-blur-xl transition-colors hover:border-[#22d3ee]/45 hover:bg-white/[0.12] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22d3ee]"
            >
              {copy.skip}
            </button>
          </header>

          {/* Bottom Boot Telemetry Overlay */}
          <footer
            ref={overlayRef}
            className="pointer-events-none fixed inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-10 flex max-w-full flex-col items-center px-4"
          >
            <p className="m-0 text-center font-mono text-[clamp(11px,1.6vw,14px)] tracking-[0.24em] text-[#9ca3af] uppercase">
              {copy.tagline}
            </p>

            <ul className="m-0 mt-3 flex list-none flex-wrap justify-center gap-2 p-0" aria-label="Boot stages">
              {STAGE_ORDER.map((stageId) => {
                const st = stages[stageId];
                return (
                  <li
                    key={stageId}
                    data-stage={stageId}
                    data-state={st}
                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-medium backdrop-blur-xl transition-colors duration-300 ${
                      st === "ok"
                        ? "border-[#10b981]/45 bg-[#14171e]/72 text-[#6ee7b7]"
                        : st === "active"
                          ? "border-[#22d3ee]/45 bg-[#14171e]/72 text-[#a5f3fc]"
                          : st === "error"
                            ? "border-[#f87171]/50 bg-[#14171e]/72 text-[#fca5a5]"
                            : "border-[#424754]/65 bg-[#14171e]/72 text-[#9ca3af]"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${
                        st === "ok"
                          ? "bg-[#34d399]"
                          : st === "active"
                            ? "bg-[#22d3ee] animate-pulse"
                            : st === "error"
                              ? "bg-[#f87171]"
                              : "bg-[#6b7280]"
                      }`}
                      aria-hidden="true"
                    />
                    {copy.stages[stageId]}
                  </li>
                );
              })}
            </ul>

            <p
              aria-live="polite"
              className={`m-0 mt-2.5 min-h-[1.4em] text-center font-mono text-[clamp(11px,1.6vw,14px)] tracking-[0.14em] transition-colors duration-300 ${
                isError ? "text-[#f87171]" : "text-[#d1d5db]"
              }`}
            >
              {statusText}
            </p>

            <div dir="ltr" className="mt-3.5 flex items-center justify-center gap-2.5">
              <div
                role="progressbar"
                aria-label="Boot progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progress)}
                className="h-[2px] w-36 sm:w-40 overflow-hidden rounded-full bg-[#1f2430]"
              >
                <div
                  className={`h-full w-full origin-left transition-[transform,background-color] duration-150 ease-linear ${
                    isError
                      ? "bg-[#f87171] shadow-[0_0_10px_rgba(248,113,113,0.7)]"
                      : "bg-[#22d3ee] shadow-[0_0_10px_rgba(34,211,238,0.7)]"
                  }`}
                  style={{ transform: `scaleX(${progress / 100})` }}
                />
              </div>
              <span className="font-mono text-[10px] text-[#6b7280] tabular-nums">
                {Math.round(progress)}%
              </span>
            </div>
          </footer>
        </motion.div>
  );
});

const SovereignSplash = memo(function SovereignSplash() {
  const [isVisible, setIsVisible] = useState(false);

  const dismiss = useCallback(() => {
    setIsVisible(false);
  }, []);

  // Single canonical AuraOS loading screen: show once per session (or with ?splash),
  // suppress inside embedded AuraOS iframe windows, and allow Escape to dismiss.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const forceSplash = params.has("splash");
    let isEmbedded = params.has("embed");
    if (!isEmbedded) {
      try {
        isEmbedded = window.self !== window.top;
      } catch {
        isEmbedded = true;
      }
    }
    let alreadyShown = false;
    try {
      alreadyShown = sessionStorage.getItem("axiom_splash_shown") === "true";
    } catch {
      alreadyShown = false;
    }

    if (!forceSplash && (alreadyShown || isEmbedded)) {
      return;
    }

    try {
      sessionStorage.setItem("axiom_splash_shown", "true");
    } catch {
      // Ignore storage access errors
    }

    const frameId = requestAnimationFrame(() => {
      setIsVisible(true);
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsVisible(false);
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <AnimatePresence>
      {isVisible && <SovereignSplashActive key="sovereign-splash-active" onDismiss={dismiss} />}
    </AnimatePresence>
  );
});

export default SovereignSplash;
