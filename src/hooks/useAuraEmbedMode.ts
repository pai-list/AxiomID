"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useLanguage, type Language } from "@/app/context/language-context";
import { isTrustedAuraOrigin } from "@/components/os/AuraWindowProvider";

export interface AuraEmbedModeState {
  /** True when rendered with `?embed=aura` or inside an iframe (`window.self !== window.top`). */
  isEmbedded: boolean;
  /** Request the parent Aura OS shell to open another app window. */
  openAuraApp: (appId: string) => void;
}

const VALID_LANGS = new Set<Language>(["en", "ar", "zh", "hi"]);

function detectAuraEmbed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("embed") === "aura") return true;
    if (window.self !== window.top) return true;
  } catch {
    // Accessing window.top across origins can throw SecurityError -> means we ARE embedded
    return true;
  }
  return false;
}

function subscribeNoop(): () => void {
  return () => {};
}

function getServerEmbedSnapshot(): boolean {
  return false;
}

/**
 * Shared hook for Aura OS embedded portals (`gspace`, `skills`, `mcp`, `earn`,
 * `learn`, `/dashboard/settings`):
 * - Detects `?embed=aura` or iframe hosting so duplicate top navbars can be hidden.
 * - Syncs `EN/AR/ZH/HI` language via `postMessage` (`AURA_LANG_CHANGE`).
 * - Exposes `openAuraApp(appId)` to emit `AURA_OPEN_APP` back to Aura OS.
 */
export function useAuraEmbedMode(): AuraEmbedModeState {
  const { setLanguage } = useLanguage();
  const isEmbedded = useSyncExternalStore(
    subscribeNoop,
    detectAuraEmbed,
    getServerEmbedSnapshot,
  );

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin && !isTrustedAuraOrigin(event.origin)) return;
      const data = event.data as { type?: unknown; lang?: unknown } | null;
      if (!data || typeof data !== "object") return;
      if (
        data.type === "AURA_LANG_CHANGE" &&
        typeof data.lang === "string" &&
        VALID_LANGS.has(data.lang as Language)
      ) {
        setLanguage(data.lang as Language);
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [setLanguage]);

  const openAuraApp = useCallback((appId: string) => {
    if (typeof window === "undefined") return;
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: "AURA_OPEN_APP", appId }, "*");
      }
    } catch {
      // Ignore restricted parent postMessage
    }
  }, []);

  return { isEmbedded, openAuraApp };
}
