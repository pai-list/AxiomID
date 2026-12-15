import type { Language } from "@/app/context/language-context";
import {
  AI_AGENCY_URL,
  AI_CAMERA_URL,
  AI_TRADING_URL,
  MCP_APPS_CATALOG,
  type DesktopAppId,
} from "./mcp-apps-catalog";

export type AuraAppKind = "native" | "iframe";

export type CoreAuraAppId =
  | "agents"
  | "notes"
  | "subdomains"
  | "camera"
  | "gspace"
  | "skills"
  | "mcp"
  | "earn"
  | "learn"
  | "settings"
  | "trading"
  | "agency";

export interface AuraAppDefinition {
  id: CoreAuraAppId;
  kind: AuraAppKind;
  /** Canonical href used on `<a href>` (Cmd/Ctrl+Click opens in new tab). */
  href: string;
  /** URL loaded inside the in-OS iframe when `kind === "iframe"`. */
  embedUrl?: string;
  isExternal: boolean;
  defaultWidth?: number;
  defaultHeight?: number;
  titleKey: string;
  fallbackTitle: Record<Language, string>;
}

/**
 * Append `?embed=aura` (or `&embed=aura`) cleanly to a relative or absolute URL.
 */
export function buildAuraEmbedUrl(rawUrl: string): string {
  if (!rawUrl) return rawUrl;
  if (rawUrl.includes("embed=aura")) return rawUrl;
  const [withoutHash, hash] = rawUrl.split("#");
  const separator = withoutHash.includes("?") ? "&" : "?";
  return `${withoutHash}${separator}embed=aura${hash ? `#${hash}` : ""}`;
}

/**
 * Unified registry for the 12 core Aura OS desktop apps:
 * - 4 native modals: AI Agents, AI Notes, Subdomains, AI Camera
 * - 8 iframe-embedded apps: PAI Gspace, PAI Skills, MCP Gateway, PAI Earn, PAI Learn, Settings, AI Trading, AI Agency
 */
