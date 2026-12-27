"use client";

import React, {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLanguage, type Language } from "@/app/context/language-context";
import { BUS_EVENTS, emit, on } from "./agent-bus";
import { isDesktopAppId, type DesktopAppId } from "./mcp-apps-catalog";

export type AuraWindowMode = "normal" | "maximized" | "split-left" | "split-right";

export interface AuraWindowState {
  id: DesktopAppId;
  mode: AuraWindowMode;
  minimized: boolean;
  zIndex: number;
  reloadKey: number;
  position: { x: number; y: number };
  size?: { width: number; height: number };
}

export interface AuraWindowContextValue {
  windows: AuraWindowState[];
  activeWindowId: DesktopAppId | null;
  openWindow: (id: DesktopAppId, mode?: AuraWindowMode) => void;
  closeWindow: (id: DesktopAppId) => void;
  minimizeWindow: (id: DesktopAppId) => void;
  minimizeAllWindows: () => void;
  restoreWindow: (id: DesktopAppId) => void;
  toggleWindowFromTaskbar: (id: DesktopAppId) => void;
  toggleMaximize: (id: DesktopAppId) => void;
  snapWindow: (id: DesktopAppId, side: "split-left" | "split-right") => void;
  centerWindow: (id: DesktopAppId) => void;
  focusWindow: (id: DesktopAppId) => void;
  reloadWindow: (id: DesktopAppId) => void;
  updateWindowPosition: (id: DesktopAppId, x: number, y: number) => void;
  updateWindowSize: (id: DesktopAppId, width: number, height: number) => void;
  registerIframe: (id: DesktopAppId, el: HTMLIFrameElement | null) => void;
}

export interface AuraWindowSummary {
  hasVisibleWindow: boolean;
  hasMaximizedWindow: boolean;
  tooltipsVisible: boolean;
}

const DEFAULT_WINDOW_SUMMARY: AuraWindowSummary = {
  hasVisibleWindow: false,
  hasMaximizedWindow: false,
  tooltipsVisible: true,
};

const AuraWindowContext = createContext<AuraWindowContextValue | null>(null);
const AuraWindowSummaryContext = createContext<AuraWindowSummary>(DEFAULT_WINDOW_SUMMARY);

const TRUSTED_HOST_SUFFIX = ".axiomid.app";

export function isTrustedAuraOrigin(origin: string): boolean {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.toLowerCase();
    return (
      host === "axiomid.app" ||
      host === "www.axiomid.app" ||
      host.endsWith(TRUSTED_HOST_SUFFIX) ||
      host === "localhost" ||
      host === "127.0.0.1"
    );
  } catch {
    return false;
  }
}

