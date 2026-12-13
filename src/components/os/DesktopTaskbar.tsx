"use client";

import { useEffect, useState, useRef } from "react";
import { useLanguage, type Language } from "@/app/context/language-context";
import {
  Compass,
  Cpu,
  Database,
  ExternalLink,
  Globe,
  LayoutGrid,
  MessageSquare,
  NotebookPen,
  RotateCcw,
  Terminal,
} from "lucide-react";
import { BUS_EVENTS, emit, on } from "./agent-bus";
import { useOptionalAuraWindows } from "./AuraWindowProvider";
import {
  AXIOM_RESET_URL,
  EVE_ASSISTANT_URL,
  MCP_APPS_CATALOG,
  isDesktopAppId,
} from "./mcp-apps-catalog";
import { SUBDOMAINS_CATALOG, resolveSubdomainHref } from "./subdomains-catalog";
import { SubdomainIcon } from "./SubdomainIcons";

const LAUNCHERS = [
  { key: "control_center", label: "Control Center", href: "/dashboard", icon: LayoutGrid, app: "agents" as const },
  { key: "desktop_gspace", label: "PAI Gspace", href: "https://gspace.axiomid.app", icon: Globe, app: "gspace" as const },
  { key: "desktop_assistant", label: "Eve AI Assistant", href: EVE_ASSISTANT_URL, icon: MessageSquare, app: "assistant" as const },
  { key: "desktop_axiom_reset", label: "Axiom Reset", href: AXIOM_RESET_URL, icon: RotateCcw, app: "axiom_reset" as const },
  { key: "plans", label: "Plans", href: "/plans", icon: Cpu },
  { key: "desktop_terminal", label: "AI Terminal", href: "https://harness.axiomid.app", icon: Terminal, app: "terminal" as const },
  { key: "desktop_notes", label: "AI Notes", href: "https://memory.axiomid.app", icon: NotebookPen, app: "notes" as const },
  { key: "desktop_subdomains", label: "Subdomains", href: "https://index.axiomid.app", icon: Compass, app: "subdomains" as const },
  { key: "github", label: "GitHub", href: "https://github.com/pai-list", icon: ExternalLink },
];

const LAUNCHER_SUBDOMAIN_IDS = new Set([
  "skills",
  "mcp",
  "earn",
  "learn",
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
]);

const SUBDOMAINS_SECTION_LABEL: Record<Language, { core: string; mesh: string; subdomainsTab: string }> = {
  en: { core: "AuraOS Core", mesh: "Live *.axiomid.app Subdomains (25)", subdomainsTab: "Subdomains" },
  ar: { core: "تطبيقات النظام", mesh: "النطاقات الفرعية الحية (25)", subdomainsTab: "كل النطاقات" },
  zh: { core: "核心桌面应用", mesh: "实时子域服务网 (25)", subdomainsTab: "全部子域" },
  hi: { core: "कोर ऐप्स", mesh: "लाइव सबडोमेन नेटवर्क (25)", subdomainsTab: "सबडोमेन" },
};

const LANG_ORDER: readonly Language[] = ["en", "ar", "zh", "hi"];
const APP_TITLE_KEYS: Record<string, string> = {
  terminal: "desktop_terminal",
  notes: "desktop_notes",
  agents: "desktop_agents",
  gspace: "desktop_gspace",
  subdomains: "desktop_subdomains",
  skills: "desktop_skills",
  mcp: "desktop_mcp",
  earn: "desktop_earn",
  learn: "desktop_learn",
  settings: "desktop_settings",
  code: "desktop_code",
  files: "desktop_files",
  automation: "desktop_automation",
  autopilot: "desktop_autopilot",
  assistant: "desktop_assistant",
  axiom_reset: "desktop_axiom_reset",
};
const DATE_LOCALES: Record<Language, string> = {
  en: "en-US",
  ar: "ar-SA",
  zh: "zh-CN",
  hi: "hi-IN",
};

