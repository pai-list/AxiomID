"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ExternalLink,
  PanelLeft,
  PanelRight,
  RefreshCw,
} from "lucide-react";
import type { AuraWindowMode } from "./AuraWindowProvider";
import { SubdomainIcon } from "./SubdomainIcons";

export interface AuraAppWindowProps {
  appId: string;
  iconId?: string;
  title: string;
  subtitle?: string;
  dir?: "ltr" | "rtl";
  mode: AuraWindowMode;
  minimized: boolean;
  isActive: boolean;
  zIndex: number;
  position: { x: number; y: number };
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
  onReload?: () => void;
  onPositionChange: (x: number, y: number) => void;
  children: React.ReactNode;
}

/**
 * Shared macOS + Split-View window shell for Aura OS.
 *
 * - macOS traffic lights: Close (unmount), Minimize (CSS `hidden` to keep iframe state), Maximize.
 * - Split Left (50%), Split Right (50%), Reload, and Open in new tab (↗).
 * - Enforces safe viewport bounds inside the `top-11 bottom-16` stage so windows never overlap
 *   the top bar / Cyber Ops button or bottom Dock; full-screen inside safe area on mobile (< 768px).
 * - Renders a transparent overlay over iframes when `!isActive || isDragging`.
 */
export function AuraAppWindow({
  appId,
  iconId,
  title,
  subtitle,
  dir = "ltr",
  mode,
  minimized,
  isActive,
  zIndex,
  position,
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
  onReload,
  onPositionChange,
  children,
}: AuraAppWindowProps) {
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ mouseX: number; mouseY: number; origX: number; origY: number } | null>(
    null,
  );

  const handleDragStart = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      // Only drag from the title bar background in normal floating mode
      if (mode !== "normal") return;
      if ((e.target as HTMLElement).closest("button, a, input")) return;
      e.preventDefault();
      onFocus();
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

  useEffect(() => {
    if (!isDragging) return;

    const onMouseMove = (e: MouseEvent) => {
      const start = dragStartRef.current;
      if (!start) return;
      const dx = e.clientX - start.mouseX;
      const dy = e.clientY - start.mouseY;
      // Clamp vertical drag so title bar stays reachable inside safe bounds
      const nextX = Math.max(-360, Math.min(360, start.origX + dx));
      const nextY = Math.max(0, Math.min(240, start.origY + dy));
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

  const layoutClass =
    mode === "maximized"
      ? "inset-1 sm:inset-2"
      : mode === "split-left"
        ? "left-1 top-1 bottom-1 w-[calc(50%-0.375rem)]"
        : mode === "split-right"
          ? "right-1 top-1 bottom-1 w-[calc(50%-0.375rem)]"
          : "left-1/2 top-2 w-[min(92vw,56rem)] h-[min(calc(100%-1rem),42rem)]";

  const inlineStyle: React.CSSProperties = {
    zIndex,
    ...(mode === "normal"
      ? {
          transform: `translate(calc(-50% + ${position.x}px), ${position.y}px)`,
        }
      : {}),
  };

  return (
    <section
      dir={dir}
      role="dialog"
      aria-modal="false"
      aria-label={title}
      aria-hidden={minimized}
      data-testid={`desktop-window-${appId}`}
      data-window-mode={mode}
      data-window-minimized={minimized ? "true" : "false"}
      data-window-active={isActive ? "true" : "false"}
      onMouseDown={onFocus}
      style={inlineStyle}
      className={`pointer-events-auto absolute flex flex-col overflow-hidden rounded-2xl border bg-[#0b0d15]/95 backdrop-blur-2xl transition-[box-shadow,border-color] max-md:!inset-0 max-md:!w-full max-md:!h-full max-md:!transform-none max-md:rounded-none ${layoutClass} ${
        isActive
          ? "border-cyan-400/45 shadow-[0_24px_80px_rgba(0,0,0,0.9),0_0_32px_rgba(34,211,238,0.16)]"
          : "border-white/15 shadow-[0_18px_50px_rgba(0,0,0,0.75)]"
      } ${minimized ? "hidden" : ""}`}
    >
      {/* macOS + Split-View Title Bar — touch-friendly hit targets on mobile */}
      <div
        onMouseDown={handleDragStart}
        onDoubleClick={onToggleMaximize}
        className={`flex items-center justify-between gap-2 border-b border-white/10 bg-black/55 px-2.5 sm:px-3.5 py-2 select-none ${
          mode === "normal" ? "cursor-grab active:cursor-grabbing" : ""
        }`}
      >
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          {/* macOS Traffic-Light Buttons (enlarged touch hit targets on mobile) */}
          <div
            className="flex items-center gap-2 md:gap-1.5 shrink-0"
            role="group"
            aria-label="Window traffic lights"
          >
            <button
              type="button"
              data-testid={`window-close-btn-${appId}`}
              onClick={onClose}
              aria-label="Close window"
              title="Close"
              className="group flex h-5 w-5 md:h-3.5 md:w-3.5 items-center justify-center rounded-full bg-[#FF5F56] ring-1 ring-black/25 transition-transform active:scale-90 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
            >
              <span className="sr-only">Close</span>
            </button>
            <button
              type="button"
              data-testid="window-minimize-btn"
              onClick={onMinimize}
              aria-label="Minimize window"
              title="Minimize"
              className="group flex h-5 w-5 md:h-3.5 md:w-3.5 items-center justify-center rounded-full bg-[#FFBD2E] ring-1 ring-black/25 transition-transform active:scale-90 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <span className="sr-only">Minimize</span>
            </button>
            <button
              type="button"
              data-testid="window-maximize-btn"
              aria-pressed={mode === "maximized"}
              onClick={onToggleMaximize}
              aria-label={mode === "maximized" ? "Restore window size" : "Maximize window"}
              title={mode === "maximized" ? "Restore" : "Maximize"}
              className="hidden md:flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#27C93F] ring-1 ring-black/25 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              <span className="sr-only">{mode === "maximized" ? "Restore" : "Maximize"}</span>
            </button>
          </div>

          {headerLeftExtra}

          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-cyan-500/10">
            <SubdomainIcon id={iconId ?? appId} scope="window" className="h-4 w-4" />
          </span>

          <div className="min-w-0">
            <h2 className="truncate font-mono text-xs font-bold text-white">{title}</h2>
            {subtitle && (
              <p className="hidden sm:block truncate font-mono text-[10px] text-white/50">{subtitle}</p>
            )}
          </div>
        </div>

        {/* Right Controls: Split Left, Split Right, Reload, Open in New Tab */}
        <div className="flex items-center gap-1 shrink-0">
          {headerRightExtra}

          <button
            type="button"
            data-testid={`window-split-left-${appId}`}
            aria-pressed={mode === "split-left"}
            onClick={onSplitLeft}
            aria-label="Split Left (50%)"
            title="Split Left (50%)"
            className={`hidden md:inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              mode === "split-left"
                ? "border-cyan-400/50 bg-cyan-500/25 text-cyan-200"
                : "border-white/10 text-white/60 hover:bg-white/10 hover:text-white"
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
            title="Split Right (50%)"
            className={`hidden md:inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
              mode === "split-right"
                ? "border-cyan-400/50 bg-cyan-500/25 text-cyan-200"
                : "border-white/10 text-white/60 hover:bg-white/10 hover:text-white"
            }`}
          >
            <PanelRight className="h-3.5 w-3.5" />
          </button>

          {onReload && (
            <button
              type="button"
              data-testid={`window-reload-${appId}`}
              onClick={onReload}
              aria-label="Reload window"
              title="Reload"
              className="inline-flex h-8 w-8 md:h-7 md:w-7 items-center justify-center rounded-lg border border-white/10 text-white/60 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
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
              className="inline-flex h-8 md:h-7 items-center gap-1 rounded-lg border border-cyan-400/30 bg-cyan-500/15 px-2 font-mono text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <span className="hidden sm:inline">↗</span>
              <ExternalLink className="h-3.5 w-3.5 md:h-3 md:w-3" />
            </a>
          )}
        </div>
      </div>

      {/* Window Body + Transparent Iframe Shield when unfocused or dragging */}
      <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
        {children}
        {hasIframe && (!isActive || isDragging) && (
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
    </section>
  );
}
