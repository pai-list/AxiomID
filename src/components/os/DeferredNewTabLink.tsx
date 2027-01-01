"use client";

import React, { memo, useCallback, useEffect, useRef, useState } from "react";

export type DeferredNewTabLinkProps = Omit<
  React.AnchorHTMLAttributes<HTMLAnchorElement>,
  "href" | "target" | "rel"
> & {
  href: string;
};

const LAUNCH_INDICATOR_RESET_MS = 240;

function shouldBypassDeferredOpen(
  e: React.MouseEvent<HTMLAnchorElement>,
  href: string,
): boolean {
  if (!href || e.defaultPrevented) return true;
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return true;
  if (typeof window === "undefined" || typeof window.open !== "function") return true;
  if (typeof navigator !== "undefined") {
    if (/PiBrowser/i.test(navigator.userAgent)) return true;
    const navWithActivation = navigator as Navigator & {
      userActivation?: { isActive?: boolean };
    };
    if (navWithActivation.userActivation && !navWithActivation.userActivation.isActive) {
      return true;
    }
  }
  return false;
}

/**
 * Semantic `<a target="_blank" rel="noopener noreferrer">` that defers the
 * browser's synchronous `mojom::FrameHost::CreateNewWindow` IPC past Frame 0
 * paint via `rAF -> setTimeout(0)`.
 *
 * Keeps right-click menus, keyboard Enter, middle-click, Cmd/Ctrl/Shift/Alt
 * clicks, and Pi Browser WebView behavior strictly native.
 */
export const DeferredNewTabLink = memo(function DeferredNewTabLink({
  href,
  onClick,
  children,
  ...rest
}: DeferredNewTabLinkProps) {
  const [launching, setLaunching] = useState(false);
  const rafRef = useRef<number | null>(null);
  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPendingTimers = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (openTimerRef.current !== null) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (resetTimerRef.current !== null) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearPendingTimers, [clearPendingTimers]);

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      onClick?.(e);
      if (shouldBypassDeferredOpen(e, href)) {
        return;
      }

      e.preventDefault();
      clearPendingTimers();
      setLaunching(true);

      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        openTimerRef.current = setTimeout(() => {
          openTimerRef.current = null;
          window.open(href, "_blank", "noopener,noreferrer");
        }, 0);
      });

      resetTimerRef.current = setTimeout(() => {
        resetTimerRef.current = null;
        setLaunching(false);
      }, LAUNCH_INDICATOR_RESET_MS);
    },
    [clearPendingTimers, href, onClick],
  );

  return (
    <a
      {...rest}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      data-launching={launching ? "true" : undefined}
      onClick={handleClick}
    >
      {children}
    </a>
  );
});
