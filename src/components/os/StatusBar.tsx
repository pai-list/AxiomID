"use client";

import { memo, useEffect, useState, useSyncExternalStore } from "react";
import { useLanguage, type Language } from "@/app/context/language-context";
import { WALLPAPER_STORAGE_KEY, getWallpaper } from "@/lib/wallpapers";

const GATEWAY_HEALTH_URL = "/api/healthz";
const SUPPORTED_LANGS: ReadonlyArray<{ code: Language; label: string; shortLabel: string }> = [
  { code: "en", label: "EN", shortLabel: "EN" },
  { code: "ar", label: "العربية", shortLabel: "ع" },
  { code: "zh", label: "中文", shortLabel: "中" },
  { code: "hi", label: "हिन्दी", shortLabel: "हि" },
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

export const StatusBar = memo(function StatusBar() {
  const { t, language, setLanguage } = useLanguage();
  const [health, setHealth] = useState<Health>("checking");
  const [pendingLang, setPendingLang] = useState<{ selected: Language; base: Language } | null>(null);
  const displayLang: Language =
    pendingLang && pendingLang.base === language ? pendingLang.selected : language;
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
      className="fixed top-0 inset-x-0 z-50 h-11 px-2.5 sm:px-4 flex items-center pointer-events-none"
      dir={dir}
      role="banner"
      aria-label={t("aura_os")}
    >
      <div className="ph-no-capture mx-auto w-full max-w-6xl min-w-0 flex items-center justify-between gap-1.5 sm:gap-2 rounded-full border border-white/[0.12] bg-[#0b1020]/94 px-2 sm:px-3.5 py-1 shadow-lg ring-1 ring-inset ring-white/[0.06] pointer-events-auto [contain:layout_style]">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400/30 to-indigo-500/25 ring-1 ring-inset ring-white/20 text-cyan-200 text-[10px] font-mono font-bold shadow-[0_0_12px_rgba(34,211,238,0.25)]">
            ◉
          </span>
          <span suppressHydrationWarning className="max-[380px]:hidden text-[11px] font-sans font-semibold tracking-tight text-white/95 truncate">{t("aura_os")}</span>
          <span
            suppressHydrationWarning
            className={`inline-flex h-4 px-1.5 sm:px-2 items-center gap-1 rounded-full text-[9px] font-mono font-semibold shrink-0 ring-1 ring-inset ${
              health === "ok"
                ? "bg-emerald-400/15 text-emerald-300 ring-emerald-400/30"
                : "bg-amber-400/15 text-amber-300 ring-amber-400/30"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${health === "ok" ? "bg-emerald-400" : "bg-amber-400 animate-pulse"}`}
            />
            {health === "ok" ? t("live") : t("degraded")}
          </span>
        </div>
        <div className="flex items-center gap-1 sm:gap-2.5 min-w-0 shrink-0">
          <button
            type="button"
            data-testid="theme-switcher-btn"
            aria-label="Change AuraOS background theme"
            onClick={() => window.dispatchEvent(new CustomEvent("aura:wallpaper-menu-toggle"))}
            className="flex min-h-[28px] items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] px-2 sm:px-2.5 py-1 text-[10px] font-sans font-medium text-white/85 transition-colors hover:border-white/25 hover:bg-white/[0.12] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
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
            className="flex items-center gap-0.5 rounded-full border border-white/12 bg-white/[0.05] p-0.5"
            role="group"
            aria-label="Language selector"
          >
            {SUPPORTED_LANGS.map(({ code, label, shortLabel }) => (
              <button
                key={code}
                type="button"
                data-testid={`lang-btn-${code}`}
                onClick={() => {
                  if (code === displayLang) return;
                  setPendingLang({ selected: code, base: language });
                  setLanguage(code);
                }}
                aria-pressed={displayLang === code}
                aria-label={`Switch language to ${code.toUpperCase()}`}
                className={`min-h-[24px] rounded-full px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-sans whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  displayLang === code
                    ? "bg-white/[0.18] text-white font-semibold shadow-sm"
                    : "text-white/60 hover:bg-white/[0.09] hover:text-white"
                }`}
              >
                <span className="min-[420px]:hidden">{shortLabel}</span>
                <span className="hidden min-[420px]:inline">{label}</span>
              </button>
            ))}
          </div>
          <span className="hidden md:inline text-[10px] font-mono text-white/45" aria-label="Protocol">
            PAI v3.0
          </span>
        </div>
      </div>
    </header>
  );
});