export const AURA_APPS: Record<CoreAuraAppId, AuraAppDefinition> = {
  agents: {
    id: "agents",
    kind: "native",
    href: "/dashboard",
    isExternal: false,
    titleKey: "desktop_agents",
    fallbackTitle: {
      en: "AI Agents",
      ar: "وكلاء الذكاء الاصطناعي",
      zh: "AI 智能体",
      hi: "AI एजेंट्स",
    },
  },
  notes: {
    id: "notes",
    kind: "native",
    href: "https://memory.axiomid.app",
    isExternal: false,
    titleKey: "desktop_notes",
    fallbackTitle: {
      en: "AI Notes",
      ar: "ملاحظات الذكاء الاصطناعي",
      zh: "AI 笔记",
      hi: "AI नोट्स",
    },
  },
  camera: {
    id: "camera",
    kind: "native",
    href: AI_CAMERA_URL,
    isExternal: true,
    titleKey: "desktop_camera",
    fallbackTitle: {
      en: "AI Camera",
      ar: "الكاميرا الذكية",
      zh: "AI 相机",
      hi: "AI कैमरा",
    },
  },
  subdomains: {
    id: "subdomains",
    kind: "native",
    href: "https://index.axiomid.app",
    isExternal: false,
    titleKey: "desktop_subdomains",
    fallbackTitle: {
      en: "Subdomains",
      ar: "كل النطاقات",
      zh: "全部子域",
      hi: "सबडोमेन हब",
    },
  },
  gspace: {
    id: "gspace",
    kind: "iframe",
    href: "https://gspace.axiomid.app",
    embedUrl: buildAuraEmbedUrl("https://gspace.axiomid.app"),
    isExternal: true,
    titleKey: "desktop_gspace",
    fallbackTitle: {
      en: "PAI Gspace",
      ar: "مساحة باي",
      zh: "PAI 工作区",
      hi: "PAI Gspace",
    },
  },
  skills: {
    id: "skills",
    kind: "iframe",
    href: "https://skills.axiomid.app",
    embedUrl: buildAuraEmbedUrl("https://skills.axiomid.app"),
    isExternal: true,
    titleKey: "desktop_skills",
    fallbackTitle: {
      en: "PAI Skills",
      ar: "مهارات باي",
      zh: "PAI 技能",
      hi: "PAI स्किल्स",
    },
  },
  mcp: {
    id: "mcp",
    kind: "iframe",
    href: "https://mcp.axiomid.app",
    embedUrl: buildAuraEmbedUrl("https://mcp.axiomid.app"),
    isExternal: true,
    titleKey: "desktop_mcp",
    fallbackTitle: {
      en: "MCP Gateway",
      ar: "بوابة MCP",
      zh: "MCP 网关",
      hi: "MCP गेटवे",
    },
  },
  earn: {
    id: "earn",
    kind: "iframe",
    href: "https://earn.axiomid.app",
    embedUrl: buildAuraEmbedUrl("https://earn.axiomid.app"),
    isExternal: true,
    titleKey: "desktop_earn",
    fallbackTitle: {
      en: "PAI Earn",
      ar: "اربح مع باي",
      zh: "PAI 收益",
      hi: "PAI अर्न",
    },
  },
  learn: {
    id: "learn",
    kind: "iframe",
    href: "https://learn.axiomid.app",
    embedUrl: buildAuraEmbedUrl("https://learn.axiomid.app"),
    isExternal: true,
    titleKey: "desktop_learn",
    fallbackTitle: {
      en: "PAI Learn",
      ar: "تعلّم باي",
      zh: "PAI 学院",
      hi: "PAI लर्न",
    },
  },
  settings: {
    id: "settings",
    kind: "iframe",
    href: "/dashboard/settings",
    embedUrl: buildAuraEmbedUrl("/dashboard/settings"),
    isExternal: false,
    titleKey: "desktop_settings",
    fallbackTitle: {
      en: "Settings",
      ar: "الإعدادات",
      zh: "设置",
      hi: "सेटिंग्स",
    },
  },
  trading: {
    id: "trading",
    kind: "iframe",
    href: AI_TRADING_URL,
    embedUrl: buildAuraEmbedUrl(AI_TRADING_URL),
    isExternal: true,
    titleKey: "desktop_trading",
    fallbackTitle: {
      en: "AI Trading",
      ar: "التداول الذكي",
      zh: "AI 交易",
      hi: "AI ट्रेडिंग",
    },
  },
  agency: {
    id: "agency",
    kind: "iframe",
    href: AI_AGENCY_URL,
    embedUrl: buildAuraEmbedUrl(AI_AGENCY_URL),
    isExternal: true,
    titleKey: "desktop_agency",
    fallbackTitle: {
      en: "AI Agency",
      ar: "الوكالة الذكية",
      zh: "AI 代理机构",
      hi: "AI एजेंसी",
    },
  },
};

export const CORE_AURA_APP_IDS: readonly CoreAuraAppId[] = Object.keys(
  AURA_APPS,
) as CoreAuraAppId[];

export function isCoreAuraAppId(id: string): id is CoreAuraAppId {
  return id in AURA_APPS;
}

/**
 * Resolve any DesktopAppId (10 core Aura apps + extended MCP apps) into a
 * normalized window descriptor.
 */
export function resolveAuraAppMeta(id: DesktopAppId): {
  id: DesktopAppId;
  kind: AuraAppKind;
  href: string;
  embedUrl: string | null;
  embeddable: boolean;
  isExternal: boolean;
} {
  if (isCoreAuraAppId(id)) {
    const core = AURA_APPS[id];
    return {
      id,
      kind: core.kind,
      href: core.href,
      embedUrl: core.embedUrl ?? null,
      embeddable: core.kind === "iframe",
      isExternal: core.isExternal,
    };
  }
  const spec = MCP_APPS_CATALOG[id];
  const canEmbed = spec.embeddable !== false && spec.href.startsWith("http");
  return {
    id,
    kind: canEmbed ? "iframe" : "native",
    href: spec.href,
    embedUrl: canEmbed ? buildAuraEmbedUrl(spec.href) : null,
    embeddable: canEmbed,
    isExternal: spec.href.startsWith("http"),
  };
}