export function DesktopTaskbar() {
  const { t, language, setLanguage } = useLanguage();
  const auraWindows = useOptionalAuraWindows();
  const [now, setNow] = useState("");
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
  }, []);

  useEffect(() => {
    const locale = DATE_LOCALES[language] ?? "en-US";
    const tick = () =>
      setNow(
        new Date().toLocaleDateString(locale, {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
      );
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, [language]);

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
          setCpu(`${ms}ms`);
        }
      } catch {
        clearTimeout(timer);
        if (alive) setCpu("OFFLINE");
      }
    };

    void measureEdge();
    const intervalId = setInterval(() => {
      void measureEdge();
    }, 15000);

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
  const meshLaunchers = SUBDOMAINS_CATALOG.filter((entry) => LAUNCHER_SUBDOMAIN_IDS.has(entry.id));

  return (
    <div
      ref={launcherRef}
      className="fixed bottom-2 sm:bottom-4 left-1/2 z-50 -translate-x-1/2 w-[calc(100vw-1rem)] sm:w-auto max-w-[calc(100vw-1rem)] pb-[env(safe-area-inset-bottom)]"
    >
      {/* App Launcher popup */}
      {launcherOpen && (
        <div
          className="absolute bottom-16 sm:bottom-20 left-1/2 -translate-x-1/2 z-50 w-[calc(100vw-1rem)] sm:w-[min(92vw,580px)] max-h-[65dvh] overflow-y-auto space-y-3 p-3 sm:p-3.5 rounded-2xl bg-[#0d0d16]/95 backdrop-blur-2xl border border-cyan-400/30 shadow-[0_0_50px_rgba(0,240,255,0.25)] animate-in fade-in zoom-in-95 duration-150"
          role="menu"
          aria-label="PAI Ecosystem Launchers"
        >
          <div className="font-mono text-[10px] uppercase tracking-wider text-cyan-300/80 px-1">
            {sectionLabels.core}
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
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
                  className="group relative flex flex-col items-center gap-1.5 p-2 rounded-xl transition-all hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-400/10 group-hover:bg-cyan-400/20 group-hover:scale-105 transition-all text-cyan-400">
                    {app ? (
                      <SubdomainIcon id={app} scope="taskbar" className="h-5 w-5" />
                    ) : (
                      <FallbackIcon className="h-4 w-4" />
                    )}
                  </span>
                  <span className="text-[10px] font-mono text-white/85 text-center leading-tight">
                    {displayLabel}
                  </span>
                </a>
              );
            })}
          </div>

          <div className="border-t border-white/10 pt-2.5">
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-white/60">
                <Database className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                {sectionLabels.mesh}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-56 overflow-y-auto">
              {meshLaunchers.map((entry) => {
                const localized = entry.locales[lang];
                return (
                  <a
                    key={entry.id}
                    href={resolveSubdomainHref(entry.id)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setLauncherOpen(false)}
                    className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2 transition-colors hover:border-cyan-400/40 hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/5">
                      <SubdomainIcon id={entry.id} scope="taskbar" className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate font-mono text-[10px] font-semibold text-white">
                        {localized.name}
                      </div>
                      <div className="truncate font-mono text-[9px] text-cyan-300/70">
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

      {/* Taskbar Bar — responsive mobile dock without horizontal overflow */}
      <div
        data-testid="desktop-taskbar-bar"
        className="flex w-full sm:w-auto items-center justify-between sm:justify-start gap-1.5 sm:gap-3 rounded-2xl sm:rounded-3xl border border-cyan-400/30 sm:border-2 bg-[#0f0f1a]/95 px-2 sm:px-4 py-1.5 sm:py-2 shadow-[0_0_40px_rgba(0,255,255,0.3)] backdrop-blur-2xl"
        role="navigation"
        aria-label={t("aura_os")}
      >
        <div
          tabIndex={0}
          onClick={() => setLauncherOpen(!launcherOpen)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setLauncherOpen((open) => !open);
            } else if (e.key === "Escape") {
              setLauncherOpen(false);
            }
          }}
          className="relative flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 cursor-pointer items-center justify-center rounded-xl sm:rounded-2xl bg-gradient-to-br from-cyan-400/20 to-cyan-400/10 transition-transform active:scale-95 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          aria-label="Aura App Launcher"
          aria-expanded={launcherOpen}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5 sm:h-6 sm:w-6 fill-cyan-400/20 text-cyan-400" aria-hidden="true">
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          </svg>
          <svg viewBox="0 0 24 24" className="absolute h-3.5 w-3.5 sm:h-4 sm:w-4 text-cyan-400" aria-hidden="true">
            <path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2" />
          </svg>
        </div>

        <div className="hidden sm:block h-10 w-px bg-white/30 shrink-0" aria-hidden="true" />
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

          if (openIds.length === 0) {
            return (
              <span className="flex-1 sm:flex-initial truncate px-1.5 sm:px-4 text-[11px] sm:text-xs text-slate-400">
                {t("desktop_no_apps")}
              </span>
            );
          }

          return (
            <div
              className="flex flex-1 min-w-0 sm:flex-initial items-center gap-1.5 overflow-x-auto px-0.5 sm:px-1"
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
                const handleActivate = () => {
                  if (auraWindows && isDesktopAppId(appId)) {
                    auraWindows.toggleWindowFromTaskbar(appId);
                  } else {
                    emit(BUS_EVENTS.openApp, appId);
                  }
                };

                return (
                  <div
                    key={appId}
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
                    className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-2 sm:px-2.5 py-1.5 font-mono text-[10px] sm:text-[11px] whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                      isActive
                        ? "border border-cyan-400/45 bg-cyan-400/20 text-cyan-200 shadow-[0_0_16px_rgba(34,211,238,0.2)]"
                        : isMinimized
                          ? "border border-amber-400/25 bg-white/[0.04] text-white/60 hover:bg-white/10"
                          : "border border-white/10 bg-white/5 text-white/75 hover:bg-white/10"
                    }`}
                  >
                    <SubdomainIcon id={appId} scope="taskbar" className="h-3.5 w-3.5 shrink-0" />
                    <span className="max-w-[84px] sm:max-w-none truncate">{label}</span>
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        isActive
                          ? "bg-cyan-300 shadow-[0_0_8px_#67e8f9]"
                          : isMinimized
                            ? "bg-amber-400/80"
                            : "bg-white/40"
                      }`}
                    />
                  </div>
                );
              })}
            </div>
          );
        })()}
        <div className="hidden sm:block h-10 w-px bg-white/30 shrink-0" aria-hidden="true" />

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div
            tabIndex={0}
            aria-label="Cycle display language"
            data-testid="taskbar-lang-cycle"
            onClick={() => {
              const idx = LANG_ORDER.indexOf(language);
              const next = LANG_ORDER[(idx + 1) % LANG_ORDER.length];
              setLanguage(next);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                const idx = LANG_ORDER.indexOf(language);
                const next = LANG_ORDER[(idx + 1) % LANG_ORDER.length];
                setLanguage(next);
              }
            }}
            className="flex h-9 sm:h-10 cursor-pointer items-center gap-1 sm:gap-1.5 rounded-xl bg-white/5 px-2 sm:px-2.5 text-[11px] sm:text-xs font-mono uppercase text-white/75 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Globe className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
            <span>{(language || "en").toUpperCase()}</span>
          </div>
          <div className="hidden xs:flex sm:flex h-9 sm:h-10 items-center gap-1.5 sm:gap-2 rounded-xl bg-emerald-400/10 border border-emerald-400/20 px-2 sm:px-3 transition-colors hover:bg-emerald-400/20">
            <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${cpu === "OFFLINE" ? "bg-rose-400" : "bg-emerald-400 animate-pulse"}`} aria-hidden="true" />
            <span className="text-[11px] sm:text-xs font-mono font-medium text-emerald-300 whitespace-nowrap">
              {cpu === "OFFLINE" ? "EDGE OFFLINE" : `EDGE ${cpu ?? "…"} · LIVE`}
            </span>
          </div>
        </div>

        <div className="hidden sm:block h-10 w-px bg-white/30 shrink-0" aria-hidden="true" />

        <button
          type="button"
          aria-label="System time"
          className="flex shrink-0 flex-col items-center justify-center rounded-xl bg-gradient-to-br from-violet-400/10 to-violet-400/5 px-2.5 sm:px-4 py-1 transition-colors hover:from-violet-400/20 hover:to-violet-400/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <span className="text-xs sm:text-sm font-bold text-violet-400 whitespace-nowrap">{now.split(",")[1]?.trim() ?? ""}</span>
          <span className="text-[9px] sm:text-[10px] text-slate-500 whitespace-nowrap">{now.split(",")[0]}</span>
        </button>
      </div>
    </div>
  );
}
