"use client";

import { memo, useCallback, useEffect, useState, useRef } from "react";
import { useLanguage, type Language } from "@/app/context/language-context";
import {
  Building2,
  Camera,
  Compass,
  Cpu,
  Database,
  ExternalLink,
  Globe,
  LayoutGrid,
  MessageSquare,
  Monitor,
  NotebookPen,
  Plane,
  TrendingUp,
  X,
} from "lucide-react";
import { BUS_EVENTS, emit, on } from "./agent-bus";
import { useOptionalAuraWindows } from "./AuraWindowProvider";
import {
  AI_AGENCY_URL,
  AI_CAMERA_URL,
  AI_TRADING_URL,
  EVE_ASSISTANT_URL,
  MCP_APPS_CATALOG,
  STAYX_APP_URL,
  isDesktopAppId,
} from "./mcp-apps-catalog";
import { SUBDOMAINS_CATALOG, resolveSubdomainHref } from "./subdomains-catalog";
import { SubdomainIcon } from "./SubdomainIcons";

const LAUNCHERS = [
  { key: "control_center", label: "Control Center", href: "/dashboard", icon: LayoutGrid },
  { key: "desktop_gspace", label: "PAI Gspace", href: "https://gspace.axiomid.app", icon: Globe, app: "gspace" as const },
  { key: "desktop_assistant", label: "PAI Agent", href: EVE_ASSISTANT_URL, icon: MessageSquare, app: "assistant" as const },
  { key: "desktop_camera", label: "AI Camera", href: AI_CAMERA_URL, icon: Camera, app: "camera" as const },
  { key: "desktop_trading", label: "AI Trading", href: AI_TRADING_URL, icon: TrendingUp, app: "trading" as const },
  { key: "desktop_agency", label: "AI Agency", href: AI_AGENCY_URL, icon: Building2, app: "agency" as const },
  { key: "desktop_stayx", label: "Alpha Travel", href: STAYX_APP_URL, icon: Plane, app: "stayx" as const },
  { key: "plans", label: "Plans", href: "/plans", icon: Cpu },
  { key: "desktop_notes", label: "AI Notes", href: "https://memory.axiomid.app", icon: NotebookPen, app: "notes" as const },
  { key: "desktop_subdomains", label: "Subdomains", href: "https://index.axiomid.app", icon: Compass, app: "subdomains" as const },
  { key: "github", label: "GitHub", href: "https://github.com/pai-list", icon: ExternalLink },
];

const LAUNCHER_SUBDOMAIN_IDS = new Set([
  "skills",
  "mcp",
  "openid",
  "aip",
  "ppp",
  "node",
  "signaling",
  "agdp",
  "mail",
  "piverify",
  "docs",
  "site",
  "agency",
  "trade",
  "travel",
  "card",
  "camera",
]);

const MESH_LAUNCHERS = SUBDOMAINS_CATALOG.filter((entry) =>
  LAUNCHER_SUBDOMAIN_IDS.has(entry.id),
);

const SUBDOMAINS_SECTION_LABEL: Record<
  Language,
  { core: string; mesh: string; subdomainsTab: string; showDesktop: string; closeApp: string }
> = {
  en: {
    core: "AuraOS Apps",
    mesh: "Live *.axiomid.app Services (26)",
    subdomainsTab: "Subdomains",
    showDesktop: "Show Desktop",
    closeApp: "Close",
  },
  ar: {
    core: "تطبيقات AuraOS",
    mesh: "خدمات النطاقات الحية (26)",
    subdomainsTab: "كل النطاقات",
    showDesktop: "إظهار سطح المكتب",
    closeApp: "إغلاق",
  },
  zh: {
    core: "AuraOS 应用",
    mesh: "实时子域服务 (26)",
    subdomainsTab: "全部子域",
    showDesktop: "显示桌面",
    closeApp: "关闭",
  },
  hi: {
    core: "AuraOS ऐप्स",
    mesh: "लाइव सबडोमेन सेवाएँ (26)",
    subdomainsTab: "सबडोमेन",
    showDesktop: "डेस्कटॉप दिखाएँ",
    closeApp: "बंद करें",
  },
};

