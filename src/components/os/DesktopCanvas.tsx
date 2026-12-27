"use client";

import { memo, useEffect, useRef, useSyncExternalStore } from "react";
import { WALLPAPERS, WALLPAPER_STORAGE_KEY, getWallpaper, Wallpaper } from "@/lib/wallpapers";
import { useAuraWindowSummary } from "./AuraWindowProvider";

const PARTICLE_COUNT = 70;
const FRAME_INTERVAL_IDLE_MS = 32;
const FRAME_INTERVAL_WINDOW_MS = 80;

function subscribeWallpaper(callback: () => void) {
  window.addEventListener("aura:wallpaper", callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener("aura:wallpaper", callback);
    window.removeEventListener("storage", callback);
  };
}

function getWallpaperIdSnapshot(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(WALLPAPER_STORAGE_KEY);
  } catch {
    return null;
  }
}

function getServerWallpaperIdSnapshot(): string | null {
  return null;
}

export const DesktopCanvas = memo(function DesktopCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  const { hasVisibleWindow, hasMaximizedWindow } = useAuraWindowSummary();
  const savedWallpaperId = useSyncExternalStore(
    subscribeWallpaper,
    getWallpaperIdSnapshot,
    getServerWallpaperIdSnapshot,
  );
  const activeWallpaper: Wallpaper = getWallpaper(savedWallpaperId);
  const wallpaperRef = useRef<Wallpaper>(activeWallpaper);
  const summaryRef = useRef({ hasVisibleWindow, hasMaximizedWindow });
  const pauseUntilRef = useRef(0);
  const resumeRafRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    wallpaperRef.current = activeWallpaper;
  }, [activeWallpaper]);

  useEffect(() => {
    const wasVisible = summaryRef.current.hasVisibleWindow;
    summaryRef.current = { hasVisibleWindow, hasMaximizedWindow };
    if (!wasVisible && hasVisibleWindow) {
      pauseUntilRef.current = performance.now() + 260;
    }
    if (!hasMaximizedWindow) {
      resumeRafRef.current?.();
    }
  }, [hasVisibleWindow, hasMaximizedWindow]);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = 1;
    let w = (canvas.width = window.innerWidth * dpr);
    let h = (canvas.height = window.innerHeight * dpr);
    const seed = Math.floor(Math.random() * 2 ** 31);
    const start = performance.now();

    const particles = Array.from({ length: PARTICLE_COUNT }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.42,
      vy: (Math.random() - 0.5) * 0.42,
      r: Math.random() * 1.6 + 0.4,
    }));

    let raf = 0;
    let lastDraw = 0;
    const scheduleNext = () => {
      if (document.hidden || summaryRef.current.hasMaximizedWindow) {
        raf = 0;
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    const tick = () => {
      raf = 0;
      if (document.hidden || summaryRef.current.hasMaximizedWindow) return;

      const now = performance.now();
      if (now < pauseUntilRef.current) {
        scheduleNext();
        return;
      }
      const interval = summaryRef.current.hasVisibleWindow
        ? FRAME_INTERVAL_WINDOW_MS
        : FRAME_INTERVAL_IDLE_MS;
      if (lastDraw !== 0 && now - lastDraw < interval) {
        scheduleNext();
        return;
      }
      lastDraw = now;

      const t = (now - start) / 1000;
      ctx.clearRect(0, 0, w, h);
      const current = wallpaperRef.current;
      try {
        current.draw(ctx, w, h, t, seed);
      } catch {
        WALLPAPERS[0].draw(ctx, w, h, t, seed);
      }

      const maxDist = 115 * dpr;
      const maxDistSq = maxDist * maxDist;
      ctx.strokeStyle = current.palette.constellation;
      ctx.lineWidth = 0.75 * dpr;
      ctx.beginPath();
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;
        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          if (dx * dx + dy * dy < maxDistSq) {
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
          }
        }
      }
      ctx.stroke();

      ctx.fillStyle = current.palette.particle;
      ctx.beginPath();
      for (const p of particles) {
        ctx.moveTo(p.x + p.r, p.y);
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      }
      ctx.fill();
      scheduleNext();
    };

    const resumeIfStopped = () => {
      if (!raf && !document.hidden && !summaryRef.current.hasMaximizedWindow) {
        raf = requestAnimationFrame(tick);
      }
    };
    resumeRafRef.current = resumeIfStopped;

    const onResize = () => {
      w = canvas.width = window.innerWidth * dpr;
      h = canvas.height = window.innerHeight * dpr;
    };
    const onVisibilityChange = () => {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      if (!document.hidden && !summaryRef.current.hasMaximizedWindow) {
        raf = requestAnimationFrame(tick);
      }
    };
    const onPointerDown = () => {
      pauseUntilRef.current = Math.max(pauseUntilRef.current, performance.now() + 350);
    };
    const onClick = () => {
      pauseUntilRef.current = Math.max(pauseUntilRef.current, performance.now() + 300);
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("click", onClick, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    raf = requestAnimationFrame(tick);

    return () => {
      resumeRafRef.current = null;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("click", onClick);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  const { palette } = activeWallpaper;

  return (
    <div
      suppressHydrationWarning
      className="ph-no-capture pointer-events-none absolute inset-0 z-0 overflow-hidden [contain:strict] transition-colors duration-700"
      style={{ backgroundColor: palette.bg }}
    >
      <canvas ref={ref} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      {/* Theme-reactive ambient orbs */}
      <div className="absolute inset-0" aria-hidden="true">
        <div
          className="absolute left-[14%] top-[18%] h-[28rem] w-[28rem] rounded-full transition-opacity duration-700"
          style={{ background: `radial-gradient(circle, ${palette.orbA} 0%, transparent 70%)` }}
        />
        <div
          className="absolute right-[16%] top-[26%] h-[26rem] w-[26rem] rounded-full transition-opacity duration-700"
          style={{ background: `radial-gradient(circle, ${palette.orbB} 0%, transparent 70%)` }}
        />
        <div
          className="absolute bottom-[14%] left-[34%] h-[24rem] w-[24rem] rounded-full transition-opacity duration-700"
          style={{ background: `radial-gradient(circle, ${palette.orbC} 0%, transparent 70%)` }}
        />
      </div>
      {/* Architectural theme-tinted micro-grid + subtle legibility vignette */}
      <div
        className="absolute inset-0 transition-opacity duration-700"
        style={{
          backgroundImage: `linear-gradient(${palette.grid} 1px, transparent 1px), linear-gradient(90deg, ${palette.grid} 1px, transparent 1px)`,
          backgroundSize: "48px 48px",
        }}
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_45%,rgba(0,0,0,0.42)_100%)]"
        aria-hidden="true"
      />
    </div>
  );
});
