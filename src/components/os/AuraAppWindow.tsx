"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ExternalLink,
  Maximize2,
  Minimize2,
  PanelLeft,
  PanelRight,
  RefreshCw,
  Square,
} from "lucide-react";
import type { Language } from "@/app/context/language-context";
import type { AuraWindowMode } from "./AuraWindowProvider";
import { APP_GRADIENTS, SubdomainIcon } from "./SubdomainIcons";

const TILE_LABELS: Record<
  Language,
  {
    close: string;
    minimize: string;
    maximize: string;
    restore: string;
    splitLeft: string;
    splitRight: string;
    center: string;
    reload: string;
    openTab: string;
    tileMenuTitle: string;
  }
> = {
  en: {
    close: "Close",
    minimize: "Minimize",
    maximize: "Full Window",
    restore: "Restore Size",
    splitLeft: "Tile Left",
    splitRight: "Tile Right",
    center: "Center Window",
    reload: "Reload",
    openTab: "Open",
    tileMenuTitle: "Window Layout",
  },
  ar: {
    close: "إغلاق",
    minimize: "تصغير",
    maximize: "ملء الشاشة",
    restore: "استعادة الحجم",
    splitLeft: "تثبيت يسار",
    splitRight: "تثبيت يمين",
    center: "توسيط النافذة",
    reload: "تحديث",
    openTab: "فتح",
    tileMenuTitle: "ترتيب النافذة",
  },
  zh: {
    close: "关闭",
    minimize: "最小化",
    maximize: "全屏窗口",
    restore: "还原大小",
    splitLeft: "左侧分屏",
    splitRight: "右侧分屏",
    center: "居中窗口",
    reload: "刷新",
    openTab: "打开",
    tileMenuTitle: "窗口布局",
  },
  hi: {
    close: "बंद करें",
    minimize: "छोटा करें",
    maximize: "पूर्ण विंडो",
    restore: "सामान्य आकार",
    splitLeft: "बायाँ भाग",
    splitRight: "दायाँ भाग",
    center: "मध्य में रखें",
    reload: "रीलोड",
    openTab: "खोलें",
    tileMenuTitle: "विंडो लेआउट",
  },
};

export interface AuraAppWindowProps {
  appId: string;
  iconId?: string;
  title: string;
  subtitle?: string;
  lang?: Language;
  dir?: "ltr" | "rtl";
  mode: AuraWindowMode;
  minimized: boolean;
  isActive: boolean;
  zIndex: number;
  position: { x: number; y: number };
  size?: { width: number; height: number };
  externalUrl?: string | null;
  hasIframe?: boolean;
  headerLeftExtra?: React.ReactNode;
  headerRightExtra?: React.ReactNode;
  onFocus: () => void;
  onClose: () => void;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  onSplitLeft: () => void;
  onSplitRight: () => void;
  onCenter?: () => void;
  onReload?: () => void;
  onPositionChange: (x: number, y: number) => void;
  onSizeChange?: (width: number, height: number) => void;
  children: React.ReactNode;
}

/**
 * Shared macOS Sequoia-style + Split-View window shell for Aura OS.
 *
 * - Authentic macOS traffic lights: dim subtly when unfocused, reveal crisp
 *   × / − / ⤢ glyphs on hover, plus a hover Tile Popover on the green button.
 * - Smooth drag (title bar) + bottom-right corner resize in floating mode.
 * - Split Left (50%), Split Right (50%), Maximize, Center, Reload, Open ↗.
 * - Enforces safe viewport bounds inside the `top-11 bottom-16` stage so windows
 *   never overlap the top bar or bottom Dock; full-screen safe area on mobile.
 * - Renders a transparent shield over iframes while `!isActive || isDragging || isResizing`.
 */
