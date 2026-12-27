"use client";

import { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef, ReactNode } from "react";
import { getTranslation } from "@/i18n";

export type Language = "en" | "ar" | "zh" | "hi";

export interface FontConfig {
  family: string;
  weight: {
    regular: number;
    medium: number;
    bold: number;
  };
  size: {
    base: number;
    scale: number;
  };
  lineHeight: {
    tight: number;
    normal: number;
    relaxed: number;
  };
}

export interface LanguageConfig {
  code: Language;
  name: string;
  nativeName: string;
  dir: "ltr" | "rtl";
  font: FontConfig;
  flag: string;
  locale: string;
}

export interface LanguageContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  config: LanguageConfig;
  allConfigs: Record<Language, LanguageConfig>;
  t: (key: string) => string;
  isAgentMode: boolean;
  setAgentMode: (enabled: boolean) => void;
}

// ─── Agent-First Language Configurations ───

const LANGUAGE_CONFIGS: Record<Language, LanguageConfig> = {
  en: {
    code: "en",
    name: "English",
    nativeName: "English",
    dir: "ltr",
    flag: "🇺🇸",
    locale: "en-US",
    font: {
      family: "'Inter', 'Noto Sans', system-ui, sans-serif",
      weight: { regular: 400, medium: 500, bold: 700 },
      size: { base: 16, scale: 1.2 },
      lineHeight: { tight: 1.1, normal: 1.5, relaxed: 1.75 }
    }
  },
  ar: {
    code: "ar",
    name: "Arabic",
    nativeName: "العربية",
    dir: "rtl",
    flag: "🇸🇦",
    locale: "ar-SA",
    font: {
      family: "'Noto Naskh Arabic', 'Cairo', 'Amiri', system-ui, sans-serif",
      weight: { regular: 400, medium: 500, bold: 700 },
      size: { base: 16, scale: 1.2 },
      lineHeight: { tight: 1.2, normal: 1.6, relaxed: 1.85 }
    }
  },
  zh: {
    code: "zh",
    name: "Chinese",
    nativeName: "中文",
    dir: "ltr",
    flag: "🇨🇳",
    locale: "zh-CN",
    font: {
      family: "'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif",
      weight: { regular: 400, medium: 500, bold: 700 },
      size: { base: 16, scale: 1.2 },
      lineHeight: { tight: 1.15, normal: 1.55, relaxed: 1.8 }
    }
  },
  hi: {
    code: "hi",
    name: "Hindi",
    nativeName: "हिन्दी",
    dir: "ltr",
    flag: "🇮🇳",
    locale: "hi-IN",
    font: {
      family: "'Noto Sans Devanagari', 'Inter', system-ui, sans-serif",
      weight: { regular: 400, medium: 500, bold: 700 },
      size: { base: 16, scale: 1.2 },
      lineHeight: { tight: 1.2, normal: 1.6, relaxed: 1.85 }
    }
  }
};

// ─── CSS Variable Generator (Agent-Readable) ───

export function generateCSSVariables(config: LanguageConfig): Record<string, string> {
  return {
    "--font-family": config.font.family,
    "--font-weight-regular": String(config.font.weight.regular),
    "--font-weight-medium": String(config.font.weight.medium),
    "--font-weight-bold": String(config.font.weight.bold),
    "--font-size-base": `${config.font.size.base}px`,
    "--font-size-scale": String(config.font.size.scale),
    "--line-height-tight": String(config.font.lineHeight.tight),
    "--line-height-normal": String(config.font.lineHeight.normal),
    "--line-height-relaxed": String(config.font.lineHeight.relaxed),
    "--text-direction": config.dir,
    "--language-code": config.code,
    "--language-locale": config.locale
  };
}

