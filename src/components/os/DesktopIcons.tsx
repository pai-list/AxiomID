"use client";

import { useEffect, useRef, useState } from "react";
import { useLanguage, type Language } from "@/app/context/language-context";
import { BUS_EVENTS, emit } from "./agent-bus";
import { useOptionalAuraWindows } from "./AuraWindowProvider";
import {
  AI_AGENCY_URL,
  AI_CAMERA_URL,
  AI_TRADING_URL,
  DESKTOP_APP_IDS,
  ECOSYSTEM_PROVIDERS,
  EVE_ASSISTANT_URL,
  MCP_APPS_CATALOG,
  type DesktopAppId,
} from "./mcp-apps-catalog";
import { SUBDOMAINS_CATALOG } from "./subdomains-catalog";
import { APP_GRADIENTS, SubdomainIcon } from "./SubdomainIcons";

type DesktopFilterCategory = "all" | "ai-apps" | "protocol" | "workspace" | "identity";

const FILTER_LABELS: Record<Language, Record<DesktopFilterCategory, string>> = {
  en: {
    all: "All (17)",
    "ai-apps": "AI & Apps",
    protocol: "Protocol",
    workspace: "Workspace",
    identity: "Identity",
  },
  ar: {
    all: "الكل (17)",
    "ai-apps": "الوكلاء والتطبيقات",
    protocol: "البروتوكول",
    workspace: "مساحة العمل",
    identity: "الهوية والأمان",
  },
  zh: {
    all: "全部 (17)",
    "ai-apps": "智能体与应用",
    protocol: "协议矩阵",
    workspace: "工作空间",
    identity: "身份与安全",
  },
  hi: {
    all: "सभी (17)",
    "ai-apps": "AI और ऐप्स",
    protocol: "प्रोटोकॉल",
    workspace: "वर्कस्पेस",
    identity: "पहचान और सुरक्षा",
  },
};

const EXTRA_LABELS: Record<string, Record<Language, string>> = {
  subdomains: {
    en: "Subdomains",
    ar: "كل النطاقات",
    zh: "全部子域",
    hi: "सबडोमेन हब",
  },
};

const WINDOW_APPS = new Set<string>(DESKTOP_APP_IDS);
const SUBDOMAIN_SHORTCUT_IDS = ["skills", "mcp", "earn", "learn"] as const;

const APP_FILTER_CATEGORY: Record<DesktopAppId, Exclude<DesktopFilterCategory, "all">> = {
  agents: "identity",
  gspace: "workspace",
  notes: "workspace",
  skills: "ai-apps",
  mcp: "protocol",
  earn: "ai-apps",
  learn: "ai-apps",
  subdomains: "protocol",
  settings: "identity",
  code: "workspace",
  files: "workspace",
  automation: "protocol",
  autopilot: "protocol",
  assistant: "ai-apps",
  camera: "ai-apps",
  trading: "ai-apps",
  agency: "ai-apps",
};

interface DesktopItemMeta {
  id: DesktopAppId;
  href: string;
  hostHint: string;
  isExternal?: boolean;
  featured?: boolean;
}

type Props = {
  labels: Record<string, string>;
};

