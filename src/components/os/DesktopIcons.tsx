"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { SubdomainIcon } from "./SubdomainIcons";

type DesktopFilterCategory = "all" | "ai-apps" | "protocol" | "workspace" | "identity";

const FILTER_LABELS: Record<Language, Record<DesktopFilterCategory, string>> = {
  en: {
    all: "All (12)",
    "ai-apps": "AI & Apps",
    protocol: "Protocol",
    workspace: "Workspace",
    identity: "Identity",
  },
  ar: {
    all: "الكل (12)",
    "ai-apps": "الوكلاء والتطبيقات",
    protocol: "البروتوكول",
    workspace: "مساحة العمل",
    identity: "الهوية والأمان",
  },
  zh: {
    all: "全部 (12)",
    "ai-apps": "智能体与应用",
    protocol: "协议矩阵",
    workspace: "工作空间",
    identity: "身份与安全",
  },
  hi: {
    all: "सभी (12)",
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
const SUBDOMAIN_SHORTCUT_IDS = ["skills", "mcp"] as const;

const APP_FILTER_CATEGORY: Record<DesktopAppId, Exclude<DesktopFilterCategory, "all">> = {
  gspace: "workspace",
  notes: "workspace",
  skills: "ai-apps",
  mcp: "protocol",
  subdomains: "protocol",
  settings: "identity",
  code: "workspace",
  files: "workspace",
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

const SUBDOMAIN_BY_ID = Object.fromEntries(SUBDOMAINS_CATALOG.map((item) => [item.id, item]));
const PRECONNECTED_ORIGINS = new Set<string>();

function preconnectOrigin(href: string): void {
  if (typeof document === "undefined" || !href.startsWith("https://")) return;
  try {
    const { origin } = new URL(href);
    if (PRECONNECTED_ORIGINS.has(origin) || PRECONNECTED_ORIGINS.size >= 12) return;
    PRECONNECTED_ORIGINS.add(origin);
    const link = document.createElement("link");
    link.rel = "preconnect";
    link.href = origin;
    link.crossOrigin = "";
    document.head.appendChild(link);
  } catch {
    // Ignore malformed href
  }
}

const ALL_DESKTOP_ITEMS: readonly DesktopItemMeta[] = [
  { id: "gspace", href: "https://gspace.axiomid.app", hostHint: "gspace.axiomid.app", isExternal: true, featured: true },
  { id: "notes", href: "https://memory.axiomid.app", hostHint: "memory.axiomid.app" },
  ...SUBDOMAIN_SHORTCUT_IDS.map((id) => {
    const entry = SUBDOMAIN_BY_ID[id];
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
  { id: "assistant", href: EVE_ASSISTANT_URL, hostHint: "pai.axiomid.app", isExternal: true, featured: true },
  { id: "camera", href: AI_CAMERA_URL, hostHint: "camera.axiomid.app", isExternal: true, featured: true },
  { id: "trading", href: AI_TRADING_URL, hostHint: "trade.axiomid.app · Bybit V5", featured: true },
  { id: "agency", href: AI_AGENCY_URL, hostHint: "agency.axiomid.app", isExternal: true, featured: true },
];

const FILTER_COUNTS: Record<DesktopFilterCategory, number> = {
  all: ALL_DESKTOP_ITEMS.length,
  "ai-apps": ALL_DESKTOP_ITEMS.filter((item) => APP_FILTER_CATEGORY[item.id] === "ai-apps").length,
  protocol: ALL_DESKTOP_ITEMS.filter((item) => APP_FILTER_CATEGORY[item.id] === "protocol").length,
  workspace: ALL_DESKTOP_ITEMS.filter((item) => APP_FILTER_CATEGORY[item.id] === "workspace").length,
  identity: ALL_DESKTOP_ITEMS.filter((item) => APP_FILTER_CATEGORY[item.id] === "identity").length,
};

interface DesktopIconTileProps {
  id: DesktopAppId;
  href: string;
  hostHint: string;
  isExternal?: boolean;
  featured?: boolean;
  label: string;
  friendlyTagline: string;
  mcpTool: string;
  primaryEcosystem: string;
  providerShortBadge: string;
  providerAccentBorder: string;
  providerAccentBg: string;
  providerAccentText: string;
  isOpen: boolean;
  isActive: boolean;
  isLaunching: boolean;
  showTooltip: boolean;
  onLaunch: (id: DesktopAppId, e: React.MouseEvent<HTMLAnchorElement>) => void;
}

const DesktopIconTile = memo(function DesktopIconTile({
  id,
  href,
  hostHint,
  isExternal,
  featured,
  label,
  friendlyTagline,
  mcpTool,
  primaryEcosystem,
  providerShortBadge,
  providerAccentBorder,
  providerAccentBg,
  providerAccentText,
  isOpen,
  isActive,
  isLaunching,
  showTooltip,
  onLaunch,
}: DesktopIconTileProps) {
  return (
    <div
      role="listitem"
      data-testid={`desktop-icon-${id}`}
      data-mcp-tool={mcpTool}
      data-ecosystem={primaryEcosystem}
      className={`group relative flex w-full md:w-[104px] flex-col items-center gap-1 rounded-[20px] p-1.5 transition-[background-color,border-color] duration-200 hover:z-20 focus-within:z-20 ${
        isActive
          ? "bg-white/[0.11] ring-1 ring-inset ring-cyan-300/35 shadow-[0_8px_24px_rgba(0,0,0,0.28)]"
          : "hover:bg-white/[0.07]"
      }`}
    >
      <a
        href={href}
        target={isExternal ? "_blank" : undefined}
        rel={isExternal ? "noopener noreferrer" : undefined}
        onPointerEnter={isExternal ? () => preconnectOrigin(href) : undefined}
        onFocus={isExternal ? () => preconnectOrigin(href) : undefined}
        onClick={(e) => onLaunch(id, e)}
        className="flex flex-col items-center gap-1.5 rounded-2xl transition-transform duration-200 ease-out active:scale-95 md:group-hover:scale-[1.06] md:group-hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        aria-label={label}
      >
        <div
          className={`relative flex h-14 w-14 sm:h-[62px] sm:w-[62px] items-center justify-center rounded-[16px] sm:rounded-[18px] transition-transform duration-200 ${
            isLaunching ? "aura-macos-icon-bounce" : ""
          } ${
            isActive
              ? "shadow-[0_14px_30px_rgba(34,211,238,0.34)] ring-2 ring-cyan-300/55 ring-offset-2 ring-offset-[#0a101f]/60"
              : featured
                ? "shadow-[0_12px_26px_rgba(0,0,0,0.48)]"
                : "shadow-[0_10px_22px_rgba(0,0,0,0.42)]"
          }`}
        >
          <SubdomainIcon id={id} scope="desktop" className="h-full w-full" />
        </div>
        <span className="line-clamp-2 max-w-[92px] text-center font-sans text-[11px] font-medium leading-[1.2] tracking-[0.005em] text-white/95 [text-shadow:0_1px_4px_rgba(0,0,0,0.92)]">
          {label}
        </span>
      </a>

      {/* macOS Running App Dot */}
      {isOpen && (
        <span
          aria-hidden="true"
          data-testid={`desktop-running-dot-${id}`}
          className={`h-1.5 rounded-full transition-[width,background-color] ${
            isActive
              ? "w-3.5 bg-cyan-300 shadow-[0_0_8px_#67e8f9]"
              : "w-1.5 bg-white/75"
          }`}
        />
      )}

      {/* Friendly macOS Hover / Focus Preview Card (desktop only, suppressed when a window is open) */}
      {showTooltip && (
        <div
          aria-hidden="true"
          data-testid={`desktop-tooltip-${id}`}
          className="hidden md:block pointer-events-none absolute left-1/2 top-full z-30 mt-2 w-56 -translate-x-1/2 rounded-2xl border border-white/15 bg-[#101422]/[0.96] p-3 opacity-0 ring-1 ring-inset ring-white/[0.08] [contain:layout_style] transition-[opacity,transform] duration-150 group-hover:translate-y-0 group-hover:opacity-100 group-hover:shadow-[0_20px_48px_rgba(0,0,0,0.75)] group-focus-within:opacity-100 group-focus-within:shadow-[0_20px_48px_rgba(0,0,0,0.75)]"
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
                className={`rounded-full border px-1.5 py-0.5 font-semibold ${providerAccentBorder} ${providerAccentBg} ${providerAccentText}`}
              >
                {providerShortBadge}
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
});

type Props = {
  labels: Record<string, string>;
};

export const DesktopIcons = memo(function DesktopIcons({ labels }: Props) {
  const { t, language } = useLanguage();
  const auraWindows = useOptionalAuraWindows();
  const openWindow = auraWindows?.openWindow;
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

  const handleLaunch = useCallback(
    (id: DesktopAppId, e: React.MouseEvent<HTMLAnchorElement>) => {
      if (WINDOW_APPS.has(id) && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        setLaunchingId(id);
        if (launchTimerRef.current) clearTimeout(launchTimerRef.current);
        launchTimerRef.current = setTimeout(() => {
          setLaunchingId((curr) => (curr === id ? null : curr));
        }, 420);
        if (openWindow) {
          openWindow(id);
        } else {
          emit(BUS_EVENTS.openApp, id);
        }
      }
    },
    [openWindow],
  );

  const translatedNotes = t("desktop_notes");
  const useLiveTranslations = Boolean(translatedNotes && translatedNotes !== "desktop_notes");

  const items = useMemo(
    () =>
      filterCategory === "all"
        ? ALL_DESKTOP_ITEMS
        : ALL_DESKTOP_ITEMS.filter((item) => APP_FILTER_CATEGORY[item.id] === filterCategory),
    [filterCategory],
  );

  return (
    <div className="flex flex-col gap-2.5">
      {/* Compact macOS-style Glass Filter Strip — horizontally scrollable on mobile */}
      <div
        role="group"
        aria-label="Filter desktop apps"
        data-testid="desktop-filter-strip"
        className="flex w-full md:w-fit max-w-full flex-nowrap md:flex-wrap items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden rounded-full border border-white/15 bg-[#0e1322]/85 p-1 ring-1 ring-inset ring-white/[0.08] backdrop-blur-md shadow-[0_14px_36px_rgba(0,0,0,0.48)]"
      >
        {(["all", "ai-apps", "protocol", "workspace", "identity"] as const).map((cat) => {
          const active = filterCategory === cat;
          const count = FILTER_COUNTS[cat];
          return (
            <button
              key={cat}
              type="button"
              data-testid={`desktop-filter-${cat}`}
              aria-pressed={active}
              onClick={() => setFilterCategory(cat)}
              className={`inline-flex min-h-[34px] md:min-h-0 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 md:py-1 font-sans text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                active
                  ? "bg-white/[0.18] text-white ring-1 ring-inset ring-white/25 shadow-[0_2px_10px_rgba(0,0,0,0.28)]"
                  : "text-white/68 hover:bg-white/[0.09] hover:text-white"
              }`}
            >
              <span>{FILTER_LABELS[lang][cat]}</span>
              {cat !== "all" && (
                <span
                  className={`rounded-full px-1.5 py-px font-mono text-[9px] tabular-nums ${
                    active ? "bg-white/20 text-white" : "bg-white/[0.08] text-white/55"
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* macOS Sequoia Squircle Icon Grid — 3/4-col Springboard on mobile (<768px), desktop column wrap on md+ */}
      <div
        data-testid="desktop-icon-grid"
        className="grid w-full grid-cols-3 min-[380px]:grid-cols-4 gap-x-2 gap-y-3.5 sm:gap-x-3 sm:gap-y-4 md:flex md:w-auto md:max-h-[calc(100dvh-185px)] md:flex-col md:flex-wrap md:items-start md:gap-2.5 [contain:layout_style]"
        role="list"
        aria-label="Aura OS desktop"
      >
        {items.map(({ id, href, hostHint, isExternal, featured }) => {
          const translatedLabel = t(`desktop_${id}`);
          const catalogLabel =
            SUBDOMAIN_BY_ID[id]?.locales[lang]?.name ??
            EXTRA_LABELS[id]?.[lang] ??
            MCP_APPS_CATALOG[id]?.locales[lang]?.name;
          const label =
            useLiveTranslations && translatedLabel !== `desktop_${id}`
              ? translatedLabel
              : useLiveTranslations && catalogLabel
                ? catalogLabel
                : (labels[id] ??
                  SUBDOMAIN_BY_ID[id]?.locales.en.name ??
                  EXTRA_LABELS[id]?.en ??
                  id);
          const appSpec = MCP_APPS_CATALOG[id];
          const provider = ECOSYSTEM_PROVIDERS[appSpec.primaryEcosystem];
          const openWindowState = auraWindows?.windows.find((w) => w.id === id);
          const isOpen = Boolean(openWindowState);
          const isActive = Boolean(
            openWindowState && !openWindowState.minimized && auraWindows?.activeWindowId === id,
          );
          const friendlyTagline =
            SUBDOMAIN_BY_ID[id]?.locales[lang]?.tagline ?? appSpec.locales[lang].subtitle;

          return (
            <DesktopIconTile
              key={id}
              id={id}
              href={href}
              hostHint={hostHint}
              isExternal={isExternal}
              featured={featured}
              label={label}
              friendlyTagline={friendlyTagline}
              mcpTool={appSpec.mcpTool}
              primaryEcosystem={appSpec.primaryEcosystem}
              providerShortBadge={provider.shortBadge}
              providerAccentBorder={provider.accentBorder}
              providerAccentBg={provider.accentBg}
              providerAccentText={provider.accentText}
              isOpen={isOpen}
              isActive={isActive}
              isLaunching={launchingId === id}
              showTooltip={!hasOpenWindow}
              onLaunch={handleLaunch}
            />
          );
        })}
      </div>
    </div>
  );
});