// ─── Context ───

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ 
  children, 
  defaultLanguage = "en",
  enableAgentMode = false 
}: { 
  children: ReactNode; 
  defaultLanguage?: Language;
  enableAgentMode?: boolean;
}) {
  // Always initialize from SSR-provided defaultLanguage to avoid React #418 hydration mismatches.
  // Legacy localStorage values (before cookie persistence) migrate inside a mount effect below.
  const [language, setLanguageState] = useState<Language>(defaultLanguage);
  
  const [agentMode, setAgentMode] = useState(enableAgentMode);
  const didCheckLegacyRef = useRef(false);

  const applyLanguageDOM = useCallback((lang: Language) => {
    const config = LANGUAGE_CONFIGS[lang] ?? LANGUAGE_CONFIGS.en;
    try {
      if (localStorage.getItem("axiomid-language") !== lang) {
        localStorage.setItem("axiomid-language", lang);
      }
    } catch {
      // Ignore storage access errors
    }
    const cookieVal = `axiomid-language=${lang}`;
    if (!document.cookie.split(";").some((c) => c.trim() === cookieVal)) {
      document.cookie = `${cookieVal}; path=/; max-age=31536000; SameSite=Lax`;
    }

    const root = document.documentElement;
    const isAlreadyApplied =
      root.style.getPropertyValue("--language-code") === lang &&
      root.dir === config.dir &&
      root.lang === config.locale;
    if (isAlreadyApplied) return;

    // Apply CSS variables to document root (agent-readable)
    const cssVars = generateCSSVariables(config);
    Object.entries(cssVars).forEach(([key, value]) => {
      root.style.setProperty(key, value);
    });

    // Set document direction
    root.dir = config.dir;
    root.lang = config.locale;

    // Dispatch custom event for agents listening
    window.dispatchEvent(new CustomEvent("axiomid:language-changed", {
      detail: { language: lang, config, timestamp: Date.now() }
    }));
  }, []);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    applyLanguageDOM(lang);
  }, [applyLanguageDOM]);

  // Initialize on mount and subscribe to agent-initiated language changes
  useEffect(() => {
    const handleAgentLanguageChange = (event: CustomEvent<{ source?: string; language?: Language }>) => {
      if (event.detail?.source === "agent" && event.detail?.language) {
        setLanguage(event.detail.language);
      }
    };

    window.addEventListener("axiomid:agent-set-language", handleAgentLanguageChange as EventListener);

    if (!didCheckLegacyRef.current) {
      didCheckLegacyRef.current = true;
      const hasCookie = document.cookie
        .split(";")
        .some((c) => c.trim().startsWith("axiomid-language="));
      if (!hasCookie) {
        try {
          const saved =
            localStorage.getItem("axiomid-language") ||
            localStorage.getItem("aix_language");
          if (saved && saved in LANGUAGE_CONFIGS && saved !== language) {
            // Migrate legacy localStorage preference BEFORE applyLanguageDOM overwrites it
            window.dispatchEvent(
              new CustomEvent("axiomid:agent-set-language", {
                detail: { language: saved as Language, source: "agent", timestamp: Date.now() },
              }),
            );
            return () => window.removeEventListener("axiomid:agent-set-language", handleAgentLanguageChange as EventListener);
          }
        } catch {
          // Ignore storage access errors
        }
      }
    }

    applyLanguageDOM(language);
    return () => window.removeEventListener("axiomid:agent-set-language", handleAgentLanguageChange as EventListener);
  }, [language, applyLanguageDOM, setLanguage]);

  // Translation function
  const t = useCallback((key: string) => {
    return getTranslation(language, key);
  }, [language]);

  const config = LANGUAGE_CONFIGS[language];

  const contextValue = useMemo<LanguageContextValue>(
    () => ({
      language,
      setLanguage,
      config,
      allConfigs: LANGUAGE_CONFIGS,
      t,
      isAgentMode: agentMode,
      setAgentMode,
    }),
    [language, setLanguage, config, t, agentMode],
  );

  return (
    <LanguageContext.Provider value={contextValue}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return context;
}

// ─── Agent API (Exposed globally for agent access) ───

export interface AxiomIdLanguageApi {
  get: () => Language;
  set: (lang: Language) => void;
  getConfig: (lang?: Language) => LanguageConfig;
  getAllConfigs: () => Record<Language, LanguageConfig>;
  subscribe: (callback: (lang: Language) => void) => () => void;
}

export interface AxiomIdFontsApi {
  getLoaded: () => string[];
  isReady: (lang: string) => boolean;
  preload: (lang: string) => Promise<void>;
}

declare global {
  interface Window {
    axiomid?: {
      language?: AxiomIdLanguageApi;
      fonts?: AxiomIdFontsApi;
      getFontStatus?: () => {
        currentLanguage: string;
        fontsLoaded: string;
        direction: string;
      };
      [key: string]: unknown;
    };
  }
}

if (typeof window !== "undefined") {
  // Agent can call: window.axiomid?.language?.set("ar")
  window.axiomid = window.axiomid ?? {};
  window.axiomid.language = {
    get: () => {
      const stored = typeof window !== "undefined" ? localStorage.getItem("axiomid-language") : null;
      return stored && stored in LANGUAGE_CONFIGS ? (stored as Language) : "en";
    },
    set: (lang: Language) => {
      window.dispatchEvent(new CustomEvent("axiomid:agent-set-language", {
        detail: { language: lang, source: "agent", timestamp: Date.now() }
      }));
    },
    getConfig: (lang?: Language) => {
      const targetLang = lang || window.axiomid?.language?.get() || "en";
      return LANGUAGE_CONFIGS[targetLang] ?? LANGUAGE_CONFIGS.en;
    },
    getAllConfigs: () => LANGUAGE_CONFIGS,
    subscribe: (callback: (lang: Language) => void) => {
      const handler = (e: CustomEvent<{ language: Language }>) => callback(e.detail.language);
      window.addEventListener("axiomid:language-changed", handler as EventListener);
      return () => window.removeEventListener("axiomid:language-changed", handler as EventListener);
    }
  };
}