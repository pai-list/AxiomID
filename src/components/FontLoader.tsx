"use client";

import { useEffect, useRef } from "react";
import { useLanguage } from "@/app/context/language-context";

const FONT_CONFIGS = {
  en: {
    families: [
      { name: "Inter", weights: [400, 500, 700], display: "swap" },
      { name: "JetBrains Mono", weights: [400, 500, 700], display: "swap" }
    ],
    subsets: ["latin"]
  },
  ar: {
    families: [
      { name: "Noto Sans Arabic", weights: [400, 500, 700], display: "swap" },
      { name: "Noto Naskh Arabic", weights: [400, 500, 700], display: "swap" },
      { name: "Cairo", weights: [400, 500, 700], display: "swap" },
      { name: "JetBrains Mono", weights: [400, 500, 700], display: "swap" }
    ],
    subsets: ["arabic"]
  },
  zh: {
    families: [
      { name: "Noto Sans SC", weights: [400, 500, 700], display: "swap" },
      { name: "JetBrains Mono", weights: [400, 500, 700], display: "swap" }
    ],
    subsets: ["chinese-simplified"]
  },
  hi: {
    families: [
      { name: "Noto Sans Devanagari", weights: [400, 500, 700], display: "swap" },
      { name: "Inter", weights: [400, 500, 700], display: "swap" },
      { name: "JetBrains Mono", weights: [400, 500, 700], display: "swap" }
    ],
    subsets: ["devanagari", "latin"]
  }
};

const FONT_URLS = {
  "Inter": "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700&display=swap",
  "JetBrains Mono": "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;700&display=swap",
  "Noto Sans Arabic": "https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@400;500;700&display=swap",
  "Noto Naskh Arabic": "https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;500;700&display=swap",
  "Cairo": "https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;700&display=swap",
  "Noto Sans SC": "https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500;700&display=swap",
  "Noto Sans Devanagari": "https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;700&display=swap"
};

const pendingFontLoads = new Map<string, Promise<boolean>>();

function injectFontStylesheet(familyName: string, url: string): Promise<boolean> {
  const existing = document.head.querySelector(`link[data-font-family="${familyName}"]`);
  if (existing?.getAttribute("data-loaded") === "true") {
    return Promise.resolve(true);
  }
  const inFlight = pendingFontLoads.get(familyName);
  if (inFlight) {
    return inFlight;
  }

  const promise = new Promise<boolean>((resolve) => {
    const link = (existing as HTMLLinkElement | null) ?? document.createElement("link");
    if (!existing) {
      link.rel = "stylesheet";
      link.href = url;
      link.setAttribute("data-font-family", familyName);
    }
    const onLoad = () => {
      link.removeEventListener("error", onError);
      link.setAttribute("data-loaded", "true");
      pendingFontLoads.delete(familyName);
      resolve(true);
    };
    const onError = () => {
      link.removeEventListener("load", onLoad);
      link.remove();
      pendingFontLoads.delete(familyName);
      resolve(false);
    };
    link.addEventListener("load", onLoad, { once: true });
    link.addEventListener("error", onError, { once: true });
    if (!existing) {
      document.head.appendChild(link);
    }
  });

  pendingFontLoads.set(familyName, promise);
  return promise;
}

export function FontLoader() {
  const { language } = useLanguage();
  const loadedFontsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const config = FONT_CONFIGS[language];
    if (!config) return;

    let cancelled = false;
    let idleId: number | null = null;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const loadFonts = () => {
      if (cancelled) return;
      const fontPromises = config.families.map(async (family) => {
        const url = FONT_URLS[family.name as keyof typeof FONT_URLS];
        if (!url) return;
        const loaded = await injectFontStylesheet(family.name, url);
        if (loaded && !cancelled) {
          loadedFontsRef.current.add(family.name);
        }
      });

      void Promise.all(fontPromises).then(() => {
        if (!cancelled) {
          document.documentElement.setAttribute("data-fonts-loaded", language);
        }
      });
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, options?: { timeout?: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === "function") {
      idleId = win.requestIdleCallback(loadFonts, { timeout: 2000 });
    } else {
      timerId = setTimeout(loadFonts, 1200);
    }

    return () => {
      cancelled = true;
      if (idleId !== null && typeof win.cancelIdleCallback === "function") {
        win.cancelIdleCallback(idleId);
      }
      if (timerId !== null) {
        clearTimeout(timerId);
      }
    };
  }, [language]);

  // Agent API: expose font loading status
  useEffect(() => {
    window.axiomid = window.axiomid ?? {};
    window.axiomid.fonts = {
      getLoaded: () => Array.from(loadedFontsRef.current),
      isReady: (lang: string) => {
        const config = FONT_CONFIGS[lang as keyof typeof FONT_CONFIGS];
        if (!config) return true;
        return config.families.every((f) => loadedFontsRef.current.has(f.name));
      },
      preload: async (lang: string) => {
        const config = FONT_CONFIGS[lang as keyof typeof FONT_CONFIGS];
        if (!config) return;

        await Promise.all(
          config.families.map(async (family) => {
            const url = FONT_URLS[family.name as keyof typeof FONT_URLS];
            if (!url) return;
            const loaded = await injectFontStylesheet(family.name, url);
            if (loaded) {
              loadedFontsRef.current.add(family.name);
            }
          }),
        );
      },
    };
  }, [language]);

  return null; // This component doesn't render anything
}

export function useFontStatus(lang?: string) {
  const { language } = useLanguage();
  const targetLang = lang || language;
  const config = FONT_CONFIGS[targetLang as keyof typeof FONT_CONFIGS];

  if (!config) return { ready: true, loaded: [], pending: [] };

  const loaded: string[] = typeof window !== "undefined" && window.axiomid?.fonts
    ? window.axiomid.fonts.getLoaded()
    : [];

  return {
    ready: config.families.every(f => loaded.includes(f.name)),
    loaded: config.families.filter(f => loaded.includes(f.name)).map(f => f.name),
    pending: config.families.filter(f => !loaded.includes(f.name)).map(f => f.name)
  };
}

// Global font status for agents
if (typeof window !== "undefined") {
  window.axiomid = window.axiomid ?? {};
  window.axiomid.getFontStatus = () => {
    const root = document.documentElement;
    return {
      currentLanguage: root.getAttribute("data-language") || "en",
      fontsLoaded: root.getAttribute("data-fonts-loaded") || "none",
      direction: root.getAttribute("dir") || "ltr"
    };
  };
}