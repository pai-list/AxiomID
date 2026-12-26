"use client";

import React, {
  createContext,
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
}

const DEFAULT_WINDOW_SUMMARY: AuraWindowSummary = {
  hasVisibleWindow: false,
  hasMaximizedWindow: false,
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

export function AuraWindowProvider({ children }: { children: React.ReactNode }) {
  const { language } = useLanguage();
  const [windows, setWindows] = useState<AuraWindowState[]>([]);
  const [activeWindowId, setActiveWindowId] = useState<DesktopAppId | null>(null);
  const zCounterRef = useRef(20);
  const iframeMapRef = useRef<Map<DesktopAppId, HTMLIFrameElement>>(new Map());
  const windowsRef = useRef<AuraWindowState[]>(windows);
  const activeWindowIdRef = useRef<DesktopAppId | null>(activeWindowId);

  useEffect(() => {
    windowsRef.current = windows;
  }, [windows]);

  useEffect(() => {
    activeWindowIdRef.current = activeWindowId;
  }, [activeWindowId]);

  const nextZ = useCallback(() => {
    zCounterRef.current += 1;
    return zCounterRef.current;
  }, []);

  const openWindow = useCallback(
    (id: DesktopAppId, mode?: AuraWindowMode) => {
      const z = nextZ();
      setWindows((prev) => {
        const existing = prev.find((w) => w.id === id);
        if (existing) {
          return prev.map((w) =>
            w.id === id
              ? {
                  ...w,
                  minimized: false,
                  zIndex: z,
                  mode: mode ?? w.mode,
                }
              : w,
          );
        }
        const offset = (prev.length % 5) * 24;
        return [
          ...prev,
          {
            id,
            mode: mode ?? "normal",
            minimized: false,
            zIndex: z,
            reloadKey: 0,
            position: { x: offset, y: offset },
          },
        ];
      });
      setActiveWindowId(id);
    },
    [nextZ],
  );

  const closeWindow = useCallback((id: DesktopAppId) => {
    iframeMapRef.current.delete(id);
    setWindows((prev) => {
      const remaining = prev.filter((w) => w.id !== id);
      const topVisible = [...remaining]
        .filter((w) => !w.minimized)
        .sort((a, b) => b.zIndex - a.zIndex)[0];
      setActiveWindowId((current) =>
        current === id ? (topVisible?.id ?? null) : current,
      );
      return remaining;
    });
  }, []);

  const minimizeWindow = useCallback((id: DesktopAppId) => {
    setWindows((prev) => {
      const next = prev.map((w) => (w.id === id ? { ...w, minimized: true } : w));
      const topVisible = [...next]
        .filter((w) => !w.minimized)
        .sort((a, b) => b.zIndex - a.zIndex)[0];
      setActiveWindowId((current) =>
        current === id ? (topVisible?.id ?? null) : current,
      );
      return next;
    });
  }, []);

  const minimizeAllWindows = useCallback(() => {
    setWindows((prev) => prev.map((w) => ({ ...w, minimized: true })));
    setActiveWindowId(null);
  }, []);

  const restoreWindow = useCallback(
    (id: DesktopAppId) => {
      const z = nextZ();
      setWindows((prev) =>
        prev.map((w) => (w.id === id ? { ...w, minimized: false, zIndex: z } : w)),
      );
      setActiveWindowId(id);
    },
    [nextZ],
  );

  const focusWindow = useCallback(
    (id: DesktopAppId) => {
      const z = nextZ();
      setWindows((prev) =>
        prev.map((w) => (w.id === id ? { ...w, minimized: false, zIndex: z } : w)),
      );
      setActiveWindowId(id);
    },
    [nextZ],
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
      const z = nextZ();
      setWindows((prev) =>
        prev.map((w) =>
          w.id === id
            ? {
                ...w,
                minimized: false,
                zIndex: z,
                mode: w.mode === "maximized" ? "normal" : "maximized",
              }
            : w,
        ),
      );
      setActiveWindowId(id);
    },
    [nextZ],
  );

  const snapWindow = useCallback(
    (id: DesktopAppId, side: "split-left" | "split-right") => {
      const z = nextZ();
      setWindows((prev) =>
        prev.map((w) =>
          w.id === id
            ? {
                ...w,
                minimized: false,
                zIndex: z,
                mode: w.mode === side ? "normal" : side,
              }
            : w,
        ),
      );
      setActiveWindowId(id);
    },
    [nextZ],
  );

  const centerWindow = useCallback(
    (id: DesktopAppId) => {
      const z = nextZ();
      setWindows((prev) =>
        prev.map((w) =>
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
      );
      setActiveWindowId(id);
    },
    [nextZ],
  );

  const reloadWindow = useCallback((id: DesktopAppId) => {
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, reloadKey: w.reloadKey + 1 } : w)),
    );
  }, []);

  const updateWindowPosition = useCallback((id: DesktopAppId, x: number, y: number) => {
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, position: { x, y } } : w)),
    );
  }, []);

  const updateWindowSize = useCallback((id: DesktopAppId, width: number, height: number) => {
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, size: { width, height } } : w)),
    );
  }, []);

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

  // Broadcast AURA_LANG_CHANGE to all open embedded iframes whenever language changes
  useEffect(() => {
    const lang: Language =
      language === "ar" || language === "zh" || language === "hi" ? language : "en";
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
  }, [language]);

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
    () => ({ hasVisibleWindow, hasMaximizedWindow }),
    [hasVisibleWindow, hasMaximizedWindow],
  );

  return (
    <AuraWindowContext.Provider value={value}>
      <AuraWindowSummaryContext.Provider value={summary}>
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