const LANG_ORDER: readonly Language[] = ["en", "ar", "zh", "hi"];
const APP_TITLE_KEYS: Record<string, string> = {
  notes: "desktop_notes",
  gspace: "desktop_gspace",
  subdomains: "desktop_subdomains",
  skills: "desktop_skills",
  mcp: "desktop_mcp",
  settings: "desktop_settings",
  code: "desktop_code",
  files: "desktop_files",
  assistant: "desktop_assistant",
  camera: "desktop_camera",
  trading: "desktop_trading",
  agency: "desktop_agency",
  stayx: "desktop_stayx",
};
const DATE_LOCALES: Record<Language, string> = {
  en: "en-US",
  ar: "ar-SA",
  zh: "zh-CN",
  hi: "hi-IN",
};

const DATE_FORMATTERS: Partial<Record<Language, Intl.DateTimeFormat>> = {};

function formatTaskbarNow(language: Language): string {
  const key: Language = language in DATE_LOCALES ? language : "en";
  let formatter = DATE_FORMATTERS[key];
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(DATE_LOCALES[key], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    DATE_FORMATTERS[key] = formatter;
  }
  return formatter.format(new Date());
}

const TaskbarClock = memo(function TaskbarClock({
  language,
  hasOpenApps,
}: {
  language: Language;
  hasOpenApps: boolean;
}) {
  const [now, setNow] = useState("");

  useEffect(() => {
    const tick = () => setNow(formatTaskbarNow(language));
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, [language]);

  const parts = now.split(",");

  return (
    <button
      type="button"
      aria-label="System time"
      className={`${
        hasOpenApps ? "hidden min-[380px]:flex" : "flex"
      } shrink-0 flex-col items-center justify-center rounded-xl bg-white/[0.06] px-2.5 sm:px-3.5 py-1 transition-colors hover:bg-white/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400`}
    >
      <span className="font-sans text-xs sm:text-sm font-semibold text-white whitespace-nowrap">{parts[1]?.trim() ?? ""}</span>
      <span className="font-sans text-[9px] sm:text-[10px] text-white/55 whitespace-nowrap">{parts[0]}</span>
    </button>
  );
});

interface TaskbarAppPillProps {
  appId: string;
  label: string;
  closeLabel: string;
  isActive: boolean;
  isMinimized: boolean;
  hasClose: boolean;
  onToggle: (appId: string) => void;
  onClose: (appId: string) => void;
}

const TaskbarAppPill = memo(function TaskbarAppPill({
  appId,
  label,
  closeLabel,
  isActive,
  isMinimized,
  hasClose,
  onToggle,
  onClose,
}: TaskbarAppPillProps) {
  const handleActivate = useCallback(() => {
    onToggle(appId);
  }, [appId, onToggle]);

  const handleClose = useCallback(() => {
    onClose(appId);
  }, [appId, onClose]);

  return (
    <div
      className={`group/pill relative inline-flex shrink-0 items-center rounded-2xl border transition-colors ${
        isActive
          ? "border-white/25 bg-white/[0.14] text-white"
          : isMinimized
            ? "border-amber-300/20 bg-white/[0.04] text-white/60 hover:bg-white/[0.09]"
            : "border-white/10 bg-white/[0.06] text-white/80 hover:bg-white/[0.11]"
      }`}
    >
      <div
        role="tab"
        tabIndex={0}
        aria-selected={isActive}
        data-testid={`taskbar-pill-${appId}`}
        data-minimized={isMinimized ? "true" : "false"}
        onClick={handleActivate}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleActivate();
          }
        }}
        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 py-1.5 ps-2.5 pe-2 font-sans text-[11px] font-medium whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-s-2xl"
      >
        <SubdomainIcon id={appId} scope="taskbar" className="h-4 w-4 shrink-0" />
        <span className="max-w-[84px] sm:max-w-[120px] truncate">{label}</span>
      </div>
      {hasClose && (
        <button
          type="button"
          data-testid={`taskbar-close-${appId}`}
          aria-label={`${closeLabel} ${label}`}
          title={`${closeLabel} ${label}`}
          onClick={handleClose}
          className="me-1 inline-flex h-7 w-7 items-center justify-center rounded-full text-white/75 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
      {/* macOS Dock Running Dot */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 h-1 rounded-full transition-[width,background-color] ${
          isActive
            ? "w-3.5 bg-cyan-300"
            : isMinimized
              ? "w-1.5 bg-amber-300/80"
              : "w-1.5 bg-white/50"
        }`}
      />
    </div>
  );
});

export const DesktopTaskbar = memo(function DesktopTaskbar() {
  const { t, language, setLanguage } = useLanguage();
  const auraWindows = useOptionalAuraWindows();
  const toggleWindowFromTaskbar = auraWindows?.toggleWindowFromTaskbar;
  const closeWindowFromTaskbar = auraWindows?.closeWindow;
  const handleTogglePill = useCallback(
    (appId: string) => {
      if (toggleWindowFromTaskbar && isDesktopAppId(appId)) {
        toggleWindowFromTaskbar(appId);
      } else {
        emit(BUS_EVENTS.openApp, appId);
      }
    },
    [toggleWindowFromTaskbar],
  );
  const handleClosePill = useCallback(
    (appId: string) => {
      if (closeWindowFromTaskbar && isDesktopAppId(appId)) {
        closeWindowFromTaskbar(appId);
      }
    },
    [closeWindowFromTaskbar],
  );
  const [cpu, setCpu] = useState<string | null>(null);
  const [launcherOpen, setLauncherOpen] = useState(false);
  const [windowState, setWindowState] = useState<{
    openApps: string[];
    activeApp: string | null;
    minimizedApps: string[];
  }>({
    openApps: [],
    activeApp: null,
    minimizedApps: [],
  });
  const launcherRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (auraWindows) return;
    return on<{ openApps?: string[]; activeApp?: string | null; minimizedApps?: string[] }>(
      BUS_EVENTS.windowState,
      (payload) => {
        if (!payload) return;
        setWindowState({
          openApps: Array.isArray(payload.openApps) ? payload.openApps : [],
          activeApp: payload.activeApp ?? null,
          minimizedApps: Array.isArray(payload.minimizedApps) ? payload.minimizedApps : [],
        });
      },
    );
  }, [auraWindows]);

  useEffect(() => {
    let alive = true;

    const measureEdge = async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      const start = typeof performance !== "undefined" ? performance.now() : Date.now();

      try {
        const res = await fetch("/api/telemetry", { cache: "no-store", signal: controller.signal });
        clearTimeout(timer);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        await res.json().catch(() => null);
        const end = typeof performance !== "undefined" ? performance.now() : Date.now();
        const ms = Math.max(1, Math.round(end - start));
        if (alive) {
          const next = `${ms}ms`;
          setCpu((prev) => (prev === next ? prev : next));
        }
      } catch {
        clearTimeout(timer);
        if (alive) setCpu((prev) => (prev === "OFFLINE" ? prev : "OFFLINE"));
      }
    };

    void measureEdge();
    const intervalId = setInterval(() => {
      if (document.hidden) return;
      void measureEdge();
    }, 45000);

    return () => {
      alive = false;
      clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (launcherRef.current && !launcherRef.current.contains(event.target as Node)) {
        setLauncherOpen(false);
      }
    }
    if (launcherOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [launcherOpen]);

  const lang: Language = language in SUBDOMAINS_SECTION_LABEL ? language : "en";
  const sectionLabels = SUBDOMAINS_SECTION_LABEL[lang];

  return (
    <div
      ref={launcherRef}
      className="fixed bottom-2 sm:bottom-4 left-1/2 z-50 -translate-x-1/2 w-[calc(100vw-1rem)] sm:w-auto max-w-[calc(100vw-1rem)] pb-[env(safe-area-inset-bottom)]"
    >
      {/* macOS Launchpad App Launcher popup */}
      {launcherOpen && (
        <div
          className="absolute bottom-[calc(4.25rem+env(safe-area-inset-bottom))] sm:bottom-20 left-1/2 -translate-x-1/2 z-50 w-[calc(100vw-1rem)] sm:w-[min(92vw,580px)] max-h-[65dvh] overflow-y-auto space-y-3 p-3.5 sm:p-4 rounded-[22px] bg-[#101422]/97 border border-white/15 ring-1 ring-inset ring-white/[0.08] shadow-[0_24px_70px_rgba(0,0,0,0.75)] animate-in fade-in zoom-in-95 duration-150"
          role="menu"
          aria-label="PAI Ecosystem Launchers"
        >
          <div className="font-sans text-[11px] font-semibold uppercase tracking-wider text-white/60 px-1">
            {sectionLabels.core}
          </div>
          <div className="grid grid-cols-3 min-[480px]:grid-cols-4 sm:grid-cols-5 gap-1.5">
            {LAUNCHERS.map(({ key, label, href, icon: FallbackIcon, app }) => {
              const translated = t(key);
              const fallback = key === "desktop_subdomains" ? sectionLabels.subdomainsTab : label;
              const displayLabel = translated && translated !== key ? translated : fallback;
              return (
                <a
                  key={label}
                  href={href}
                  target={href.startsWith("http") ? "_blank" : undefined}
                  rel={href.startsWith("http") ? "noopener noreferrer" : undefined}
                    onClick={(e) => {
                      setLauncherOpen(false);
                      if (app && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                        e.preventDefault();
                        if (auraWindows) {
                          auraWindows.openWindow(app);
                        } else {
                          emit(BUS_EVENTS.openApp, app);
                        }
                      }
                    }}
                  className="group relative flex flex-col items-center gap-1.5 p-2 rounded-2xl transition-all hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <span className="relative flex h-11 w-11 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-110 group-hover:-translate-y-0.5">
                    {app ? (
                      <SubdomainIcon id={app} scope="taskbar" className="h-10 w-10" />
                    ) : (
                      <span className="flex h-10 w-10 items-center justify-center rounded-[11px] border border-white/15 bg-gradient-to-br from-slate-700/80 to-slate-900/90 text-cyan-200 shadow-inner">
                        <FallbackIcon className="h-4.5 w-4.5" />
                      </span>
                    )}
                  </span>
                  <span className="text-[11px] font-sans font-medium text-white/85 text-center leading-tight">
                    {displayLabel}
                  </span>
                </a>
              );
            })}
          </div>

          <div className="border-t border-white/10 pt-2.5">
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="flex items-center gap-1.5 font-sans text-[11px] font-semibold text-white/65">
                <Database className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                {sectionLabels.mesh}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-56 overflow-y-auto">
              {MESH_LAUNCHERS.map((entry) => {
                const localized = entry.locales[lang];
                return (
                  <a
                    key={entry.id}
                    href={resolveSubdomainHref(entry.id)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setLauncherOpen(false)}
                    className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2 transition-colors hover:border-white/20 hover:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg">
                      <SubdomainIcon id={entry.id} scope="taskbar" className="h-7 w-7" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate font-sans text-[11px] font-semibold text-white">
                        {localized.name}
                      </div>
                      <div className="truncate font-mono text-[9px] text-white/50">
                        {entry.host}
                      </div>
                    </div>
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* macOS Frosted Glass Dock — responsive mobile dock without horizontal overflow */}
      <div
        data-testid="desktop-taskbar-bar"
        className="flex w-full sm:w-auto items-center justify-between sm:justify-start gap-1.5 sm:gap-2.5 rounded-[22px] sm:rounded-[26px] border border-white/15 bg-[#101422]/96 ring-1 ring-inset ring-white/[0.08] px-2 sm:px-3.5 py-1.5 sm:py-2 shadow-xl [contain:layout_style]"
        role="navigation"
        aria-label={t("aura_os")}
      >
        <button
          type="button"
          onClick={() => setLauncherOpen(!launcherOpen)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setLauncherOpen(false);
            }
          }}
          className="relative flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl sm:rounded-2xl border border-white/15 bg-gradient-to-br from-cyan-400/25 via-sky-500/15 to-indigo-500/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] transition-transform active:scale-95 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          aria-label="Aura App Launcher"
          aria-expanded={launcherOpen}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5 sm:h-6 sm:w-6 fill-cyan-400/20 text-cyan-300" aria-hidden="true">
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          </svg>
          <svg viewBox="0 0 24 24" className="absolute h-3.5 w-3.5 sm:h-4 sm:w-4 text-cyan-300" aria-hidden="true">
            <path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2" />
          </svg>
        </button>

        <div className="hidden sm:block h-8 w-px bg-white/15 shrink-0" aria-hidden="true" />
        {(() => {
          const openIds = Array.from(
            new Set([
              ...(auraWindows ? auraWindows.windows.map((w) => w.id) : []),
              ...windowState.openApps,
            ]),
          );
          const activeId = auraWindows?.activeWindowId ?? windowState.activeApp;
          const minimizedSet = new Set([
            ...(auraWindows ? auraWindows.windows.filter((w) => w.minimized).map((w) => w.id) : []),
            ...windowState.minimizedApps,
          ]);
          const hasVisibleWindow = openIds.some((id) => !minimizedSet.has(id));

          if (openIds.length === 0) {
            return (
              <span className="flex-1 sm:flex-initial truncate px-1.5 sm:px-3 font-sans text-[11px] sm:text-xs text-white/50">
                {t("desktop_no_apps")}
              </span>
            );
          }

          return (
            <div className="flex flex-1 min-w-0 sm:flex-initial items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden px-0.5 sm:px-1">
              <div
                className="flex items-center gap-1.5"
                role="tablist"
                aria-label="Open apps"
              >
                {openIds.map((appId) => {
                  const titleKey = APP_TITLE_KEYS[appId] ?? appId;
                  const translatedTitle = t(titleKey);
                  const catalogName = isDesktopAppId(appId)
                    ? MCP_APPS_CATALOG[appId].locales[lang].name
                    : undefined;
                  const fallback =
                    appId === "subdomains"
                      ? sectionLabels.subdomainsTab
                      : (catalogName ?? appId);
                  const label = translatedTitle !== titleKey ? translatedTitle : fallback;
                  const isMinimized = minimizedSet.has(appId);
                  const isActive = activeId === appId && !isMinimized;

                  return (
                    <TaskbarAppPill
                      key={appId}
                      appId={appId}
                      label={label}
                      closeLabel={sectionLabels.closeApp}
                      isActive={isActive}
                      isMinimized={isMinimized}
                      hasClose={Boolean(auraWindows && isDesktopAppId(appId))}
                      onToggle={handleTogglePill}
                      onClose={handleClosePill}
                    />
                  );
                })}
              </div>
              {auraWindows && hasVisibleWindow && (
                <button
                  type="button"
                  data-testid="dock-minimize-all-btn"
                  aria-label={sectionLabels.showDesktop}
                  title={sectionLabels.showDesktop}
                  onClick={() => auraWindows.minimizeAllWindows()}
                  className="inline-flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] text-white/75 transition-colors hover:bg-white/[0.14] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          );
        })()}
        <div className="hidden sm:block h-8 w-px bg-white/15 shrink-0" aria-hidden="true" />

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            aria-label="Cycle display language"
            data-testid="taskbar-lang-cycle"
            onClick={() => {
              const idx = LANG_ORDER.indexOf(language);
              const next = LANG_ORDER[(idx + 1) % LANG_ORDER.length];
              setLanguage(next);
            }}
            className="flex h-10 min-w-[44px] cursor-pointer items-center justify-center gap-1 sm:gap-1.5 rounded-xl bg-white/[0.06] px-2.5 text-[11px] sm:text-xs font-sans font-medium uppercase text-white/85 transition-colors hover:bg-white/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Globe className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
            <span>{(language || "en").toUpperCase()}</span>
          </button>
          <div className="hidden sm:flex h-9 sm:h-10 items-center gap-1.5 sm:gap-2 rounded-xl bg-emerald-400/10 border border-emerald-400/20 px-2 sm:px-3 transition-colors hover:bg-emerald-400/15">
            <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${cpu === "OFFLINE" ? "bg-rose-400" : "bg-emerald-400 animate-pulse"}`} aria-hidden="true" />
            <span className="text-[11px] sm:text-xs font-mono font-medium text-emerald-300 whitespace-nowrap">
              {cpu === "OFFLINE" ? "EDGE OFFLINE" : `EDGE ${cpu ?? "…"} · LIVE`}
            </span>
          </div>
        </div>

        <div className="hidden sm:block h-8 w-px bg-white/15 shrink-0" aria-hidden="true" />

        <TaskbarClock
          language={language}
          hasOpenApps={(auraWindows?.windows.length ?? 0) + windowState.openApps.length > 0}
        />
      </div>
    </div>
  );
});