export const AuraAppWindow = React.memo(function AuraAppWindow({
  appId,
  iconId,
  title,
  subtitle,
  lang = "en",
  dir = "ltr",
  mode,
  minimized,
  isActive,
  zIndex,
  position,
  size,
  externalUrl,
  hasIframe = false,
  headerLeftExtra,
  headerRightExtra,
  onFocus,
  onClose,
  onMinimize,
  onToggleMaximize,
  onSplitLeft,
  onSplitRight,
  onCenter,
  onReload,
  onPositionChange,
  onSizeChange,
  children,
}: AuraAppWindowProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [tileMenuOpen, setTileMenuOpen] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const dragStartRef = useRef<{ mouseX: number; mouseY: number; origX: number; origY: number } | null>(
    null,
  );
  const resizeStartRef = useRef<{ mouseX: number; mouseY: number; origW: number; origH: number } | null>(
    null,
  );
  const tileTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const labels = TILE_LABELS[lang] ?? TILE_LABELS.en;
  const resolvedIconId = iconId ?? appId;
  const [gradStart, gradEnd] = APP_GRADIENTS[resolvedIconId] ?? ["#38bdf8", "#6366f1"];

  const clearTileTimer = useCallback(() => {
    if (tileTimerRef.current) {
      clearTimeout(tileTimerRef.current);
      tileTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearTileTimer, [clearTileTimer]);

  const handleDragStart = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (mode !== "normal") return;
      if ((e.target as HTMLElement).closest("button, a, input")) return;
      e.preventDefault();
      onFocus();
      setTileMenuOpen(false);
      setIsDragging(true);
      dragStartRef.current = {
        mouseX: e.clientX,
        mouseY: e.clientY,
        origX: position.x,
        origY: position.y,
      };
    },
    [mode, onFocus, position.x, position.y],
  );

  const handleResizeStart = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (mode !== "normal" || !onSizeChange) return;
      e.preventDefault();
      e.stopPropagation();
      onFocus();
      const rect = sectionRef.current?.getBoundingClientRect();
      const origW = size?.width ?? Math.round(rect?.width ?? 896);
      const origH = size?.height ?? Math.round(rect?.height ?? 620);
      setIsResizing(true);
      resizeStartRef.current = {
        mouseX: e.clientX,
        mouseY: e.clientY,
        origW,
        origH,
      };
    },
    [mode, onFocus, onSizeChange, size?.height, size?.width],
  );

  useEffect(() => {
    if (!isDragging) return;

    const onMouseMove = (e: MouseEvent) => {
      const start = dragStartRef.current;
      if (!start) return;
      const dx = e.clientX - start.mouseX;
      const dy = e.clientY - start.mouseY;
      const nextX = Math.max(-420, Math.min(420, start.origX + dx));
      const nextY = Math.max(0, Math.min(260, start.origY + dy));
      onPositionChange(nextX, nextY);
    };

    const onMouseUp = () => {
      setIsDragging(false);
      dragStartRef.current = null;
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [isDragging, onPositionChange]);

  useEffect(() => {
    if (!isResizing || !onSizeChange) return;

    const onMouseMove = (e: MouseEvent) => {
      const start = resizeStartRef.current;
      if (!start) return;
      const maxW = typeof window !== "undefined" ? Math.min(1280, window.innerWidth - 32) : 1200;
      const maxH = typeof window !== "undefined" ? Math.min(820, window.innerHeight - 130) : 720;
      const nextW = Math.max(540, Math.min(maxW, start.origW + (e.clientX - start.mouseX)));
      const nextH = Math.max(360, Math.min(maxH, start.origH + (e.clientY - start.mouseY)));
      onSizeChange(Math.round(nextW), Math.round(nextH));
    };

    const onMouseUp = () => {
      setIsResizing(false);
      resizeStartRef.current = null;
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [isResizing, onSizeChange]);

  const handleSectionMouseDown = useCallback(() => {
    if (!isActive) onFocus();
  }, [isActive, onFocus]);

  const handleControlMouseDown = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
  }, []);

  const layoutClass =
    mode === "maximized"
      ? "inset-1 sm:inset-2"
      : mode === "split-left"
        ? "left-1 top-1 bottom-1 w-[calc(50%-0.375rem)]"
        : mode === "split-right"
          ? "right-1 top-1 bottom-1 w-[calc(50%-0.375rem)]"
          : "left-1/2 top-2 w-[min(92vw,58rem)] h-[min(calc(100%-1rem),44rem)]";

  const inlineStyle: React.CSSProperties = {
    zIndex,
    ...(mode === "normal"
      ? {
          transform: `translate(calc(-50% + ${position.x}px), ${position.y}px)`,
          ...(size ? { width: `${size.width}px`, height: `${size.height}px` } : {}),
        }
      : {}),
  };

  return (
    <section
      ref={sectionRef}
      dir={dir}
      role="dialog"
      aria-modal="false"
      aria-label={title}
      aria-hidden={minimized}
      data-testid={`desktop-window-${appId}`}
      data-window-mode={mode}
      data-window-minimized={minimized ? "true" : "false"}
      data-window-active={isActive ? "true" : "false"}
      onMouseDown={handleSectionMouseDown}
      style={inlineStyle}
      className={`aura-macos-window-enter pointer-events-auto absolute flex flex-col overflow-hidden rounded-[20px] border [contain:layout_style_paint] transition-[border-color,background-color] duration-200 max-md:!inset-0 max-md:!w-full max-md:!h-full max-md:!transform-none max-md:rounded-none ${layoutClass} ${
        isActive
          ? "border-white/20 bg-[#111522]/[0.96] ring-1 ring-inset ring-white/[0.1] shadow-[0_20px_54px_rgba(0,0,0,0.78)]"
          : "border-white/[0.1] bg-[#0c0f1a]/[0.94] ring-1 ring-inset ring-white/[0.04] shadow-[0_12px_36px_rgba(0,0,0,0.62)]"
      } ${minimized ? "hidden" : ""}`}
    >
      {/* Subtle macOS Top Specular Highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
      />

      {/* Unified macOS Title Bar */}
      <div
        onMouseDown={handleDragStart}
        onDoubleClick={onToggleMaximize}
        className={`relative flex items-center justify-between gap-2 border-b border-white/[0.09] px-3 sm:px-4 py-2.5 select-none transition-colors ${
          isActive
            ? "bg-gradient-to-b from-white/[0.07] to-white/[0.02]"
            : "bg-white/[0.02]"
        } ${mode === "normal" ? "cursor-grab active:cursor-grabbing" : ""}`}
      >
        {/* Left: Authentic macOS Traffic Lights + Optional Back Control */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div
            dir="ltr"
            className="group/lights relative flex items-center gap-2 md:gap-2 shrink-0"
            role="group"
            aria-label="Window traffic lights"
            onMouseLeave={() => {
              clearTileTimer();
              tileTimerRef.current = setTimeout(() => setTileMenuOpen(false), 180);
            }}
          >
            {/* Red — Close */}
            <button
              type="button"
              data-testid={`window-close-btn-${appId}`}
              onMouseDown={handleControlMouseDown}
              onClick={onClose}
              aria-label="Close window"
              title={labels.close}
              className={`flex h-6 w-6 md:h-3.5 md:w-3.5 items-center justify-center rounded-full ring-1 ring-black/25 transition-all duration-150 active:scale-90 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 ${
                isActive
                  ? "bg-[#FF5F56]"
                  : "bg-white/20 group-hover/lights:bg-[#FF5F56]"
              }`}
            >
              <svg
                viewBox="0 0 8 8"
                aria-hidden="true"
                className="h-2 w-2 text-[#4d0000] opacity-70 md:opacity-0 transition-opacity group-hover/lights:opacity-100"
              >
                <path
                  d="M1.5 1.5l5 5M6.5 1.5l-5 5"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
              <span className="sr-only">Close</span>
            </button>

            {/* Yellow — Minimize */}
            <button
              type="button"
              data-testid="window-minimize-btn"
              onMouseDown={handleControlMouseDown}
              onClick={onMinimize}
              aria-label="Minimize window"
              title={labels.minimize}
              className={`flex h-6 w-6 md:h-3.5 md:w-3.5 items-center justify-center rounded-full ring-1 ring-black/25 transition-all duration-150 active:scale-90 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                isActive
                  ? "bg-[#FFBD2E]"
                  : "bg-white/20 group-hover/lights:bg-[#FFBD2E]"
              }`}
            >
              <svg
                viewBox="0 0 8 8"
                aria-hidden="true"
                className="h-2 w-2 text-[#5c3c00] opacity-70 md:opacity-0 transition-opacity group-hover/lights:opacity-100"
              >
                <path
                  d="M1.5 4h5"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
              <span className="sr-only">Minimize</span>
            </button>

            {/* Green — Maximize + macOS Sequoia Tile Menu */}
            <div
              className="relative hidden md:flex items-center"
              onMouseEnter={() => {
                clearTileTimer();
                tileTimerRef.current = setTimeout(() => setTileMenuOpen(true), 220);
              }}
            >
              <button
                type="button"
                data-testid="window-maximize-btn"
                aria-pressed={mode === "maximized"}
                onClick={() => {
                  setTileMenuOpen(false);
                  onToggleMaximize();
                }}
                aria-label={mode === "maximized" ? "Restore window size" : "Maximize window"}
                title={mode === "maximized" ? labels.restore : labels.maximize}
                className={`flex h-3.5 w-3.5 items-center justify-center rounded-full ring-1 ring-black/25 transition-all duration-150 active:scale-90 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 ${
                  isActive
                    ? "bg-[#27C93F]"
                    : "bg-white/20 group-hover/lights:bg-[#27C93F]"
                }`}
              >
                <svg
                  viewBox="0 0 8 8"
                  aria-hidden="true"
                  className="h-2 w-2 text-[#004d00] opacity-0 transition-opacity group-hover/lights:opacity-100"
                >
                  <path
                    d="M1.5 4.8V1.5h3.3M6.5 3.2v3.3H3.2"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.25"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="sr-only">{mode === "maximized" ? "Restore" : "Maximize"}</span>
              </button>

              {tileMenuOpen && (
                <div
                  role="menu"
                  aria-label={labels.tileMenuTitle}
                  data-testid={`window-tile-menu-${appId}`}
                  onMouseEnter={clearTileTimer}
                  onMouseLeave={() => setTileMenuOpen(false)}
                  className="absolute left-0 top-6 z-50 w-44 rounded-xl border border-white/15 bg-[#151a2b]/95 p-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.75)] backdrop-blur-md"
                >
                  <div className="px-2 py-1 font-sans text-[10px] font-medium text-white/45">
                    {labels.tileMenuTitle}
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setTileMenuOpen(false);
                      onToggleMaximize();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start font-sans text-xs text-white/90 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    {mode === "maximized" ? (
                      <Minimize2 className="h-3.5 w-3.5 text-emerald-300" />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5 text-emerald-300" />
                    )}
                    <span>{mode === "maximized" ? labels.restore : labels.maximize}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setTileMenuOpen(false);
                      onSplitLeft();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start font-sans text-xs text-white/90 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <PanelLeft className="h-3.5 w-3.5 text-sky-300" />
                    <span>{labels.splitLeft}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setTileMenuOpen(false);
                      onSplitRight();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start font-sans text-xs text-white/90 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <PanelRight className="h-3.5 w-3.5 text-sky-300" />
                    <span>{labels.splitRight}</span>
                  </button>
                  {onCenter && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setTileMenuOpen(false);
                        onCenter();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start font-sans text-xs text-white/90 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                    >
                      <Square className="h-3.5 w-3.5 text-white/70" />
                      <span>{labels.center}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {headerLeftExtra}

          {/* Bespoke App Icon Squircle + Friendly macOS Title */}
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border border-white/15 shadow-sm"
            style={{
              background: `linear-gradient(135deg, ${gradStart}38 0%, ${gradEnd}20 100%)`,
            }}
          >
            <SubdomainIcon id={resolvedIconId} scope="window" className="h-4 w-4" />
          </span>

          <div className="min-w-0">
            <h2 className="truncate font-sans text-[13px] font-semibold tracking-tight text-white/95 leading-tight">
              {title}
            </h2>
            {subtitle && (
              <p className="hidden sm:block truncate font-sans text-[11px] text-white/50 leading-tight mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {/* Right Controls: Clean macOS Toolbar Actions */}
        <div className="flex items-center gap-1 shrink-0">
          {headerRightExtra}

          <div className="hidden md:flex items-center rounded-lg border border-white/[0.08] bg-white/[0.03] p-0.5">
            <button
              type="button"
              data-testid={`window-split-left-${appId}`}
              aria-pressed={mode === "split-left"}
              onClick={onSplitLeft}
              aria-label="Split Left (50%)"
              title={labels.splitLeft}
              className={`inline-flex h-6 w-6 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                mode === "split-left"
                  ? "bg-white/15 text-white shadow-sm"
                  : "text-white/55 hover:bg-white/10 hover:text-white"
              }`}
            >
              <PanelLeft className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              data-testid={`window-split-right-${appId}`}
              aria-pressed={mode === "split-right"}
              onClick={onSplitRight}
              aria-label="Split Right (50%)"
              title={labels.splitRight}
              className={`inline-flex h-6 w-6 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                mode === "split-right"
                  ? "bg-white/15 text-white shadow-sm"
                  : "text-white/55 hover:bg-white/10 hover:text-white"
              }`}
            >
              <PanelRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {onReload && (
            <button
              type="button"
              data-testid={`window-reload-${appId}`}
              onClick={onReload}
              aria-label="Reload window"
              title={labels.reload}
              className="inline-flex h-8 w-8 md:h-7 md:w-7 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-white/60 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          )}

          {externalUrl && (
            <a
              href={externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid={`window-external-${appId}`}
              aria-label="Open in new tab"
              title="Open in new tab (↗)"
              className="inline-flex h-8 md:h-7 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.07] px-2.5 font-sans text-[11px] font-medium text-white/90 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <span className="hidden sm:inline">{labels.openTab}</span>
              <ExternalLink className="h-3.5 w-3.5 md:h-3 md:w-3 text-cyan-300" />
            </a>
          )}
        </div>
      </div>

      {/* Window Body + Transparent Iframe Shield when unfocused, dragging, or resizing */}
      <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
        {children}
        {hasIframe && (!isActive || isDragging || isResizing) && (
          <div
            data-testid={`iframe-shield-${appId}`}
            aria-hidden="true"
            onMouseDown={(e) => {
              e.stopPropagation();
              onFocus();
            }}
            className="absolute inset-0 z-20 bg-transparent cursor-pointer"
          />
        )}
      </div>

      {/* Subtle macOS Bottom-Right Resize Grip (desktop floating mode) */}
      {mode === "normal" && onSizeChange && (
        <div
          data-testid={`window-resize-handle-${appId}`}
          aria-hidden="true"
          onMouseDown={handleResizeStart}
          className="hidden md:flex absolute bottom-0 end-0 z-30 h-4 w-4 cursor-nwse-resize items-end justify-end p-1 text-white/35 hover:text-white/75 transition-colors"
        >
          <svg viewBox="0 0 10 10" className="h-2.5 w-2.5">
            <path
              d="M2 9L9 2M5.5 9L9 5.5"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </svg>
        </div>
      )}
    </section>
  );
});