const AuraIframeLangBridge = memo(function AuraIframeLangBridge({
  iframeMapRef,
}: {
  iframeMapRef: React.MutableRefObject<Map<DesktopAppId, HTMLIFrameElement>>;
}) {
  const { language } = useLanguage();

  useEffect(() => {
    const lang: Language =
      language === "ar" || language === "zh" || language === "hi" ? language : "en";
    const timer = setTimeout(() => {
      iframeMapRef.current.forEach((iframe) => {
        try {
          iframe.contentWindow?.postMessage(
            { type: "AURA_LANG_CHANGE", lang },
            "*",
          );
        } catch {
          // Ignore cross-origin postMessage restriction if frame is not ready
        }
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [language, iframeMapRef]);

  return null;
});

export function AuraWindowProvider({ children }: { children: React.ReactNode }) {
  const [windows, setWindows] = useState<AuraWindowState[]>([]);
  const [activeWindowId, setActiveWindowId] = useState<DesktopAppId | null>(null);
  const [tooltipsVisible, setTooltipsVisible] = useState(true);
  const zCounterRef = useRef(20);
  const iframeMapRef = useRef<Map<DesktopAppId, HTMLIFrameElement>>(new Map());
  const windowsRef = useRef<AuraWindowState[]>(windows);
  const activeWindowIdRef = useRef<DesktopAppId | null>(activeWindowId);
  const tooltipRestoreRafRef = useRef<number | null>(null);
  const tooltipRestoreTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    windowsRef.current = windows;
  }, [windows]);

  useEffect(() => {
    activeWindowIdRef.current = activeWindowId;
  }, [activeWindowId]);

  useEffect(() => {
    return () => {
      if (tooltipRestoreRafRef.current !== null) {
        cancelAnimationFrame(tooltipRestoreRafRef.current);
      }
      if (tooltipRestoreTimerRef.current !== null) {
        clearTimeout(tooltipRestoreTimerRef.current);
      }
    };
  }, []);

  const syncTooltipVisibility = useCallback((nextHasVisible: boolean) => {
    if (tooltipRestoreRafRef.current !== null) {
      cancelAnimationFrame(tooltipRestoreRafRef.current);
      tooltipRestoreRafRef.current = null;
    }
    if (tooltipRestoreTimerRef.current !== null) {
      clearTimeout(tooltipRestoreTimerRef.current);
      tooltipRestoreTimerRef.current = null;
    }
    if (nextHasVisible) {
      setTooltipsVisible(false);
      return;
    }
    tooltipRestoreRafRef.current = requestAnimationFrame(() => {
      tooltipRestoreRafRef.current = null;
      tooltipRestoreTimerRef.current = setTimeout(() => {
        tooltipRestoreTimerRef.current = null;
        setTooltipsVisible(true);
      }, 0);
    });
  }, []);

  const nextZ = useCallback(() => {
    zCounterRef.current += 1;
    return zCounterRef.current;
  }, []);

  const commitWindows = useCallback(
    (
      updater: (
        prevWindows: AuraWindowState[],
        prevActive: DesktopAppId | null,
      ) => { windows: AuraWindowState[]; activeWindowId: DesktopAppId | null } | null,
    ) => {
      const next = updater(windowsRef.current, activeWindowIdRef.current);
      if (!next) return;
      const windowsChanged = next.windows !== windowsRef.current;
      const activeChanged = next.activeWindowId !== activeWindowIdRef.current;
      windowsRef.current = next.windows;
      activeWindowIdRef.current = next.activeWindowId;
      if (windowsChanged) {
        setWindows(next.windows);
        syncTooltipVisibility(next.windows.some((w) => !w.minimized));
      }
      if (activeChanged) setActiveWindowId(next.activeWindowId);
    },
    [syncTooltipVisibility],
  );

  const openWindow = useCallback(
    (id: DesktopAppId, mode?: AuraWindowMode) => {
      commitWindows((prev) => {
        const z = nextZ();
        const existing = prev.find((w) => w.id === id);
        if (existing) {
          return {
            windows: prev.map((w) =>
              w.id === id
                ? {
                    ...w,
                    minimized: false,
                    zIndex: z,
                    mode: mode ?? w.mode,
                  }
                : w,
            ),
            activeWindowId: id,
          };
        }
        const offset = (prev.length % 5) * 24;
        return {
          windows: [
            ...prev,
            {
              id,
              mode: mode ?? "normal",
              minimized: false,
              zIndex: z,
              reloadKey: 0,
              position: { x: offset, y: offset },
            },
          ],
          activeWindowId: id,
        };
      });
    },
    [commitWindows, nextZ],
  );

  const closeWindow = useCallback(
    (id: DesktopAppId) => {
      iframeMapRef.current.delete(id);
      commitWindows((prev, currentActive) => {
        const remaining = prev.filter((w) => w.id !== id);
        if (remaining.length === prev.length && currentActive !== id) return null;
        const topVisible = [...remaining]
          .filter((w) => !w.minimized)
          .sort((a, b) => b.zIndex - a.zIndex)[0];
        return {
          windows: remaining,
          activeWindowId: currentActive === id ? (topVisible?.id ?? null) : currentActive,
        };
      });
    },
    [commitWindows],
  );

  const minimizeWindow = useCallback(
    (id: DesktopAppId) => {
      commitWindows((prev, currentActive) => {
        const target = prev.find((w) => w.id === id);
        if (!target || target.minimized) return null;
        const next = prev.map((w) => (w.id === id ? { ...w, minimized: true } : w));
        const topVisible = [...next]
          .filter((w) => !w.minimized)
          .sort((a, b) => b.zIndex - a.zIndex)[0];
        return {
          windows: next,
          activeWindowId: currentActive === id ? (topVisible?.id ?? null) : currentActive,
        };
      });
    },
    [commitWindows],
  );

  const minimizeAllWindows = useCallback(() => {
    commitWindows((prev) => {
      if (prev.every((w) => w.minimized)) return null;
      return {
        windows: prev.map((w) => (w.minimized ? w : { ...w, minimized: true })),
        activeWindowId: null,
      };
    });
  }, [commitWindows]);

  const restoreWindow = useCallback(
    (id: DesktopAppId) => {
      commitWindows((prev) => {
        if (!prev.some((w) => w.id === id)) return null;
        const z = nextZ();
        return {
          windows: prev.map((w) => (w.id === id ? { ...w, minimized: false, zIndex: z } : w)),
          activeWindowId: id,
        };
      });
    },
    [commitWindows, nextZ],
  );

  const focusWindow = useCallback(
    (id: DesktopAppId) => {
      commitWindows((prev, currentActive) => {
        const target = prev.find((w) => w.id === id);
        if (!target) return null;
        const maxZ = prev.reduce((acc, w) => (w.zIndex > acc ? w.zIndex : acc), target.zIndex);
        if (!target.minimized && currentActive === id && target.zIndex >= maxZ) {
          return null;
        }
        const z = nextZ();
        return {
          windows: prev.map((w) => (w.id === id ? { ...w, minimized: false, zIndex: z } : w)),
          activeWindowId: id,
        };
      });
    },
    [commitWindows, nextZ],
  );

  const toggleWindowFromTaskbar = useCallback(
    (id: DesktopAppId) => {
      const target = windowsRef.current.find((w) => w.id === id);
      if (!target) {
        openWindow(id);
        return;
      }
      if (target.minimized) {
        restoreWindow(id);
      } else if (activeWindowIdRef.current === id) {
        minimizeWindow(id);
      } else {
        focusWindow(id);
      }
    },
    [focusWindow, minimizeWindow, openWindow, restoreWindow],
  );

  const toggleMaximize = useCallback(
    (id: DesktopAppId) => {
      commitWindows((prev) => {
        if (!prev.some((w) => w.id === id)) return null;
        const z = nextZ();
        return {
          windows: prev.map((w) =>
            w.id === id
              ? {
                  ...w,
                  minimized: false,
                  zIndex: z,
                  mode: w.mode === "maximized" ? "normal" : "maximized",
                }
              : w,
          ),
          activeWindowId: id,
        };
      });
    },
    [commitWindows, nextZ],
  );

  const snapWindow = useCallback(
    (id: DesktopAppId, side: "split-left" | "split-right") => {
      commitWindows((prev) => {
        if (!prev.some((w) => w.id === id)) return null;
        const z = nextZ();
        return {
          windows: prev.map((w) =>
            w.id === id
              ? {
                  ...w,
                  minimized: false,
                  zIndex: z,
                  mode: w.mode === side ? "normal" : side,
                }
              : w,
          ),
          activeWindowId: id,
        };
      });
    },
    [commitWindows, nextZ],
  );

  const centerWindow = useCallback(
    (id: DesktopAppId) => {
      commitWindows((prev) => {
        if (!prev.some((w) => w.id === id)) return null;
        const z = nextZ();
        return {
          windows: prev.map((w) =>
            w.id === id
              ? {
                  ...w,
                  minimized: false,
                  zIndex: z,
                  mode: "normal",
                  position: { x: 0, y: 0 },
                  size: undefined,
                }
              : w,
          ),
          activeWindowId: id,
        };
      });
    },
    [commitWindows, nextZ],
  );

  const reloadWindow = useCallback(
    (id: DesktopAppId) => {
      commitWindows((prev, currentActive) => {
        if (!prev.some((w) => w.id === id)) return null;
        return {
          windows: prev.map((w) => (w.id === id ? { ...w, reloadKey: w.reloadKey + 1 } : w)),
          activeWindowId: currentActive,
        };
      });
    },
    [commitWindows],
  );

  const updateWindowPosition = useCallback(
    (id: DesktopAppId, x: number, y: number) => {
      commitWindows((prev, currentActive) => {
        const target = prev.find((w) => w.id === id);
        if (!target || (target.position.x === x && target.position.y === y)) return null;
        return {
          windows: prev.map((w) => (w.id === id ? { ...w, position: { x, y } } : w)),
          activeWindowId: currentActive,
        };
      });
    },
    [commitWindows],
  );

  const updateWindowSize = useCallback(
    (id: DesktopAppId, width: number, height: number) => {
      commitWindows((prev, currentActive) => {
        const target = prev.find((w) => w.id === id);
        if (!target || (target.size?.width === width && target.size?.height === height)) return null;
        return {
          windows: prev.map((w) => (w.id === id ? { ...w, size: { width, height } } : w)),
          activeWindowId: currentActive,
        };
      });
    },
    [commitWindows],
  );

  const registerIframe = useCallback(
    (id: DesktopAppId, el: HTMLIFrameElement | null) => {
      if (el) {
        iframeMapRef.current.set(id, el);
      } else {
        iframeMapRef.current.delete(id);
      }
    },
    [],
  );

  // Sync window state onto agent-bus for backward compatibility with standalone components
  useEffect(() => {
    emit(BUS_EVENTS.windowState, {
      openApps: windows.map((w) => w.id),
      activeApp: activeWindowId,
      minimizedApps: windows.filter((w) => w.minimized).map((w) => w.id),
    });
  }, [windows, activeWindowId]);

  // Listen for BUS_EVENTS.openApp so legacy emitters open windows in the provider
  useEffect(() => {
    return on<unknown>(BUS_EVENTS.openApp, (payload) => {
      if (typeof payload === "string" && isDesktopAppId(payload)) {
        openWindow(payload);
      }
    });
  }, [openWindow]);

  // Escape minimizes the currently active window (keeps iframe state alive)
  useEffect(() => {
    if (!activeWindowId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        minimizeWindow(activeWindowId);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeWindowId, minimizeWindow]);

  // Listen for AURA_OPEN_APP postMessage events from embedded *.axiomid.app portals
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!isTrustedAuraOrigin(event.origin)) return;
      const data = event.data as { type?: unknown; appId?: unknown } | null;
      if (!data || typeof data !== "object") return;
      if (
        data.type === "AURA_OPEN_APP" &&
        typeof data.appId === "string" &&
        isDesktopAppId(data.appId)
      ) {
        openWindow(data.appId);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [openWindow]);

  const value = useMemo<AuraWindowContextValue>(
    () => ({
      windows,
      activeWindowId,
      openWindow,
      closeWindow,
      minimizeWindow,
      minimizeAllWindows,
      restoreWindow,
      toggleWindowFromTaskbar,
      toggleMaximize,
      snapWindow,
      centerWindow,
      focusWindow,
      reloadWindow,
      updateWindowPosition,
      updateWindowSize,
      registerIframe,
    }),
    [
      windows,
      activeWindowId,
      openWindow,
      closeWindow,
      minimizeWindow,
      minimizeAllWindows,
      restoreWindow,
      toggleWindowFromTaskbar,
      toggleMaximize,
      snapWindow,
      centerWindow,
      focusWindow,
      reloadWindow,
      updateWindowPosition,
      updateWindowSize,
      registerIframe,
    ],
  );

  const hasVisibleWindow = windows.some((w) => !w.minimized);
  const hasMaximizedWindow = windows.some((w) => !w.minimized && w.mode === "maximized");
  const summary = useMemo<AuraWindowSummary>(
    () => ({ hasVisibleWindow, hasMaximizedWindow, tooltipsVisible }),
    [hasVisibleWindow, hasMaximizedWindow, tooltipsVisible],
  );

  return (
    <AuraWindowContext.Provider value={value}>
      <AuraWindowSummaryContext.Provider value={summary}>
        <AuraIframeLangBridge iframeMapRef={iframeMapRef} />
        {children}
      </AuraWindowSummaryContext.Provider>
    </AuraWindowContext.Provider>
  );
}

/**
 * Lightweight boolean-only window summary subscription so background canvas
 * and chrome components avoid re-rendering on window focus/drag/open churn.
 */
export function useAuraWindowSummary(): AuraWindowSummary {
  return useContext(AuraWindowSummaryContext);
}

/**
 * Access Aura OS window state. Returns `null` when rendered outside `AuraWindowProvider`
 * so standalone unit tests and `/harness` / `/memory` routes remain resilient.
 */
export function useOptionalAuraWindows(): AuraWindowContextValue | null {
  return useContext(AuraWindowContext);
}

export function useAuraWindows(): AuraWindowContextValue {
  const ctx = useContext(AuraWindowContext);
  if (!ctx) {
    throw new Error("useAuraWindows must be used within an AuraWindowProvider");
  }
  return ctx;
}
