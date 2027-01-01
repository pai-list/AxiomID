"use client";

import { memo, useEffect, useRef, useSyncExternalStore } from "react";
import { WALLPAPERS, WALLPAPER_STORAGE_KEY, getWallpaper, Wallpaper } from "@/lib/wallpapers";
import { useAuraWindowSummary } from "./AuraWindowProvider";

const CANVAS_SCALE = 0.5;
const PARTICLE_COUNT = 36;
const FRAME_INTERVAL_IDLE_MS = 48;
const FRAME_INTERVAL_WINDOW_MS = 160;
const INTERACTION_YIELD_MS = 400;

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
  const activeOverlaysRef = useRef<Map<string, boolean>>(new Map());
  const pauseUntilRef = useRef(0);
  const resumeRafRef = useRef<(() => void) | null>(null);
  const repaintStaticRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    wallpaperRef.current = activeWallpaper;
    repaintStaticRef.current?.();
  }, [activeWallpaper]);

  useEffect(() => {
    const wasVisible = summaryRef.current.hasVisibleWindow;
    summaryRef.current = { hasVisibleWindow, hasMaximizedWindow };
    if (wasVisible !== hasVisibleWindow) {
      pauseUntilRef.current = Math.max(
        pauseUntilRef.current,
        performance.now() + INTERACTION_YIELD_MS,
      );
    }
    if (!hasMaximizedWindow) {
      resumeRafRef.current?.();
    }
  }, [hasVisibleWindow, hasMaximizedWindow]);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let w = (canvas.width = Math.max(1, Math.round(window.innerWidth * CANVAS_SCALE)));
    let h = (canvas.height = Math.max(1, Math.round(window.innerHeight * CANVAS_SCALE)));
    const seed = Math.floor(Math.random() * 2 ** 31);
    const start = performance.now();
    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const particles = Array.from({ length: PARTICLE_COUNT }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.42 * CANVAS_SCALE,
      vy: (Math.random() - 0.5) * 0.42 * CANVAS_SCALE,
      r: Math.max(0.5, (Math.random() * 1.6 + 0.4) * CANVAS_SCALE),
    }));

    let raf = 0;
    let pauseTimer: ReturnType<typeof setTimeout> | null = null;
    let lastDraw = 0;
    let pendingStaticRepaint = false;
    const clearPauseTimer = () => {
      if (pauseTimer !== null) {
        clearTimeout(pauseTimer);
        pauseTimer = null;
      }
    };
    const isOpaqueOverlayActive = () => {
      for (const opaque of activeOverlaysRef.current.values()) {
        if (opaque) return true;
      }
      return false;
    };
    const isAnyOverlayActive = () => activeOverlaysRef.current.size > 0;
    const schedulePauseResume = (delayMs: number) => {
      clearPauseTimer();
      pauseTimer = setTimeout(() => {
        pauseTimer = null;
        resumeIfStopped();
      }, Math.max(16, Math.ceil(delayMs)));
      if (typeof pauseTimer === "object" && pauseTimer && "unref" in pauseTimer) {
        (pauseTimer as { unref: () => void }).unref();
      }
    };
    const yieldForInteraction = () => {
      pauseUntilRef.current = Math.max(
        pauseUntilRef.current,
        performance.now() + INTERACTION_YIELD_MS,
      );
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      schedulePauseResume(INTERACTION_YIELD_MS);
    };
    const scheduleNext = () => {
      if (
        reducedMotion ||
        document.hidden ||
        summaryRef.current.hasMaximizedWindow ||
        isOpaqueOverlayActive()
      ) {
        raf = 0;
        return;
      }
      raf = requestAnimationFrame(() => tick(false));
    };

    const tick = (force = false) => {
      if (!force) raf = 0;
      if (
        document.hidden ||
        summaryRef.current.hasMaximizedWindow ||
        isOpaqueOverlayActive()
      ) {
        if (force) pendingStaticRepaint = true;
        return;
      }

      const now = performance.now();
      if (!force) {
        if (now < pauseUntilRef.current) {
          schedulePauseResume(pauseUntilRef.current - now);
          return;
        }
        const interval =
          summaryRef.current.hasVisibleWindow || isAnyOverlayActive()
            ? FRAME_INTERVAL_WINDOW_MS
            : FRAME_INTERVAL_IDLE_MS;
        if (lastDraw !== 0 && now - lastDraw < interval) {
          scheduleNext();
          return;
        }
      }
      pendingStaticRepaint = false;
      lastDraw = now;

      const t = (now - start) / 1000;
      ctx.clearRect(0, 0, w, h);
      const current = wallpaperRef.current;
      try {
        current.draw(ctx, w, h, t, seed);
      } catch {
        WALLPAPERS[0].draw(ctx, w, h, t, seed);
      }

      const maxDist = 115 * CANVAS_SCALE;
      const maxDistSq = maxDist * maxDist;
      ctx.strokeStyle = current.palette.constellation;
      ctx.lineWidth = Math.max(0.5, 0.75 * CANVAS_SCALE);
      ctx.beginPath();
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!force) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < 0 || p.x > w) p.vx *= -1;
          if (p.y < 0 || p.y > h) p.vy *= -1;
        }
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
      if (!force) scheduleNext();
    };

    const requestStaticRepaint = () => {
      if (!reducedMotion) return;
      tick(true);
    };
    repaintStaticRef.current = requestStaticRepaint;

    const resumeIfStopped = () => {
      if (
        document.hidden ||
        summaryRef.current.hasMaximizedWindow ||
        isOpaqueOverlayActive()
      ) {
        return;
      }
      const now = performance.now();
      if (now < pauseUntilRef.current) {
        schedulePauseResume(pauseUntilRef.current - now);
        return;
      }
      if (reducedMotion) {
        if (pendingStaticRepaint) tick(true);
        return;
      }
      if (!raf) {
        raf = requestAnimationFrame(() => tick(false));
      }
    };
    resumeRafRef.current = resumeIfStopped;

    const onResize = () => {
      w = canvas.width = Math.max(1, Math.round(window.innerWidth * CANVAS_SCALE));
      h = canvas.height = Math.max(1, Math.round(window.innerHeight * CANVAS_SCALE));
      if (reducedMotion) tick(true);
    };
    const onVisibilityChange = () => {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      if (
        !document.hidden &&
        !summaryRef.current.hasMaximizedWindow &&
        !isOpaqueOverlayActive()
      ) {
        if (reducedMotion) {
          if (pendingStaticRepaint) tick(true);
        } else {
          raf = requestAnimationFrame(() => tick(false));
        }
      }
    };
    const onSurfaceActive = (event: Event) => {
      const detail = (
        event as CustomEvent<{ id?: string; active?: boolean; opaque?: boolean }>
      ).detail;
      const id = detail?.id;
      if (!id) return;
      pauseUntilRef.current = Math.max(
        pauseUntilRef.current,
        performance.now() + INTERACTION_YIELD_MS,
      );
      if (detail.active) {
        activeOverlaysRef.current.set(id, Boolean(detail.opaque));
        if (detail.opaque && raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
      } else {
        activeOverlaysRef.current.delete(id);
        resumeIfStopped();
      }
    };
    const onPointerDown = () => {
      yieldForInteraction();
    };
    const onPointerUp = () => {
      yieldForInteraction();
    };
    const onClick = () => {
      yieldForInteraction();
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("aura:surface-active", onSurfaceActive);
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    window.addEventListener("click", onClick, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    if (reducedMotion) {
      tick(true);
    } else if (!isOpaqueOverlayActive()) {
      raf = requestAnimationFrame(() => tick(false));
    }

    return () => {
      resumeRafRef.current = null;
      repaintStaticRef.current = null;
      if (raf) cancelAnimationFrame(raf);
      clearPauseTimer();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("aura:surface-active", onSurfaceActive);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("click", onClick);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  const { palette } = activeWallpaper;

  return (
    <div
      suppressHydrationWarning
      className="ph-no-capture pointer-events-none absolute inset-0 z-0 overflow-hidden [contain:strict]"
      style={{ backgroundColor: palette.bg }}
    >
      <canvas ref={ref} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      {/* Theme-reactive ambient orbs */}
      <div className="absolute inset-0" aria-hidden="true">
        <div
          className="absolute left-[14%] top-[18%] h-[28rem] w-[28rem] rounded-full"
          style={{ background: `radial-gradient(circle, ${palette.orbA} 0%, transparent 70%)` }}
        />
        <div
          className="absolute right-[16%] top-[26%] h-[26rem] w-[26rem] rounded-full"
          style={{ background: `radial-gradient(circle, ${palette.orbB} 0%, transparent 70%)` }}
        />
        <div
          className="absolute bottom-[14%] left-[34%] h-[24rem] w-[24rem] rounded-full"
          style={{ background: `radial-gradient(circle, ${palette.orbC} 0%, transparent 70%)` }}
        />
      </div>
      {/* Architectural theme-tinted micro-grid + subtle legibility vignette */}
      <div
        className="absolute inset-0"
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
