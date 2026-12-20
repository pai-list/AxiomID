"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useLanguage, type Language } from "@/app/context/language-context";
import { WALLPAPER_STORAGE_KEY, getWallpaper } from "@/lib/wallpapers";

const GATEWAY_HEALTH_URL = "https://skills.axiomid.app/llms.txt";
const SUPPORTED_LANGS: ReadonlyArray<{ code: Language; label: string }> = [
  { code: "en", label: "EN" },
  { code: "ar", label: "العربية" },
  { code: "zh", label: "中文" },
  { code: "hi", label: "हिन्दी" },
];

type Health = "checking" | "ok" | "down";

function subscribeWallpaper(callback: () => void) {
  window.addEventListener("aura:wallpaper", callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener("aura:wallpaper", callback);
    window.removeEventListener("storage", callback);
  };
}

function getWallpaperSnapshot(): string | null {
  try {
    return localStorage.getItem(WALLPAPER_STORAGE_KEY);
  } catch {
    return null;
  }
}

function getServerWallpaperSnapshot(): string | null {
  return null;
}

export function StatusBar() {
  const { t, language, setLanguage } = useLanguage();
  const [health, setHealth] = useState<Health>("checking");
  const savedWallpaperId = useSyncExternalStore(
    subscribeWallpaper,
    getWallpaperSnapshot,
    getServerWallpaperSnapshot,
  );
  const theme = getWallpaper(savedWallpaperId);
  const dir = language === "ar" ? "rtl" : "ltr";

  useEffect(() => {
    if (process.env.NODE_ENV === "test") return;
    const controller = new AbortController();

    const probe = async () => {
      try {
        // Try skills gateway with 3s timeout
        const timeoutController = new AbortController();
        const timer = setTimeout(() => timeoutController.abort(), 3000);
        
        let res = await fetch(GATEWAY_HEALTH_URL, { signal: timeoutController.signal }).catch(() => null);
        clearTimeout(timer);

        // Fallback to local endpoint if gateway is unreachable
        if (!res || !res.ok) {
          res = await fetch("/llms.txt", { signal: controller.signal }).catch(() => null);
        }

        setHealth(res && res.ok ? "ok" : "down");
      } catch (err: unknown) {
        if (err instanceof Error && err.name !== "AbortError" && !controller.signal.aborted) {
          setHealth("down");
        }
      }
    };
    probe();
    const id = setInterval(probe, 60000);
    return () => {
      controller.abort();
      clearInterval(id);
    };
  }, []);

  return (
    <header
      suppressHydrationWarning
      className="fixed top-0 left-0 right-0 z-50 h-11 px-2.5 sm:px-4 flex items-center pointer-events-none"
      dir={dir}
      role="banner"
      aria-label={t("aura_os")}
    >
      <div className="mx-auto w-full max-w-5xl flex items-center justify-between gap-2 pointer-events-auto">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-cyan-400/20 text-cyan-400 text-[10px] font-mono font-bold">
            ◉
          </span>
          <span suppressHydrationWarning className="max-[380px]:hidden text-[11px] font-mono text-white/80 truncate">{t("aura_os")}</span>
          <span
            suppressHydrationWarning
            className={`flex h-4 px-1.5 sm:px-2 items-center rounded-full text-[9px] font-mono font-medium shrink-0 ${
              health === "ok" ? "bg-emerald-400/20 text-emerald-400" : "bg-amber-400/20 text-amber-400"
            }`}
          >
            {health === "ok" ? t("live") : t("degraded")}
          </span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <button
            type="button"
            data-testid="theme-switcher-btn"
            aria-label="Change AuraOS background theme"
            onClick={() => window.dispatchEvent(new CustomEvent("aura:wallpaper-menu-toggle"))}
            className="flex items-center gap-1.5 rounded-md border border-white/10 bg-black/40 px-2 py-1 text-[10px] font-mono text-white/80 backdrop-blur-md transition-colors hover:border-cyan-400/40 hover:bg-white/10 hover:text-white"
          >
            <span
              suppressHydrationWarning
              aria-hidden="true"
              className="h-2 w-2 rounded-full"
              style={{
                backgroundColor: theme.palette.accent,
                boxShadow: `0 0 8px ${theme.palette.accent}`,
              }}
            />
            <span suppressHydrationWarning className="hidden sm:inline">{theme.name}</span>
          </button>
          <div
            className="flex items-center gap-0.5 sm:gap-1 rounded-md border border-white/10 bg-black/40 px-1 sm:px-1.5 py-0.5 backdrop-blur-md"
            role="group"
            aria-label="Language selector"
          >
            {SUPPORTED_LANGS.map(({ code, label }) => (
              <button
                key={code}
                type="button"
                data-testid={`lang-btn-${code}`}
                onClick={() => setLanguage(code)}
                aria-pressed={language === code}
                aria-label={`Switch language to ${code.toUpperCase()}`}
                className={`rounded px-1.5 sm:px-2 py-0.5 sm:py-1 text-[9px] sm:text-[10px] font-mono transition-colors ${
                  language === code
                    ? "bg-cyan-400/25 text-cyan-200 font-semibold"
                    : "text-white/60 hover:bg-white/10 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="hidden sm:inline text-[10px] font-mono text-white/40" aria-label="Protocol">
            PAI v3.0
          </span>
          <span className="hidden sm:inline text-[10px] font-mono text-white/40" aria-label="Network">
            Pi Network
          </span>
        </div>
      </div>
    </header>
  );
}