export function DesktopIcons({ labels }: Props) {
  const { t, language } = useLanguage();
  const auraWindows = useOptionalAuraWindows();
  const hasOpenWindow = Boolean(auraWindows?.windows.some((w) => !w.minimized));
  const lang: Language = language === "ar" || language === "zh" || language === "hi" ? language : "en";
  const [filterCategory, setFilterCategory] = useState<DesktopFilterCategory>("all");
  const [launchingId, setLaunchingId] = useState<DesktopAppId | null>(null);
  const launchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (launchTimerRef.current) clearTimeout(launchTimerRef.current);
    };
  }, []);

  const translatedAgents = t("desktop_agents");
  const useLiveTranslations = Boolean(translatedAgents && translatedAgents !== "desktop_agents");
  const subdomainById = Object.fromEntries(SUBDOMAINS_CATALOG.map((item) => [item.id, item]));

  const allItems: DesktopItemMeta[] = [
    { id: "agents", href: "/dashboard", hostHint: "axiomid.app/dashboard" },
    { id: "gspace", href: "https://gspace.axiomid.app", hostHint: "gspace.axiomid.app", isExternal: true, featured: true },
    { id: "notes", href: "https://memory.axiomid.app", hostHint: "memory.axiomid.app" },
    ...SUBDOMAIN_SHORTCUT_IDS.map((id) => {
      const entry = subdomainById[id];
      return {
        id,
        href: entry?.href ?? `https://${id}.axiomid.app`,
        hostHint: entry?.host ?? `${id}.axiomid.app`,
        isExternal: true,
        featured: id === "skills" || id === "mcp",
      };
    }),
    { id: "subdomains", href: "https://index.axiomid.app", hostHint: "26 *.axiomid.app", featured: true },
    { id: "settings", href: "/dashboard/settings", hostHint: "dashboard/settings" },
    { id: "code", href: "https://harness.axiomid.app", hostHint: "harness.axiomid.app" },
    { id: "files", href: "/llms.txt", hostHint: "axiomid.app/llms.txt" },
    { id: "automation", href: "https://ppp.axiomid.app", hostHint: "ppp.axiomid.app" },
    { id: "autopilot", href: "https://agdp.axiomid.app", hostHint: "agdp.axiomid.app" },
    { id: "assistant", href: EVE_ASSISTANT_URL, hostHint: "eve.axiomid.app", isExternal: true, featured: true },
    { id: "camera", href: AI_CAMERA_URL, hostHint: "camera.axiomid.app", isExternal: true, featured: true },
    { id: "trading", href: AI_TRADING_URL, hostHint: "trade.axiomid.app", isExternal: true, featured: true },
    { id: "agency", href: AI_AGENCY_URL, hostHint: "agency.axiomid.app", isExternal: true, featured: true },
  ];

  const items =
    filterCategory === "all"
      ? allItems
      : allItems.filter((item) => APP_FILTER_CATEGORY[item.id] === filterCategory);

  return (
    <div className="flex flex-col gap-2.5">
      {/* Compact macOS-style Glass Filter Strip — horizontally scrollable on mobile */}
      <div
        role="group"
        aria-label="Filter desktop apps"
        data-testid="desktop-filter-strip"
        className="flex w-full md:w-fit max-w-full flex-nowrap md:flex-wrap items-center gap-1 overflow-x-auto rounded-full border border-white/15 bg-[#101422]/80 p-1 ring-1 ring-inset ring-white/[0.06] backdrop-blur-2xl shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
      >
        {(["all", "ai-apps", "protocol", "workspace", "identity"] as const).map((cat) => {
          const active = filterCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              data-testid={`desktop-filter-${cat}`}
              aria-pressed={active}
              onClick={() => setFilterCategory(cat)}
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 md:py-1 font-sans text-[11px] font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                active
                  ? "bg-white/[0.16] text-white ring-1 ring-inset ring-white/20 shadow-sm"
                  : "text-white/65 hover:bg-white/[0.08] hover:text-white"
              }`}
            >
              {FILTER_LABELS[lang][cat]}
            </button>
          );
        })}
      </div>

      {/* Frosted Squircle Icon Grid — 4-col Springboard on mobile (<768px), desktop column wrap on md+ */}
      <div
        data-testid="desktop-icon-grid"
        className="grid w-full grid-cols-4 gap-x-2 gap-y-3 sm:gap-x-3 sm:gap-y-4 md:flex md:w-auto md:max-h-[calc(100vh-185px)] md:flex-col md:flex-wrap md:items-start md:gap-3"
        role="list"
        aria-label="Aura OS desktop"
      >
        {items.map(({ id, href, hostHint, isExternal, featured }) => {
          const translatedLabel = t(`desktop_${id}`);
          const catalogLabel =
            subdomainById[id]?.locales[lang]?.name ??
            EXTRA_LABELS[id]?.[lang] ??
            MCP_APPS_CATALOG[id]?.locales[lang]?.name;
          const label =
            useLiveTranslations && translatedLabel !== `desktop_${id}`
              ? translatedLabel
              : useLiveTranslations && catalogLabel
                ? catalogLabel
                : (labels[id] ??
                  subdomainById[id]?.locales.en.name ??
                  EXTRA_LABELS[id]?.en ??
                  id);
          const [gradStart, gradEnd] = APP_GRADIENTS[id] ?? ["#06b6d4", "#3b82f6"];
          const appSpec = MCP_APPS_CATALOG[id];
          const provider = ECOSYSTEM_PROVIDERS[appSpec.primaryEcosystem];
          const openWindow = auraWindows?.windows.find((w) => w.id === id);
          const isOpen = Boolean(openWindow);
          const isActive = Boolean(
            openWindow && !openWindow.minimized && auraWindows?.activeWindowId === id,
          );
          const friendlyTagline =
            subdomainById[id]?.locales[lang]?.tagline ?? appSpec.locales[lang].subtitle;

          return (
            <div
              key={id}
              role="listitem"
              data-testid={`desktop-icon-${id}`}
              data-mcp-tool={appSpec.mcpTool}
              data-ecosystem={appSpec.primaryEcosystem}
              className={`group relative flex w-full md:w-28 flex-col items-center gap-1 rounded-2xl p-1 md:p-1.5 transition-all duration-200 hover:z-20 focus-within:z-20 ${
                isActive
                  ? "bg-white/[0.08] ring-1 ring-inset ring-white/15"
                  : "hover:bg-white/[0.06]"
              }`}
            >
              <a
                href={href}
                target={isExternal ? "_blank" : undefined}
                rel={isExternal ? "noopener noreferrer" : undefined}
                onClick={(e) => {
                  if (WINDOW_APPS.has(id) && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                    e.preventDefault();
                    setLaunchingId(id);
                    if (launchTimerRef.current) clearTimeout(launchTimerRef.current);
                    launchTimerRef.current = setTimeout(() => {
                      setLaunchingId((curr) => (curr === id ? null : curr));
                    }, 420);
                    if (auraWindows) {
                      auraWindows.openWindow(id);
                    } else {
                      emit(BUS_EVENTS.openApp, id);
                    }
                  }
                }}
                className="flex flex-col items-center gap-1.5 sm:gap-2 rounded-xl text-cyan-400 transition-transform duration-200 active:scale-95 md:group-hover:scale-105 md:group-hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                aria-label={label}
              >
                <div
                  className={`relative flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-[18px] sm:rounded-[20px] border backdrop-blur-xl transition-all group-hover:border-white/35 ${
                    launchingId === id ? "aura-macos-icon-bounce" : ""
                  } ${
                    isActive
                      ? "border-cyan-300/60 ring-1 ring-inset ring-cyan-200/35 shadow-[0_12px_32px_rgba(34,211,238,0.28)]"
                      : featured
                        ? "border-white/25 ring-1 ring-inset ring-white/20 shadow-[0_12px_30px_rgba(0,0,0,0.45)]"
                        : "border-white/15 ring-1 ring-inset ring-white/10 shadow-[0_10px_28px_rgba(0,0,0,0.45)]"
                  }`}
                  style={{
                    background: `linear-gradient(135deg, ${gradStart}30 0%, ${gradEnd}18 100%)`,
                  }}
                >
                  <SubdomainIcon id={id} scope="desktop" className="h-8 w-8 sm:h-9 sm:w-9" />
                  <span
                    aria-hidden="true"
                    className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]"
                  />
                </div>
                <span className="line-clamp-2 text-center font-sans text-[11px] font-medium leading-tight text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                  {label}
                </span>
              </a>

              {/* macOS Running App Dot */}
              {isOpen && (
                <span
                  aria-hidden="true"
                  data-testid={`desktop-running-dot-${id}`}
                  className={`h-1.5 rounded-full transition-all ${
                    isActive
                      ? "w-3.5 bg-cyan-300 shadow-[0_0_8px_#67e8f9]"
                      : "w-1.5 bg-white/75"
                  }`}
                />
              )}

              {/* Friendly macOS Hover / Focus Preview Card (desktop only, suppressed when a window is open) */}
              {!hasOpenWindow && (
                <div
                  aria-hidden="true"
                  data-testid={`desktop-tooltip-${id}`}
                  className="hidden md:block pointer-events-none absolute left-1/2 top-full z-30 mt-2 w-56 -translate-x-1/2 rounded-2xl border border-white/15 bg-[#101422]/95 p-3 opacity-0 shadow-[0_20px_48px_rgba(0,0,0,0.75)] ring-1 ring-inset ring-white/[0.08] backdrop-blur-2xl transition-all duration-150 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:opacity-100"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-sans text-xs font-semibold text-white truncate">
                      {label}
                    </span>
                    {(id === "skills" || id === "mcp") && (
                      <span
                        className={`shrink-0 rounded-full border px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase ${
                          id === "skills"
                            ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                            : "border-purple-400/35 bg-purple-500/15 text-purple-200"
                        }`}
                      >
                        {id === "skills" ? "SKILL.md" : "Pi MCP"}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 line-clamp-2 font-sans text-[10px] leading-snug text-white/65">
                    {friendlyTagline}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-1.5 border-t border-white/[0.08] pt-2 font-mono text-[9px]">
                    <span className="truncate text-white/50">{hostHint}</span>
                    <div className="flex shrink-0 items-center gap-1">
                      <span
                        className={`rounded-full border px-1.5 py-0.5 font-semibold ${provider.accentBorder} ${provider.accentBg} ${provider.accentText}`}
                      >
                        {provider.shortBadge}
                      </span>
                      <span className="rounded-full border border-cyan-400/25 bg-cyan-500/15 px-1.5 py-0.5 font-bold uppercase text-cyan-200">
                        MCP
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
