"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Check,
  Copy,
  Database,
  ExternalLink,
  Globe,
  LayoutGrid,
  NotebookPen,
  Play,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  Terminal,
  Trash2,
} from "lucide-react";
import { useLanguage, type Language } from "@/app/context/language-context";
import { WALLPAPERS, WALLPAPER_STORAGE_KEY } from "@/lib/wallpapers";
import { BUS_EVENTS, on } from "./agent-bus";
import {
  ECOSYSTEM_PROVIDERS,
  EVE_ASSISTANT_URL,
  MCP_APPS_CATALOG,
  NANO_BANANA_TEMPLATE_URL,
  isDesktopAppId,
  type DesktopAppId,
} from "./mcp-apps-catalog";
import {
  SUBDOMAINS_CATALOG,
  SUBDOMAIN_CATEGORY_LABELS,
  resolveSubdomainHref,
  type SubdomainCategory,
  type SubdomainEntry,
} from "./subdomains-catalog";
import { APP_GRADIENTS, SubdomainIcon } from "./SubdomainIcons";
import { AURA_APPS, buildAuraEmbedUrl, isCoreAuraAppId } from "./aura-apps";
import { AiCameraStudioPanel } from "./AiCameraStudioPanel";
import { AuraAppWindow } from "./AuraAppWindow";
import { ConnectUserAIModal } from "./ConnectUserAIModal";
import { SkillsMcpStudioPanel } from "./SkillsMcpStudioPanel";
import {
  AuraWindowProvider,
  useOptionalAuraWindows,
  type AuraWindowState,
} from "./AuraWindowProvider";
import {
  AURA_USER_AI_CHANGE_EVENT,
  USER_AI_PROVIDERS,
  getUserAIConfig,
  sendUserAIChat,
  type UserAIConfig,
} from "@/lib/ai/user-ai-store";

export type { DesktopAppId };

type WindowTab = "live" | "mcp" | "health";

interface TerminalLine {
  id: string;
  kind: "cmd" | "out" | "ok" | "err";
  text: string;
}

interface AiNote {
  id: string;
  layer: "L1" | "L2" | "L3" | "L4" | "L5" | "L6" | "L7";
  title: string;
  content: string;
  updatedAt: string;
}

interface AgentFleetItem {
  id: string;
  name: string;
  layer: string;
  endpoint: string;
  role: string;
}

interface ProbeEntry {
  endpoint: string;
  ok: boolean;
  status: number;
  latencyMs: number;
}

interface WindowCopy {
  close: string;
  openFullPage: string;
  openLiveSubdomain: string;
  windowChrome: {
    minimize: string;
    maximize: string;
    restore: string;
    copyUrl: string;
    copied: string;
    reloadFrame: string;
    tabLive: string;
    tabMcp: string;
    tabHealth: string;
    embeddablePolicy: string;
    secureTabPolicy: string;
    runHealthProbe: string;
    probingHealth: string;
    healthTitle: string;
    launchSecureBtn: string;
  };
  terminal: {
    title: string;
    subtitle: string;
    promptPlaceholder: string;
    run: string;
    welcome: string;
    evalsLabel: string;
    suites: Array<{ title: string; desc: string }>;
  };
  notes: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    newTitlePlaceholder: string;
    newBodyPlaceholder: string;
    addNote: string;
    empty: string;
    matchLabel: string;
    graphTitle: string;
  };
  agents: {
    title: string;
    subtitle: string;
    openDashboard: string;
    openSettings: string;
    probeBtn: string;
    probing: string;
    launchTerminal: string;
    launchNotes: string;
    fleet: AgentFleetItem[];
    statusReady: string;
    statusStandby: string;
  };
  subdomains: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    loopTitle: string;
    openInOs: string;
    openLiveView: string;
    openExternal: string;
    liveLabel: string;
    empty: string;
    pinnedOnly: string;
    probeAll: string;
    probingAll: string;
    backToDirectory: string;
    pinAction: string;
    unpinAction: string;
  };
  gspace: {
    title: string;
    subtitle: string;
    syncBtn: string;
    syncing: string;
    openPortal: string;
    attentionLabel: string;
    consciousnessLabel: string;
    peersLabel: string;
    channelsTitle: string;
    channels: Array<{ layer: string; name: string; detail: string }>;
  };
  eve: {
    badge: string;
    reload: string;
    openFullApp: string;
    iframeTitle: string;
    mcpPlaceholder: string;
    mcpSubmit: string;
  };
  axiomReset: {
    statusReady: string;
    subtitle: string;
    launchBtn: string;
    descriptionPrefix: string;
    descriptionSuffix: string;
  };
}

const SPLASH_COPY: Record<
  Language,
  { opening: string; readyHint: string; openNewTab: string }
> = {
  en: {
    opening: "Opening",
    readyHint: "Preparing your workspace…",
    openNewTab: "Open in New Tab",
  },
  ar: {
    opening: "جارٍ فتح",
    readyHint: "نُجهّز لك مساحة العمل…",
    openNewTab: "فتح في تبويب جديد",
  },
  zh: {
    opening: "正在打开",
    readyHint: "正在为您准备应用空间…",
    openNewTab: "在新标签页打开",
  },
  hi: {
    opening: "खोल रहे हैं",
    readyHint: "आपका कार्यक्षेत्र तैयार हो रहा है…",
    openNewTab: "नए टैब में खोलें",
  },
};

const COPY: Record<Language, WindowCopy> = {
  en: {
    close: "Close window",
    openFullPage: "Open Full View",
    openLiveSubdomain: "Live Portal ↗",
    windowChrome: {
      minimize: "Minimize window",
      maximize: "Maximize window",
      restore: "Restore window size",
      copyUrl: "Copy URL",
      copied: "Copied",
      reloadFrame: "Reload frame",
      tabLive: "Live View",
      tabMcp: "MCP Studio",
      tabHealth: "Edge Health",
      embeddablePolicy: "Iframe Embeddable (CSP verified)",
      secureTabPolicy: "Dedicated Secure Tab (SAMEORIGIN / Access Policy)",
      runHealthProbe: "Probe Edge Endpoints",
      probingHealth: "Probing...",
      healthTitle: "Live Edge Diagnostics & Protocol Telemetry",
      launchSecureBtn: "Open in Secure Tab ↗",
    },
    terminal: {
      title: "AI Terminal — Harness Forge",
      subtitle: "harness.axiomid.app · Local Forge Shell & Verification Gates",
      promptPlaceholder: "Type a command (help, status, truth-check, evals, sandbox, memory, agents, gspace, clear)...",
      run: "Run",
      welcome: "AuraOS Harness Forge Terminal ready. Run `help` or click a quick command below.",
      evalsLabel: "Harness Forge Suites",
      suites: [
        { title: "Eval Suites", desc: "truth-check, doc-intel, centerboard & skills.json schema checks" },
        { title: "Sandbox Runtimes", desc: "Vercel Sandbox, Cloudflare workerd & QuickJS-WASI" },
        { title: "Verification Gates", desc: "SOUL Protocol Muraqabah & Sidq pre-deploy verification" },
        { title: "Centerboard Loop", desc: "Autonomous heartbeat monitor (< 24h liveness)" },
      ],
    },
    notes: {
      title: "AI Notes — 7-Layer Memory Engine",
      subtitle: "memory.axiomid.app · Local Bitemporal Notes & WikiGraph Recall",
      searchPlaceholder: "Search / recall memories across L1–L7...",
      newTitlePlaceholder: "Note title (e.g. Harness Eval Notes)",
      newBodyPlaceholder: "Write knowledge, context, or agent instructions...",
      addNote: "Save Note",
      empty: "No matching notes found. Add a note above to persist it locally.",
      matchLabel: "Match",
      graphTitle: "7-Layer Memory Architecture",
    },
    agents: {
      title: "AI Agents — Sovereign Fleet Hub",
      subtitle: "AuraOS Control Plane · Local Fleet Overview & Diagnostics",
      openDashboard: "Open Full Control Center",
      openSettings: "Settings",
      probeBtn: "Probe Live Endpoints",
      probing: "Probing...",
      launchTerminal: "Launch AI Terminal",
      launchNotes: "Open AI Notes",
      statusReady: "LIVE",
      statusStandby: "STANDBY",
      fleet: [
        { id: "pioneer", name: "Pioneer Identity Agent", layer: "L1 Identity", endpoint: "/agent.json", role: "W3C DID & Pi KYC verification" },
        { id: "eve", name: "Eve 7-Layer Memory Agent", layer: "L5 Memory", endpoint: "/llms.txt", role: "Bitemporal notes & Matryoshka recall" },
        { id: "harness", name: "Harness Forge Verifier", layer: "L3 Harness", endpoint: "/mcp.json", role: "Eval suites, truth-check & sandbox gates" },
        { id: "telemetry", name: "Global Workspace Sentinel", layer: "L7 Mesh", endpoint: "/api/telemetry", role: "Live health & AuraOS defense bus" },
      ],
    },
    subdomains: {
      title: "PAI Universe — Live Subdomains Directory",
      subtitle: "25 Live *.axiomid.app Services, Vercel Apps & Protocol Surfaces",
      searchPlaceholder: "Filter subdomains, protocols, Vercel apps, or descriptions...",
      loopTitle: "Autonomous Loop",
      openInOs: "Open Window",
      openLiveView: "Open Live",
      openExternal: "Open ↗",
      liveLabel: "LIVE",
      empty: "No subdomains matched your filter.",
      pinnedOnly: "Pinned",
      probeAll: "Probe All",
      probingAll: "Probing...",
      backToDirectory: "All 25 Subdomains",
      pinAction: "Pin subdomain",
      unpinAction: "Unpin subdomain",
    },
    gspace: {
      title: "PAI Gspace — Global Workspace Consciousness",
      subtitle: "gspace.axiomid.app · Global Workspace Theory & 7-Layer Mesh Telemetry",
      syncBtn: "Sync Telemetry",
      syncing: "Syncing...",
      openPortal: "Open gspace.axiomid.app ↗",
      attentionLabel: "Workspace Attention",
      consciousnessLabel: "Consciousness State",
      peersLabel: "Active Mesh Portals",
      channelsTitle: "7-Layer Global Workspace Broadcast Channels",
      channels: [
        { layer: "L1 Identity", name: "DID & Pi KYC Oracle", detail: "openid.axiomid.app · piverify.axiomid.app" },
        { layer: "L2 Security", name: "Scoped AIP Token Vault", detail: "aip.axiomid.app · auth.axiomid.app" },
        { layer: "L3 Runtime", name: "Harness Forge & Pi Worker", detail: "harness.axiomid.app · node.axiomid.app" },
        { layer: "L4 MCP", name: "Al-Mizan Tool Gateway", detail: "mcp.axiomid.app · ppp.axiomid.app" },
        { layer: "L5 Memory", name: "WikiGraph Bitemporal Store", detail: "memory.axiomid.app · 7-layer recall" },
        { layer: "L6 Discovery", name: "Skills, Learn & Earn Loop", detail: "learn → earn → skills · llms.txt" },
        { layer: "L7 Workspace", name: "PAI Gspace Mesh Bus", detail: "gspace.axiomid.app · 25 live nodes" },
      ],
    },
    eve: {
      badge: "Eve PAI Agent",
      reload: "Reload",
      openFullApp: "Open Full App",
      iframeTitle: "Eve PAI Agent — AuraOS AI Assistant",
      mcpPlaceholder: "Run local MCP context_get probe (JSON-RPC 2.0)...",
      mcpSubmit: "Ask MCP",
    },
    axiomReset: {
      statusReady: "READY",
      subtitle: "0% Commission · 100% Control · reset.axiomid.app",
      launchBtn: "Launch Axiom Reset",
      descriptionPrefix:
        "Deploy specialized AI agents for your business with 0% commission and 100% sovereign control. Opens directly in a dedicated secure browser tab (enforces",
      descriptionSuffix: ").",
    },
  },
  ar: {
    close: "إغلاق النافذة",
    openFullPage: "فتح الصفحة الكاملة",
    openLiveSubdomain: "البوابة الحية ↗",
    windowChrome: {
      minimize: "تصغير النافذة",
      maximize: "تكبير النافذة",
      restore: "استعادة حجم النافذة",
      copyUrl: "نسخ الرابط",
      copied: "تم النسخ",
      reloadFrame: "إعادة تحميل",
      tabLive: "العرض الحي",
      tabMcp: "استوديو MCP",
      tabHealth: "صحة الحافة",
      embeddablePolicy: "قابل للتضمين مباشرة (CSP موثق)",
      secureTabPolicy: "يُفتح في تبويب آمن مستقل (سياسة أمان المصدر)",
      runHealthProbe: "فحص نقاط النهاية الحية",
      probingHealth: "جارٍ الفحص...",
      healthTitle: "تشخيص الحافة والقياس الحي للبروتوكول",
      launchSecureBtn: "فتح في تبويب آمن ↗",
    },
    terminal: {
      title: "الطرفية الذكية — Harness Forge",
      subtitle: "harness.axiomid.app · طرفية التحقق والاختبارات المحلية",
      promptPlaceholder: "اكتب أمراً (help, status, truth-check, evals, sandbox, memory, agents, clear)...",
      run: "تنفيذ",
      welcome: "الطرفية الذكية AuraOS Harness Forge جاهزة. اكتب help أو اختر أمراً سريعاً بالأسفل.",
      evalsLabel: "حزم Harness Forge",
      suites: [
        { title: "حزم التقييم", desc: "فحص truth-check و doc-intel ومخطط skills.json" },
        { title: "بيئات العزل", desc: "Vercel Sandbox و Cloudflare workerd و QuickJS-WASI" },
        { title: "بوابات التحقق", desc: "التحقق الإلزامي لميثاق SOUL: مراقبة وصدق قبل النشر" },
        { title: "حلقة Centerboard", desc: "مراقبة نبض التحديث المستمر خلال 24 ساعة" },
      ],
    },
    notes: {
      title: "ملاحظات الذكاء الاصطناعي — محرك الذاكرة ذو الـ 7 طبقات",
      subtitle: "memory.axiomid.app · مفكرة الذاكرة المحلية واسترجاع المعرفة",
      searchPlaceholder: "ابحث في الملاحظات والذاكرة عبر الطبقات L1–L7...",
      newTitlePlaceholder: "عنوان الملاحظة (مثال: ملاحظات الأمان)",
      newBodyPlaceholder: "اكتب المعرفة أو تعليمات الوكلاء لحفظها محلياً...",
      addNote: "حفظ الملاحظة",
      empty: "لا توجد ملاحظات مطابقة. أضف ملاحظة جديدة لحفظها محلياً.",
      matchLabel: "تطابق",
      graphTitle: "بنية الذاكرة ذات 7 طبقات",
    },
    agents: {
      title: "وكلاء الذكاء الاصطناعي — مركز التحكم السيادي",
      subtitle: "لوحة تحكم AuraOS · فحص الوكلاء ونقاط النهاية الحية",
      openDashboard: "فتح لوحة التحكم الكاملة",
      openSettings: "الإعدادات",
      probeBtn: "فحص نقاط النهاية الحية",
      probing: "جارٍ الفحص...",
      launchTerminal: "فتح الطرفية الذكية",
      launchNotes: "فتح ملاحظات AI",
      statusReady: "نشط",
      statusStandby: "جاهز",
      fleet: [
        { id: "pioneer", name: "وكيل الهوية السيادية", layer: "L1 الهوية", endpoint: "/agent.json", role: "التحقق عبر DID وهوية Pi KYC" },
        { id: "eve", name: "وكيل الذاكرة (إيف)", layer: "L5 الذاكرة", endpoint: "/llms.txt", role: "مفكرة الطبقات السبع والاسترجاع الدلالي" },
        { id: "harness", name: "مدقق Harness Forge", layer: "L3 الاختبار", endpoint: "/mcp.json", role: "بوابات التحقق وبيئات العزل الآمنة" },
        { id: "telemetry", name: "حارس مساحة العمل", layer: "L7 المراقبة", endpoint: "/api/telemetry", role: "القياس الحي وتنبيهات الدفاع السيبراني" },
      ],
    },
    subdomains: {
      title: "منظومة باي — دليل النطاقات الفرعية الحية",
      subtitle: "25 خدمة وعامل حافة وتطبيق Vercel عبر نطاقات *.axiomid.app",
      searchPlaceholder: "ابحث في النطاقات الفرعية أو تطبيقات Vercel أو البروتوكولات...",
      loopTitle: "الدورة الذاتية",
      openInOs: "فتح كنافذة",
      openLiveView: "عرض حي",
      openExternal: "فتح ↗",
      liveLabel: "مباشر",
      empty: "لا توجد نطاقات مطابقة لبحثك.",
      pinnedOnly: "المفضلة",
      probeAll: "فحص الكل",
      probingAll: "جارٍ الفحص...",
      backToDirectory: "كل الـ 25 نطاقاً",
      pinAction: "تثبيت النطاق",
      unpinAction: "إلغاء تثبيت النطاق",
    },
    gspace: {
      title: "مساحة باي — Gspace · الوعي الجمعي للشبكة",
      subtitle: "gspace.axiomid.app · مراقبة مساحة العمل العالمية والقياس الحي",
      syncBtn: "مزامنة القياس الحي",
      syncing: "جارٍ المزامنة...",
      openPortal: "فتح gspace.axiomid.app ↗",
      attentionLabel: "انتباه مساحة العمل",
      consciousnessLabel: "حالة الوعي",
      peersLabel: "البوابات الحية",
      channelsTitle: "قنوات بث مساحة العمل العالمية عبر الطبقات السبع",
      channels: [
        { layer: "L1 الهوية", name: "عراف DID و Pi KYC", detail: "openid.axiomid.app · piverify.axiomid.app" },
        { layer: "L2 الأمان", name: "خزنة رموز AIP المقيدة", detail: "aip.axiomid.app · auth.axiomid.app" },
        { layer: "L3 التنفيذ", name: "Harness Forge والعامل باي", detail: "harness.axiomid.app · node.axiomid.app" },
        { layer: "L4 MCP", name: "بوابة أدوات الميزان", detail: "mcp.axiomid.app · ppp.axiomid.app" },
        { layer: "L5 الذاكرة", name: "محرك WikiGraph الدلالي", detail: "memory.axiomid.app · 7 طبقات" },
        { layer: "L6 الاكتشاف", name: "حلقة التعلّم والكسب", detail: "learn → earn → skills · llms.txt" },
        { layer: "L7 مساحة العمل", name: "ناقل شبكة PAI Gspace", detail: "gspace.axiomid.app · 25 عقدة حية" },
      ],
    },
    eve: {
      badge: "المساعد إيف (Eve PAI)",
      reload: "إعادة التحميل",
      openFullApp: "فتح التطبيق بالكامل",
      iframeTitle: "المساعد الذكي إيف (Eve) — AuraOS",
      mcpPlaceholder: "فحص سياق MCP المحلي context_get (JSON-RPC 2.0)...",
      mcpSubmit: "فحص MCP",
    },
    axiomReset: {
      statusReady: "جاهز",
      subtitle: "0% عمولة · تحكم كامل 100% · reset.axiomid.app",
      launchBtn: "تشغيل أكسيوم ريسيت",
      descriptionPrefix:
        "انشر وكلاء ذكاء اصطناعي متخصصين لأعمالك بعمولة 0% وتحكم سيادي 100%. يُفتح مباشرة في تبويب متصفح آمن ومستقل (يلتزم بسياسة",
      descriptionSuffix: ").",
    },
  },
  zh: {
    close: "关闭窗口",
    openFullPage: "打开完整页面",
    openLiveSubdomain: "实时门户 ↗",
    windowChrome: {
      minimize: "最小化窗口",
      maximize: "最大化窗口",
      restore: "还原窗口大小",
      copyUrl: "复制链接",
      copied: "已复制",
      reloadFrame: "刷新视图",
      tabLive: "实时视图",
      tabMcp: "MCP 工作室",
      tabHealth: "边缘健康",
      embeddablePolicy: "支持内嵌 Iframe (CSP 已授权)",
      secureTabPolicy: "独立安全标签页打开 (SAMEORIGIN / 访问策略)",
      runHealthProbe: "探测边缘端点",
      probingHealth: "探测中...",
      healthTitle: "实时边缘诊断与协议遥测",
      launchSecureBtn: "安全标签页打开 ↗",
    },
    terminal: {
      title: "AI 终端 — Harness Forge",
      subtitle: "harness.axiomid.app · 本地验证网关与沙盒终端",
      promptPlaceholder: "输入命令 (help, status, truth-check, evals, sandbox, memory, agents, clear)...",
      run: "运行",
      welcome: "AuraOS Harness Forge 终端已就绪。输入 help 或点击下方快捷命令。",
      evalsLabel: "Harness Forge 套件",
      suites: [
        { title: "评估套件", desc: "truth-check、doc-intel 与 skills.json 模式校验" },
        { title: "沙盒运行时", desc: "Vercel Sandbox、Cloudflare workerd 与 QuickJS-WASI" },
        { title: "验证网关", desc: "部署前 SOUL 协议 Muraqabah 与 Sidq 合规校验" },
        { title: "Centerboard 循环", desc: "24 小时心跳活跃度自动监控" },
      ],
    },
    notes: {
      title: "AI 笔记 — 7 层向量与图谱记忆引擎",
      subtitle: "memory.axiomid.app · 本地双时态笔记与语义检索",
      searchPlaceholder: "搜索 L1–L7 记忆笔记...",
      newTitlePlaceholder: "笔记标题",
      newBodyPlaceholder: "记录知识、上下文或智能体指令...",
      addNote: "保存笔记",
      empty: "暂无匹配笔记，请添加一条本地记忆。",
      matchLabel: "匹配度",
      graphTitle: "7 层记忆架构图谱",
    },
    agents: {
      title: "AI 智能体 — 主权智能体控制中心",
      subtitle: "AuraOS 控制平面 · 实时集群探测与快捷入口",
      openDashboard: "打开完整控制台",
      openSettings: "设置",
      probeBtn: "探测实时端点",
      probing: "探测中...",
      launchTerminal: "打开 AI 终端",
      launchNotes: "打开 AI 笔记",
      statusReady: "在线",
      statusStandby: "待命",
      fleet: [
        { id: "pioneer", name: "Pioneer 身份智能体", layer: "L1 身份层", endpoint: "/agent.json", role: "W3C DID 与 Pi KYC 认证" },
        { id: "eve", name: "Eve 7 层记忆智能体", layer: "L5 记忆层", endpoint: "/llms.txt", role: "双时态笔记与 Matryoshka 检索" },
        { id: "harness", name: "Harness Forge 校验器", layer: "L3 校验层", endpoint: "/mcp.json", role: "评估套件与沙盒安全门禁" },
        { id: "telemetry", name: "全局工作区哨兵", layer: "L7 遥测层", endpoint: "/api/telemetry", role: "实时健康度与安全总线告警" },
      ],
    },
    subdomains: {
      title: "PAI Universe — 实时子域目录中心",
      subtitle: "25 个活跃运行中的 *.axiomid.app 协议服务与 Vercel 应用",
      searchPlaceholder: "搜索子域、Vercel 应用、协议或描述...",
      loopTitle: "生态闭环",
      openInOs: "窗口内打开",
      openLiveView: "实时预览",
      openExternal: "打开 ↗",
      liveLabel: "在线",
      empty: "未找到匹配的子域。",
      pinnedOnly: "已置顶",
      probeAll: "全部探测",
      probingAll: "探测中...",
      backToDirectory: "返回全部 25 个子域",
      pinAction: "置顶子域",
      unpinAction: "取消置顶",
    },
    gspace: {
      title: "PAI 全局空间 — Gspace 意识总线",
      subtitle: "gspace.axiomid.app · 全局工作空间理论与 7 层实时遥测",
      syncBtn: "同步实时遥测",
      syncing: "同步中...",
      openPortal: "打开 gspace.axiomid.app ↗",
      attentionLabel: "工作区注意力",
      consciousnessLabel: "全局意识状态",
      peersLabel: "活跃协议入口",
      channelsTitle: "7 层全局工作空间广播通道",
      channels: [
        { layer: "L1 身份层", name: "DID 与 Pi KYC 预言机", detail: "openid.axiomid.app · piverify.axiomid.app" },
        { layer: "L2 安全层", name: "作用域 AIP 令牌库", detail: "aip.axiomid.app · auth.axiomid.app" },
        { layer: "L3 运行层", name: "Harness 熔炉与节点", detail: "harness.axiomid.app · node.axiomid.app" },
        { layer: "L4 MCP 层", name: "Al-Mizan 协议网关", detail: "mcp.axiomid.app · ppp.axiomid.app" },
        { layer: "L5 记忆层", name: "WikiGraph 双时态存储", detail: "memory.axiomid.app · 7 层记忆" },
        { layer: "L6 发现层", name: "学习与收益闭环", detail: "learn → earn → skills · llms.txt" },
        { layer: "L7 工作区", name: "PAI Gspace 遥测总线", detail: "gspace.axiomid.app · 25 个活跃节点" },
      ],
    },
    eve: {
      badge: "Eve PAI 智能体",
      reload: "重新加载",
      openFullApp: "打开完整应用",
      iframeTitle: "Eve PAI 智能体 — AuraOS AI 助手",
      mcpPlaceholder: "执行本地 MCP context_get 探测 (JSON-RPC 2.0)...",
      mcpSubmit: "调用 MCP",
    },
    axiomReset: {
      statusReady: "就绪",
      subtitle: "0% 佣金 · 100% 自主控制 · reset.axiomid.app",
      launchBtn: "启动 Axiom Reset",
      descriptionPrefix:
        "为您的业务部署专业 AI 智能体，享受 0% 佣金与 100% 主权控制。将在独立安全浏览器标签页中打开（遵循",
      descriptionSuffix: "策略）。",
    },
  },
  hi: {
    close: "विंडो बंद करें",
    openFullPage: "पूरा पेज खोलें",
    openLiveSubdomain: "लाइव पोर्टल ↗",
    windowChrome: {
      minimize: "विंडो छोटा करें",
      maximize: "विंडो बड़ा करें",
      restore: "सामान्य आकार",
      copyUrl: "URL कॉपी करें",
      copied: "कॉपी हो गया",
      reloadFrame: "रीलोड करें",
      tabLive: "लाइव व्यू",
      tabMcp: "MCP स्टूडियो",
      tabHealth: "एज हेल्थ",
      embeddablePolicy: "Iframe एम्बेड करने योग्य (CSP सत्यापित)",
      secureTabPolicy: "सुरक्षित ब्राउज़र टैब (SAMEORIGIN / एक्सेस नीति)",
      runHealthProbe: "एज एंडपॉइंट जांचें",
      probingHealth: "जांच जारी...",
      healthTitle: "लाइव एज डायग्नोस्टिक्स और प्रोटोकॉल टेलीमेट्री",
      launchSecureBtn: "सुरक्षित टैब में खोलें ↗",
    },
    terminal: {
      title: "AI टर्मिनल — Harness Forge",
      subtitle: "harness.axiomid.app · लोकल सत्यापन शेल और सैंडबॉक्स गेट",
      promptPlaceholder: "कमांड लिखें (help, status, truth-check, evals, sandbox, memory, agents, clear)...",
      run: "चलाएं",
      welcome: "AuraOS Harness Forge टर्मिनल तैयार है। `help` लिखें या नीचे दिए बटन दबाएं।",
      evalsLabel: "Harness Forge सूट",
      suites: [
        { title: "Eval सूट", desc: "truth-check, doc-intel और skills.json स्कीमा जांच" },
        { title: "सैंडबॉक्स रनटाइम", desc: "Vercel Sandbox, Cloudflare workerd और QuickJS-WASI" },
        { title: "सत्यापन गेट", desc: "SOUL प्रोटोकॉल Muraqabah और Sidq सुरक्षा जांच" },
        { title: "Centerboard लूप", desc: "24 घंटे की हार्टबीट मॉनिटरिंग" },
      ],
    },
    notes: {
      title: "AI नोट्स — 7-लेयर मेमोरी इंजन",
      subtitle: "memory.axiomid.app · लोकल बायटेम्पोरल नोट्स और मेमोरी सर्च",
      searchPlaceholder: "L1–L7 मेमोरी नोट्स में खोजें...",
      newTitlePlaceholder: "नोट शीर्षक",
      newBodyPlaceholder: "ज्ञान, संदर्भ या एजेंट निर्देश लिखें...",
      addNote: "नोट सहेजें",
      empty: "कोई मिलता-जुलता नोट नहीं मिला। ऊपर नया नोट जोड़ें।",
      matchLabel: "मिलान",
      graphTitle: "7-लेयर मेमोरी आर्किटेक्चर",
    },
    agents: {
      title: "AI एजेंट — सॉवरेन एजेंट कंट्रोल हब",
      subtitle: "AuraOS कंट्रोल प्लेन · लाइव एंडपॉइंट जांच और डैशबोर्ड लिंक",
      openDashboard: "पूरा कंट्रोल सेंटर खोलें",
      openSettings: "सेटिंग्स",
      probeBtn: "लाइव एंडपॉइंट जांचें",
      probing: "जांच जारी...",
      launchTerminal: "AI टर्मिनल खोलें",
      launchNotes: "AI नोट्स खोलें",
      statusReady: "लाइव",
      statusStandby: "तैयार",
      fleet: [
        { id: "pioneer", name: "Pioneer आइडेंटिटी एजेंट", layer: "L1 पहचान", endpoint: "/agent.json", role: "W3C DID और Pi KYC सत्यापन" },
        { id: "eve", name: "Eve 7-लेयर मेमोरी एजेंट", layer: "L5 मेमोरी", endpoint: "/llms.txt", role: "बायटेम्पोरल नोट्स और सिमेंटिक रिकॉल" },
        { id: "harness", name: "Harness Forge वेरिफायर", layer: "L3 हार्नेस", endpoint: "/mcp.json", role: "Eval सूट और सैंडबॉक्स गेट्स" },
        { id: "telemetry", name: "ग्लोबल वर्कस्पेस सेंटिनल", layer: "L7 टेलीमेट्री", endpoint: "/api/telemetry", role: "लाइव हेल्थ और डिफेंस अलर्ट बस" },
      ],
    },
    subdomains: {
      title: "PAI यूनिवर्स — लाइव सबडोमेन निर्देशिका",
      subtitle: "25 सक्रिय *.axiomid.app सेवाएं, Vercel ऐप्स और प्रोटोकॉल पोर्टल",
      searchPlaceholder: "सबडोमेन, Vercel ऐप या प्रोटोकॉल खोजें...",
      loopTitle: "स्वायत्त लूप",
      openInOs: "विंडो में खोलें",
      openLiveView: "लाइव खोलें",
      openExternal: "खोलें ↗",
      liveLabel: "लाइव",
      empty: "कोई मिलता-जुलता सबडोमेन नहीं मिला।",
      pinnedOnly: "पिन किए गए",
      probeAll: "सभी जांचें",
      probingAll: "जांच जारी...",
      backToDirectory: "सभी 25 सबडोमेन",
      pinAction: "पिन करें",
      unpinAction: "पिन हटाएं",
    },
    gspace: {
      title: "PAI जीस्पेस — ग्लोबल वर्कस्पेस चेतना",
      subtitle: "gspace.axiomid.app · ग्लोबल वर्कस्पेस थ्योरी और 7-लेयर टेलीमेट्री",
      syncBtn: "टेलीमेट्री सिंक करें",
      syncing: "सिंक हो रहा है...",
      openPortal: "gspace.axiomid.app खोलें ↗",
      attentionLabel: "वर्कस्पेस ध्यान",
      consciousnessLabel: "चेतना स्थिति",
      peersLabel: "सक्रिय पोर्टल",
      channelsTitle: "7-लेयर ग्लोबल वर्कस्पेस प्रसारण चैनल",
      channels: [
        { layer: "L1 पहचान", name: "DID और Pi KYC ओरेकल", detail: "openid.axiomid.app · piverify.axiomid.app" },
        { layer: "L2 सुरक्षा", name: "स्कोप्ड AIP टोकन वॉल्ट", detail: "aip.axiomid.app · auth.axiomid.app" },
        { layer: "L3 रनटाइम", name: "हार्नेस फोर्ज और नोड", detail: "harness.axiomid.app · node.axiomid.app" },
        { layer: "L4 MCP", name: "Al-Mizan टूल गेटवे", detail: "mcp.axiomid.app · ppp.axiomid.app" },
        { layer: "L5 मेमोरी", name: "WikiGraph बायटेम्पोरल स्टोर", detail: "memory.axiomid.app · 7-लेयर" },
        { layer: "L6 खोज", name: "Learn, Earn और Skills लूप", detail: "learn → earn → skills · llms.txt" },
        { layer: "L7 वर्कस्पेस", name: "PAI Gspace मेश बस", detail: "gspace.axiomid.app · 25 लाइव नोड्स" },
      ],
    },
    eve: {
      badge: "Eve PAI एजेंट",
      reload: "रीलोड करें",
      openFullApp: "पूरा ऐप खोलें",
      iframeTitle: "Eve PAI एजेंट — AuraOS AI असिस्टेंट",
      mcpPlaceholder: "लोकल MCP context_get प्रोब चलाएं (JSON-RPC 2.0)...",
      mcpSubmit: "MCP चलाएं",
    },
    axiomReset: {
      statusReady: "तैयार",
      subtitle: "0% कमीशन · 100% नियंत्रण · reset.axiomid.app",
      launchBtn: "Axiom Reset खोलें",
      descriptionPrefix:
        "0% कमीशन और 100% नियंत्रण के साथ अपने व्यवसाय के लिए विशेष AI एजेंट डिप्लॉय करें। समर्पित सुरक्षित ब्राउज़र टैब में खुलता है (",
      descriptionSuffix: " नीति लागू)।",
    },
  },
};

const NOTES_STORAGE_KEY = "aura.ai_notes";
const PINNED_SUBDOMAINS_KEY = "aura.pinned.subdomains";

const DEFAULT_NOTES: AiNote[] = [
  {
    id: "note-l1",
    layer: "L1",
    title: "Sovereign Passport & DID Anchoring",
    content: "All AuraOS agent calls authenticate via scoped AIP tokens — zero raw private keys stored client-side.",
    updatedAt: "2026-11-18",
  },
  {
    id: "note-l3",
    layer: "L3",
    title: "Harness Forge Verification Pipeline",
    content: "truth-check, doc-intel, centerboard heartbeat (<24h), and 4-language EN/AR/ZH/HI parity enforced.",
    updatedAt: "2026-11-18",
  },
  {
    id: "note-l7",
    layer: "L7",
    title: "7-Layer WikiGraph & TrustChain Sync",
    content: "Local notes persist in browser storage and sync cleanly to https://memory.axiomid.app and /memory.",
    updatedAt: "2026-11-18",
  },
];

const DEFAULT_LIVE_APPS = new Set<DesktopAppId>([
  "assistant",
  "camera",
  "trading",
  "agency",
  "gspace",
  "skills",
  "mcp",
  "earn",
  "learn",
  "settings",
  "automation",
  "autopilot",
]);

function getDefaultWindowTab(appId: DesktopAppId): WindowTab {
  return DEFAULT_LIVE_APPS.has(appId) ? "live" : "mcp";
}

function loadNotes(): AiNote[] {
  if (typeof window === "undefined") return DEFAULT_NOTES;
  try {
    const raw = window.localStorage.getItem(NOTES_STORAGE_KEY);
    if (!raw) return DEFAULT_NOTES;
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as AiNote[]) : DEFAULT_NOTES;
  } catch {
    return DEFAULT_NOTES;
  }
}

function saveNotes(notes: AiNote[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // Restricted storage mode: keep in-memory state
  }
}

function loadPinnedSubdomains(): string[] {
  if (typeof window === "undefined") return ["eve", "gspace", "skills", "mcp"];
  try {
    const raw = window.localStorage.getItem(PINNED_SUBDOMAINS_KEY);
    if (!raw) return ["eve", "gspace", "skills", "mcp"];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return ["eve", "gspace", "skills", "mcp"];
  }
}

function savePinnedSubdomains(pinned: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PINNED_SUBDOMAINS_KEY, JSON.stringify(pinned));
  } catch {
    // Ignore restricted storage mode
  }
}

function isKnownDesktopAppId(value: unknown): value is DesktopAppId {
  return typeof value === "string" && isDesktopAppId(value);
}

export function DesktopWindowManager(props: {
  initialApp?: DesktopAppId | null;
  standalone?: boolean;
} = {}) {
  const existingCtx = useOptionalAuraWindows();
  if (!existingCtx && !props.standalone) {
    return (
      <AuraWindowProvider>
        <DesktopWindowManagerInner {...props} />
      </AuraWindowProvider>
    );
  }
  return <DesktopWindowManagerInner {...props} />;
}

function DesktopWindowManagerInner({
  initialApp = null,
  standalone = false,
}: {
  initialApp?: DesktopAppId | null;
  standalone?: boolean;
} = {}) {
  const { language, setLanguage } = useLanguage();
  const auraCtx = useOptionalAuraWindows();
  const lang: Language = language in COPY ? language : "en";
  const copy = COPY[lang];
  const dir = lang === "ar" ? "rtl" : "ltr";

  const [standaloneApp, setStandaloneApp] = useState<DesktopAppId | null>(initialApp);
  const [appTabs, setAppTabs] = useState<Partial<Record<DesktopAppId, WindowTab>>>({});
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [iframeReloadKeys, setIframeReloadKeys] = useState<Record<string, number>>({});

  useEffect(() => {
    if (initialApp && auraCtx && !standalone) {
      auraCtx.openWindow(initialApp);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Terminal state
  const [commandInput, setCommandInput] = useState("");
  const [terminalRunning, setTerminalRunning] = useState(false);
  const [terminalLines, setTerminalLines] = useState<TerminalLine[]>([
    { id: "init", kind: "out", text: copy.terminal.welcome },
  ]);

  // Notes state
  const [notes, setNotes] = useState<AiNote[]>(() => loadNotes());
  const [noteQuery, setNoteQuery] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [newLayer, setNewLayer] = useState<AiNote["layer"]>("L3");

  // Agents probe state
  const [probingFleet, setProbingFleet] = useState(false);
  const [fleetStatus, setFleetStatus] = useState<Record<string, { ok: boolean; status: number }>>({});

  // Subdomains directory filter & inline preview state
  const [subdomainQuery, setSubdomainQuery] = useState("");
  const [subdomainCategory, setSubdomainCategory] = useState<"all" | SubdomainCategory>("all");
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => loadPinnedSubdomains());
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [selectedSubdomain, setSelectedSubdomain] = useState<SubdomainEntry | null>(null);

  // Edge health & directory probe state (scoped per appId)
  const [probingHealth, setProbingHealth] = useState(false);
  const [healthProbesByApp, setHealthProbesByApp] = useState<Partial<Record<DesktopAppId, ProbeEntry[]>>>({});
  const [loadedIframes, setLoadedIframes] = useState<Record<string, boolean>>({});

  // Gspace GWT telemetry state
  const [syncingGspace, setSyncingGspace] = useState(false);
  const [gspaceTelemetry, setGspaceTelemetry] = useState<{
    attention: number;
    consciousness: string;
  }>({ attention: 98, consciousness: "ACTIVE" });

  // Unified MCP JSON-RPC 2.0 tool execution state
  const [mcpCalling, setMcpCalling] = useState(false);
  const [mcpCallResult, setMcpCallResult] = useState<{
    appId: DesktopAppId;
    toolName: string;
    endpoint: string;
    ok: boolean;
    status: number;
    latencyMs: number;
    envelope: string;
  } | null>(null);
  const [assistantPrompt, setAssistantPrompt] = useState("");
  const [userAiConfig, setUserAiConfig] = useState<UserAIConfig | null>(() => getUserAIConfig());
  const [connectAiOpen, setConnectAiOpen] = useState(false);
  const [eveSending, setEveSending] = useState(false);
  const [eveRateLimited, setEveRateLimited] = useState<string | null>(null);
  const [eveMessages, setEveMessages] = useState<
    Array<{ id: string; role: "user" | "assistant"; content: string; meta?: string }>
  >([]);

  useEffect(() => {
    const sync = () => setUserAiConfig(getUserAIConfig());
    window.addEventListener(AURA_USER_AI_CHANGE_EVENT, sync);
    return () => window.removeEventListener(AURA_USER_AI_CHANGE_EVENT, sync);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || standalone || !auraCtx) return;
    const params = new URLSearchParams(window.location.search);
    const openParam = params.get("open_app");
    if (openParam && isDesktopAppId(openParam)) {
      auraCtx.openWindow(openParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pinnedSet = useMemo(() => new Set(pinnedIds), [pinnedIds]);

  const filteredSubdomains = useMemo(() => {
    const q = subdomainQuery.trim().toLowerCase();
    return SUBDOMAINS_CATALOG.filter((entry) => {
      if (pinnedOnly && !pinnedSet.has(entry.id)) return false;
      if (subdomainCategory !== "all" && entry.category !== subdomainCategory) return false;
      if (!q) return true;
      const localized = entry.locales[lang];
      return (
        entry.host.toLowerCase().includes(q) ||
        entry.shortTag.toLowerCase().includes(q) ||
        localized.name.toLowerCase().includes(q) ||
        localized.tagline.toLowerCase().includes(q) ||
        entry.locales.en.name.toLowerCase().includes(q)
      );
    });
  }, [lang, pinnedOnly, pinnedSet, subdomainCategory, subdomainQuery]);

  const openApp = useCallback(
    (id: DesktopAppId) => {
      setAppTabs((prev) => (prev[id] ? prev : { ...prev, [id]: getDefaultWindowTab(id) }));
      if (id !== "subdomains") {
        setSelectedSubdomain(null);
      }
      if (standalone) {
        setStandaloneApp(id);
      } else {
        auraCtx?.openWindow(id);
      }
    },
    [auraCtx, standalone],
  );

  useEffect(() => {
    if (!standalone) return;
    return on<unknown>(BUS_EVENTS.openApp, (payload) => {
      if (!isKnownDesktopAppId(payload)) return;
      openApp(payload);
    });
  }, [openApp, standalone]);

  const closeApp = useCallback(
    (id: DesktopAppId) => {
      if (id === "subdomains") {
        setSelectedSubdomain(null);
      }
      if (standalone) {
        setStandaloneApp(null);
      } else {
        auraCtx?.closeWindow(id);
      }
    },
    [auraCtx, standalone],
  );

  const togglePinSubdomain = useCallback((id: string) => {
    setPinnedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      savePinnedSubdomains(next);
      return next;
    });
  }, []);

  const bumpFrameKey = useCallback((key: string) => {
    setIframeReloadKeys((prev) => ({ ...prev, [key]: (prev[key] ?? 0) + 1 }));
    setLoadedIframes((prev) => ({ ...prev, [key]: false }));
  }, []);

  const handleCopyUrl = useCallback(async (url: string) => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      }
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    }
  }, []);

  const runHealthProbe = useCallback(async (appId: DesktopAppId) => {
    setProbingHealth(true);
    try {
      const targets = ["/api/telemetry", "/agent.json", "/mcp.json", "/llms.txt"];
      const results = await Promise.all(
        targets.map(async (endpoint): Promise<ProbeEntry> => {
          const started = Date.now();
          try {
            const res = await fetch(endpoint, { cache: "no-store" });
            return {
              endpoint,
              ok: res.ok,
              status: res.status,
              latencyMs: Math.max(1, Date.now() - started),
            };
          } catch {
            return {
              endpoint,
              ok: false,
              status: 0,
              latencyMs: Math.max(1, Date.now() - started),
            };
          }
        }),
      );
      setHealthProbesByApp((prev) => ({ ...prev, [appId]: results }));
    } finally {
      setProbingHealth(false);
    }
  }, []);

  const appendTerminal = useCallback((entries: Array<Omit<TerminalLine, "id">>) => {
    setTerminalLines((prev) => [
      ...prev.slice(-80),
      ...entries.map((entry, idx) => ({
        ...entry,
        id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      })),
    ]);
  }, []);

  const runTerminalCommand = useCallback(
    async (rawCmd: string) => {
      const cmd = rawCmd.trim().toLowerCase();
      if (!cmd) return;
      setCommandInput("");

      if (cmd === "clear") {
        setTerminalLines([{ id: `clear-${Date.now()}`, kind: "out", text: copy.terminal.welcome }]);
        return;
      }

      appendTerminal([{ kind: "cmd", text: `$ ${rawCmd.trim()}` }]);

      if (cmd === "help") {
        appendTerminal([
          {
            kind: "out",
            text: "Available commands: help, status, truth-check, evals, sandbox, memory, agents, gspace, clear",
          },
        ]);
        return;
      }

      if (cmd === "evals") {
        setTerminalRunning(true);
        try {
          const res = await fetch("/api/evals", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({}),
          });
          const payload = (await res.json()) as {
            data?: {
              score?: number;
              passed?: number;
              total?: number;
              results?: Array<{
                id: string;
                url: string;
                status: number;
                ok: boolean;
                latencyMs: number;
                summary: string;
              }>;
            };
          };
          const evalData = payload?.data;
          if (!res.ok || !evalData?.results) {
            appendTerminal([{ kind: "err", text: `Live evals failed (HTTP ${res.status})` }]);
            return;
          }
          appendTerminal([
            {
              kind: evalData.passed === evalData.total ? "ok" : "out",
              text: `LIVE HARNESS EVALS: ${evalData.score ?? 0}% (${evalData.passed ?? 0}/${evalData.total ?? 0} passed)`,
            },
            ...evalData.results.map((r) => ({
              kind: (r.ok ? "ok" : "err") as "ok" | "err",
              text: `${r.ok ? "✓" : "✗"} ${r.id} [${r.status}] ${r.latencyMs}ms — ${r.summary}`,
            })),
          ]);
        } catch {
          appendTerminal([{ kind: "err", text: "Live evals request failed" }]);
        } finally {
          setTerminalRunning(false);
        }
        return;
      }

      if (cmd === "sandbox") {
        appendTerminal([
          { kind: "out", text: "Vercel Sandbox: npx @vercel/sandbox create --template nextjs" },
          { kind: "out", text: "Cloudflare Workerd: npx wrangler dev --test-scheduled" },
          { kind: "out", text: "QuickJS-WASI: npx quickjs-wasi eval 'console.log(\"hello\")'" },
        ]);
        return;
      }

      if (cmd === "memory") {
        openApp("notes");
        return;
      }

      if (cmd === "agents") {
        openApp("agents");
        return;
      }

      if (cmd === "gspace") {
        openApp("gspace");
        return;
      }

      if (cmd === "mcp") {
        openApp("mcp");
        return;
      }

      if (cmd === "vercel" || cmd === "cloudflare" || cmd === "pi" || cmd === "google") {
        const msgMap: Record<string, string> = {
          vercel: "▲ Vercel Cloud: Next.js 16 · AI SDK · Fluid Compute · Firecracker Sandbox [READY]",
          cloudflare: "☁ Cloudflare Edge: Workers · Durable Objects · D1 · R2 · Vectorize (26 *.axiomid.app) [READY]",
          pi: "π Pi Network: Pi KYC Oracle · Pi Wallet Escrow · x402 Fuel Caps · W3C DID [READY]",
          google: "✦ Google AI: Gemini 2.5 · ADK · A2A Protocol · PublicMCP Bridge [READY]",
        };
        appendTerminal([{ kind: "ok", text: msgMap[cmd] }]);
        return;
      }

      if (cmd === "status" || cmd === "truth-check") {
        setTerminalRunning(true);
        try {
          const targets = ["/api/telemetry", "/llms.txt", "/agent.json", "/mcp.json"];
          const checks = await Promise.all(
            targets.map(async (endpoint) => {
              try {
                const res = await fetch(endpoint, { cache: "no-store" });
                return { endpoint, ok: res.ok, status: res.status };
              } catch {
                return { endpoint, ok: false, status: 0 };
              }
            }),
          );
          appendTerminal(
            checks.map((c) => ({
              kind: c.ok ? ("ok" as const) : ("err" as const),
              text: `${c.ok ? "PASS" : "FAIL"} ${c.endpoint} -> HTTP ${c.status}`,
            })),
          );
        } finally {
          setTerminalRunning(false);
        }
        return;
      }

      appendTerminal([
        {
          kind: "err",
          text: `Unknown command "${rawCmd.trim()}". Type "help" for supported Harness commands.`,
        },
      ]);
    },
    [appendTerminal, copy.terminal.welcome, openApp],
  );

  const filteredNotes = useMemo(() => {
    const q = noteQuery.trim().toLowerCase();
    if (!q) {
      return notes.map((n) => ({ note: n, score: 100 }));
    }
    const terms = q.split(/\s+/).filter(Boolean);
    return notes
      .map((note) => {
        const hay = `${note.layer} ${note.title} ${note.content}`.toLowerCase();
        const hits = terms.filter((term) => hay.includes(term)).length;
        const score = Math.round((hits / terms.length) * 100);
        return { note, score };
      })
      .filter((entry) => entry.score > 0);
  }, [notes, noteQuery]);

  useEffect(() => {
    let alive = true;
    fetch("/api/notes", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { data?: { notes?: Array<{ id: string; title: string; content: string; tag?: string; createdAt: string }> } } | null) => {
        if (!alive || !payload?.data?.notes) return;
        const dbNotes: AiNote[] = payload.data.notes.map((n) => ({
          id: n.id,
          layer: (n.tag as AiNote["layer"]) || "L1",
          title: n.title,
          content: n.content,
          updatedAt: n.createdAt.slice(0, 10),
        }));
        if (dbNotes.length > 0) {
          setNotes(dbNotes);
          saveNotes(dbNotes);
        }
      })
      .catch(() => {
        // Offline optimistic cache already loaded
      });
    return () => {
      alive = false;
    };
  }, []);

  const handleAddNote = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const title = newTitle.trim();
      const content = newContent.trim();
      if (!title || !content) return;
      const tempId = `note-${Date.now()}`;
      const optimisticNote: AiNote = {
        id: tempId,
        layer: newLayer,
        title,
        content,
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      setNotes((prev) => {
        const updated = [optimisticNote, ...prev];
        saveNotes(updated);
        return updated;
      });
      setNewTitle("");
      setNewContent("");

      try {
        const res = await fetch("/api/notes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, content, tag: newLayer }),
        });
        if (res.ok) {
          const payload = (await res.json()) as {
            data?: { note?: { id: string; title: string; content: string; tag?: string; createdAt: string } };
          };
          const saved = payload?.data?.note;
          if (saved) {
            setNotes((prev) => {
              const updated = prev.map((item) =>
                item.id === tempId
                  ? {
                      id: saved.id,
                      layer: (saved.tag as AiNote["layer"]) || newLayer,
                      title: saved.title,
                      content: saved.content,
                      updatedAt: saved.createdAt.slice(0, 10),
                    }
                  : item,
              );
              saveNotes(updated);
              return updated;
            });
          }
        }
      } catch {
        // Keep optimistic local note when offline
      }
    },
    [newContent, newLayer, newTitle],
  );

  const handleDeleteNote = useCallback((id: string) => {
    setNotes((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      saveNotes(updated);
      return updated;
    });
    if (!id.startsWith("note-")) {
      void fetch(`/api/notes?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {
        // Ignore network error on optimistic delete
      });
    }
  }, []);

  const probeFleet = useCallback(async () => {
    setProbingFleet(true);
    try {
      const results = await Promise.all(
        copy.agents.fleet.map(async (agent) => {
          try {
            const res = await fetch(agent.endpoint, { cache: "no-store" });
            return [agent.id, { ok: res.ok, status: res.status }] as const;
          } catch {
            return [agent.id, { ok: false, status: 0 }] as const;
          }
        }),
      );
      setFleetStatus(Object.fromEntries(results));
    } finally {
      setProbingFleet(false);
    }
  }, [copy.agents.fleet]);

  const syncGspaceTelemetry = useCallback(async () => {
    setSyncingGspace(true);
    try {
      const res = await fetch("/api/telemetry", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          globalWorkspace?: { attention?: number; consciousness?: string };
        };
        setGspaceTelemetry({
          attention:
            typeof data?.globalWorkspace?.attention === "number"
              ? data.globalWorkspace.attention
              : 98,
          consciousness: data?.globalWorkspace?.consciousness || "ACTIVE",
        });
      }
    } catch {
      // Keep last known local GWT telemetry snapshot
    } finally {
      setSyncingGspace(false);
    }
  }, []);

  const invokeMcpTool = useCallback(
    async (
      appId: DesktopAppId,
      toolName: string,
      endpoint: string,
      sampleArgs: Record<string, string | number | boolean>,
    ) => {
      setMcpCalling(true);
      const started = Date.now();
      const spec = MCP_APPS_CATALOG[appId];
      try {
        let res: Response;
        let resolvedEndpoint = endpoint;
        if (toolName === "agent_fleet_orchestrate") {
          resolvedEndpoint = "/api/agent/orchestrate";
          res = await fetch(resolvedEndpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              agentName: String(sampleArgs.agent || "Axiom Fleet"),
              objective: String(sampleArgs.prompt || "Orchestrate multi-agent verification"),
              mode: "supervised",
            }),
          });
        } else if (endpoint.includes("mcp.axiomid.app")) {
          resolvedEndpoint = "https://mcp.axiomid.app/mcp";
          res = await fetch(resolvedEndpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              jsonrpc: "2.0",
              id: `mcp-${appId}-${Date.now()}`,
              method: toolName === "context_get" ? "tools/list" : "tools/call",
              params: toolName === "context_get" ? {} : { name: toolName, arguments: sampleArgs },
            }),
          });
        } else {
          res = await fetch(endpoint, { cache: "no-store" });
        }
        const latencyMs = Math.max(1, Date.now() - started);
        const text = await res.text();
        let parsedBody: unknown = text.slice(0, 420);
        try {
          parsedBody = JSON.parse(text);
        } catch {
          // Keep plain-text preview for /llms.txt and /agentic.txt
        }
        const envelope = JSON.stringify(
          {
            jsonrpc: "2.0",
            id: `mcp-${appId}-${Date.now()}`,
            method: "tools/call",
            server: spec.mcpServer,
            ecosystem: {
              primary: spec.primaryEcosystem,
              secondary: spec.secondaryEcosystem,
            },
            params: {
              name: toolName,
              arguments: sampleArgs,
            },
            result: {
              httpStatus: res.status,
              ok: res.ok,
              latencyMs,
              endpoint: resolvedEndpoint,
              data: parsedBody,
            },
          },
          null,
          2,
        );
        setMcpCallResult({
          appId,
          toolName,
          endpoint: resolvedEndpoint,
          ok: res.ok,
          status: res.status,
          latencyMs,
          envelope,
        });
      } catch {
        const latencyMs = Math.max(1, Date.now() - started);
        setMcpCallResult({
          appId,
          toolName,
          endpoint,
          ok: false,
          status: 0,
          latencyMs,
          envelope: JSON.stringify(
            {
              jsonrpc: "2.0",
              id: `mcp-${appId}-${Date.now()}`,
              server: spec.mcpServer,
              error: { code: -32000, message: `Edge probe failed for ${endpoint}` },
            },
            null,
            2,
          ),
        });
      } finally {
        setMcpCalling(false);
      }
    },
    [],
  );

  const windowsToRender: AuraWindowState[] = standalone
    ? standaloneApp
      ? [
          {
            id: standaloneApp,
            mode: "normal",
            minimized: false,
            zIndex: 20,
            reloadKey: iframeReloadKeys[standaloneApp] ?? 0,
            position: { x: 0, y: 0 },
          },
        ]
      : []
    : (auraCtx?.windows ?? []);

  if (windowsToRender.length === 0) return null;

  const renderSecureLaunchCard = (opts: {
    testId: string;
    iconId: string;
    heading: string;
    subline: string;
    href: string;
    btnTestId?: string;
    btnLabel: string;
    descPrefix: string;
    policyCode: string;
    descSuffix: string;
  }) => {
    const [gStart, gEnd] = APP_GRADIENTS[opts.iconId] ?? ["#0A84FF", "#00C4B4"];
    return (
      <div
        data-testid={opts.testId}
        className="overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-white/[0.06] via-[#0e1322]/95 to-white/[0.03] p-6 shadow-[0_18px_50px_rgba(0,0,0,0.45)] ring-1 ring-inset ring-white/[0.06] space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <span
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] border border-white/20 shadow-[0_10px_28px_rgba(0,0,0,0.45)] ring-1 ring-inset ring-white/20"
              style={{ background: `linear-gradient(135deg, ${gStart}40, ${gEnd}28)` }}
            >
              <SubdomainIcon id={opts.iconId} scope="preview" className="h-8 w-8" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-sans text-base font-semibold tracking-tight text-white">
                  {opts.heading}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/15 px-2.5 py-0.5 font-sans text-[10px] font-medium text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                  {copy.axiomReset.statusReady}
                </span>
              </div>
              <p className="mt-1 font-sans text-xs text-white/70">{opts.subline}</p>
            </div>
          </div>
          <a
            href={opts.href}
            target="_blank"
            rel="noopener noreferrer"
            data-testid={opts.btnTestId}
            className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-gradient-to-r from-[#0A84FF] to-[#00C4B4] px-5 py-2.5 font-sans text-xs font-semibold text-white shadow-[0_8px_24px_rgba(10,132,255,0.35)] transition-all hover:brightness-110 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            {opts.btnLabel}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
        <p className="font-sans text-xs leading-relaxed text-white/65">
          {opts.descPrefix}{" "}
          <code className="rounded-md bg-white/[0.07] px-1.5 py-0.5 font-mono text-[10px] text-cyan-200">
            {opts.policyCode}
          </code>
          {opts.descSuffix}
        </p>
      </div>
    );
  };

  const renderWindow = (win: AuraWindowState) => {
    const activeApp = win.id;
    const isActive = standalone ? true : auraCtx?.activeWindowId === activeApp && !win.minimized;
    const appSpec = MCP_APPS_CATALOG[activeApp];
    const primaryProvider = ECOSYSTEM_PROVIDERS[appSpec.primaryEcosystem];
    const secondaryProvider = ECOSYSTEM_PROVIDERS[appSpec.secondaryEcosystem];
    const coreApp = isCoreAuraAppId(activeApp) ? AURA_APPS[activeApp] : null;
    const isIframeCoreApp = coreApp?.kind === "iframe";

    // The 4 native modals stay native; the 8 navigating icons (gspace, skills, mcp, earn, learn, settings, trading, agency) open as iframe windows
    const isCustomCoreApp =
      activeApp === "notes" ||
      activeApp === "agents" ||
      activeApp === "subdomains" ||
      (activeApp === "code" && standalone);

    const activeTab: WindowTab = appTabs[activeApp] ?? getDefaultWindowTab(activeApp);
    const inSubdomainPreview = activeApp === "subdomains" && selectedSubdomain !== null;
    const externalAppUrl = isIframeCoreApp
      ? coreApp.href
      : appSpec.href.startsWith("http")
        ? appSpec.href
        : null;
    const embedIframeUrl = isIframeCoreApp
      ? (coreApp.embedUrl ?? buildAuraEmbedUrl(coreApp.href))
      : externalAppUrl && appSpec.embeddable !== false
        ? buildAuraEmbedUrl(externalAppUrl)
        : null;
    const activeTargetUrl = inSubdomainPreview
      ? resolveSubdomainHref(selectedSubdomain.id)
      : externalAppUrl;
    const activeEmbeddable = inSubdomainPreview
      ? selectedSubdomain.embeddable
      : isIframeCoreApp || appSpec.embeddable !== false;
    const showModeTabs = Boolean(externalAppUrl) && activeApp !== "subdomains";
    const eveVisible = activeApp === "assistant" && activeTab === "live";
    const hasIframe =
      activeTab === "live" &&
      activeApp !== "camera" &&
      activeEmbeddable &&
      (Boolean(embedIframeUrl) || activeApp === "assistant");

    const title = inSubdomainPreview
      ? selectedSubdomain.locales[lang].name
      : activeApp === "code" && standalone
        ? copy.terminal.title
        : activeApp === "notes"
          ? copy.notes.title
          : activeApp === "subdomains"
            ? copy.subdomains.title
            : activeApp === "gspace"
              ? copy.gspace.title
              : activeApp === "agents"
                ? copy.agents.title
                : appSpec.locales[lang].windowTitle;

    const subtitle = inSubdomainPreview
      ? `${selectedSubdomain.host} · ${selectedSubdomain.locales[lang].tagline}`
      : activeApp === "code" && standalone
        ? copy.terminal.subtitle
        : activeApp === "notes"
          ? copy.notes.subtitle
          : activeApp === "subdomains"
            ? copy.subdomains.subtitle
            : activeApp === "gspace"
              ? copy.gspace.subtitle
              : activeApp === "agents"
                ? copy.agents.subtitle
                : appSpec.locales[lang].subtitle;

    const titleIconId = inSubdomainPreview ? selectedSubdomain.id : activeApp;

    const headerLeftExtra = inSubdomainPreview ? (
      <button
        type="button"
        data-testid="subdomain-back-btn"
        onClick={() => setSelectedSubdomain(null)}
        className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/30 bg-cyan-500/15 px-2.5 py-1 font-mono text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        <ArrowLeft className="h-3 w-3" />
        {copy.subdomains.backToDirectory}
      </button>
    ) : null;

    const headerRightExtra = (
      <>
        {standalone && (
          activeApp === "camera" ? (
            <a
              href="https://www.axiomid.app"
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[10px] text-white/80 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <ArrowLeft className="h-3 w-3" />
              AuraOS Desktop
            </a>
          ) : (
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[10px] text-white/80 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <ArrowLeft className="h-3 w-3" />
              AuraOS Desktop
            </Link>
          )
        )}
        {activeApp === "notes" && !standalone && (
          <a
            href="/memory"
            className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-purple-400/30 bg-purple-500/10 px-2 py-1 font-mono text-[10px] text-purple-200 hover:bg-purple-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            {copy.openFullPage}
          </a>
        )}
        {activeApp === "agents" && (
          <a
            href="/dashboard"
            className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-cyan-400/30 bg-cyan-500/15 px-2 py-1 font-mono text-[10px] text-cyan-200 hover:bg-cyan-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            {copy.agents.openDashboard}
          </a>
        )}
      </>
    );

    const healthProbes = healthProbesByApp[activeApp] ?? [];
    const iframeKey = `${activeApp}-${win.reloadKey}-${iframeReloadKeys[activeApp] ?? 0}`;
    const iframeLoaded = Boolean(loadedIframes[iframeKey]);

    const windowBody = (
      <>

      {/* macOS Safari-style Compact Pill Address Bar + Segmented View Switcher */}
      {(activeTargetUrl || showModeTabs) && (
        <div
          data-testid="window-address-bar"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#101422]/75 px-3 sm:px-4 py-1.5 backdrop-blur-md"
        >
          {activeTargetUrl && (
            <div className="flex flex-1 min-w-0 sm:min-w-[210px] items-center gap-2 rounded-full border border-white/[0.1] bg-black/35 px-3 py-1 transition-colors hover:border-white/20">
              <span
                aria-hidden="true"
                className={`h-2 w-2 shrink-0 rounded-full ${
                  activeEmbeddable
                    ? "bg-emerald-400 shadow-[0_0_8px_#34d399]"
                    : "bg-sky-400 shadow-[0_0_8px_#38bdf8]"
                }`}
              />
              <span className="truncate font-sans text-[11px] text-white/75">{activeTargetUrl}</span>
              <div className="ml-auto flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  data-testid="copy-url-btn"
                  onClick={() => void handleCopyUrl(activeTargetUrl)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.06] px-2 py-0.5 font-sans text-[10px] font-medium text-white/75 transition-colors hover:bg-white/[0.14] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  {copiedUrl ? <Check className="h-2.5 w-2.5 text-emerald-300" /> : <Copy className="h-2.5 w-2.5" />}
                  <span className="hidden sm:inline">{copiedUrl ? copy.windowChrome.copied : copy.windowChrome.copyUrl}</span>
                </button>
                {activeEmbeddable && (
                  <button
                    type="button"
                    data-testid="reload-frame-btn"
                    onClick={() => bumpFrameKey(inSubdomainPreview ? selectedSubdomain.id : activeApp)}
                    aria-label={copy.windowChrome.reloadFrame}
                    title={copy.windowChrome.reloadFrame}
                    className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.06] text-white/70 transition-colors hover:bg-white/[0.14] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <RefreshCw className="h-2.5 w-2.5" />
                  </button>
                )}
                <a
                  href={activeTargetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={SPLASH_COPY[lang].openNewTab}
                  title={SPLASH_COPY[lang].openNewTab}
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.06] text-cyan-200 transition-colors hover:bg-cyan-500/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>
              </div>
            </div>
          )}

          {showModeTabs && (
            <div
              className="flex items-center gap-0.5 rounded-full border border-white/[0.08] bg-black/35 p-0.5"
              role="tablist"
              aria-label="Window view mode"
            >
              {(["live", "mcp", "health"] as const).map((tabKey) => {
                const selected = activeTab === tabKey;
                const label =
                  tabKey === "live"
                    ? copy.windowChrome.tabLive
                    : tabKey === "mcp"
                      ? copy.windowChrome.tabMcp
                      : copy.windowChrome.tabHealth;
                return (
                  <button
                    key={tabKey}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    data-testid={`window-tab-${tabKey}`}
                    onClick={() =>
                      setAppTabs((prev) => ({
                        ...prev,
                        [activeApp]: tabKey,
                      }))
                    }
                    className={`rounded-full px-3 py-1 font-sans text-[11px] font-medium transition-all focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400/50 ${
                      selected
                        ? "bg-white/[0.14] text-white shadow-sm ring-1 ring-inset ring-white/15"
                        : "bg-transparent text-white/60 ring-0 hover:bg-white/[0.07] hover:text-white"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* App Body */}
      <div
        className={
          hasIframe
            ? "flex-1 min-h-0 flex flex-col overflow-hidden p-2 sm:p-2.5 gap-2"
            : "flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-3 sm:space-y-4"
        }
      >
        {mcpCallResult && mcpCallResult.appId === activeApp && (
          <div
            data-testid="mcp-jsonrpc-output"
            className="rounded-xl border border-cyan-400/30 bg-black/80 p-3 font-mono text-[11px] space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                    mcpCallResult.ok
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-rose-500/20 text-rose-300"
                  }`}
                >
                  {mcpCallResult.ok ? `JSON-RPC 2.0 OK (${mcpCallResult.status})` : `ERR (${mcpCallResult.status})`}
                </span>
                <span className="text-cyan-300 font-semibold">{mcpCallResult.toolName}</span>
                <span className="text-white/50">
                  {mcpCallResult.endpoint} · {mcpCallResult.latencyMs}ms
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMcpCallResult(null)}
                className="rounded border border-white/10 px-2 py-0.5 text-[10px] text-white/60 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                Dismiss
              </button>
            </div>
            <pre className="max-h-40 overflow-x-auto whitespace-pre-wrap break-all text-[10px] text-slate-300">
              {mcpCallResult.envelope}
            </pre>
          </div>
        )}

        {/* Custom Core App: Standalone Harness Forge Shell (/harness) */}
        {activeApp === "code" && standalone && activeTab === "mcp" && (
          <>
            <div className="flex flex-wrap gap-1.5">
              {(["help", "status", "truth-check", "evals", "sandbox", "memory", "agents", "clear"] as const).map(
                (preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={terminalRunning}
                    onClick={() => void runTerminalCommand(preset)}
                    className="rounded-lg border border-cyan-400/25 bg-cyan-500/10 px-2.5 py-1 font-mono text-[10px] text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    {preset}
                  </button>
                ),
              )}
            </div>

            <div
              role="log"
              aria-live="polite"
              className="min-h-[180px] max-h-[260px] overflow-y-auto rounded-xl border border-white/10 bg-black/70 p-3 font-mono text-[11px] space-y-1"
            >
              {terminalLines.map((line) => (
                <div
                  key={line.id}
                  className={
                    line.kind === "cmd"
                      ? "text-cyan-300 font-semibold"
                      : line.kind === "ok"
                        ? "text-emerald-300"
                        : line.kind === "err"
                          ? "text-rose-300"
                          : "text-white/75"
                  }
                >
                  {line.id === "init" ? copy.terminal.welcome : line.text}
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runTerminalCommand(commandInput);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                placeholder={copy.terminal.promptPlaceholder}
                aria-label="Harness terminal command"
                className="flex-1 rounded-xl border border-white/15 bg-black/50 px-3 py-2 font-mono text-xs text-white placeholder:text-white/35 focus:border-cyan-400/60 focus:outline-none"
              />
              <button
                type="submit"
                disabled={terminalRunning}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-500/20 px-3.5 py-2 font-mono text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <Play className="h-3.5 w-3.5" />
                {copy.terminal.run}
              </button>
            </form>

            <div>
              <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-white/50">
                {copy.terminal.evalsLabel}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {copy.terminal.suites.map((suite) => (
                  <div key={suite.title} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                    <div className="font-mono text-xs font-semibold text-amber-300">{suite.title}</div>
                    <div className="mt-1 font-mono text-[10px] text-white/60">{suite.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Custom Core App: AI Notes */}
        {activeApp === "notes" && activeTab === "mcp" && (
          <>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-white/40" />
              <input
                type="search"
                value={noteQuery}
                onChange={(e) => setNoteQuery(e.target.value)}
                placeholder={copy.notes.searchPlaceholder}
                aria-label={copy.notes.searchPlaceholder}
                className="w-full rounded-xl border border-white/15 bg-black/50 pl-9 pr-3 py-2 font-mono text-xs text-white placeholder:text-white/40 focus:border-purple-400/60 focus:outline-none"
              />
            </div>

            <form onSubmit={handleAddNote} className="rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-2">
              <div className="flex flex-wrap gap-2">
                <select
                  value={newLayer}
                  onChange={(e) => setNewLayer(e.target.value as AiNote["layer"])}
                  aria-label="Memory layer"
                  className="rounded-lg border border-white/15 bg-black/70 px-2.5 py-1.5 font-mono text-xs text-purple-200 focus:outline-none"
                >
                  {(["L1", "L2", "L3", "L4", "L5", "L6", "L7"] as const).map((layer) => (
                    <option key={layer} value={layer}>
                      {layer}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={copy.notes.newTitlePlaceholder}
                  className="flex-1 min-w-[180px] rounded-lg border border-white/15 bg-black/50 px-3 py-1.5 font-mono text-xs text-white placeholder:text-white/40 focus:border-purple-400/60 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg border border-purple-400/40 bg-purple-500/20 px-3 py-1.5 font-mono text-xs font-semibold text-purple-200 hover:bg-purple-500/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {copy.notes.addNote}
                </button>
              </div>
              <textarea
                rows={2}
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                placeholder={copy.notes.newBodyPlaceholder}
                className="w-full rounded-lg border border-white/15 bg-black/50 px-3 py-2 font-mono text-xs text-white placeholder:text-white/40 focus:border-purple-400/60 focus:outline-none"
              />
            </form>

            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-purple-300">
                <Database className="h-3.5 w-3.5" />
                <span>{copy.notes.graphTitle}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {["L1 Episodic", "L2 Working", "L3 Semantic", "L4 Procedural", "L5 Vector", "L6 Graph", "L7 TrustChain"].map(
                  (node) => (
                    <span
                      key={node}
                      className="rounded-md border border-purple-400/20 bg-purple-500/10 px-2 py-0.5 font-mono text-[10px] text-purple-200"
                    >
                      {node}
                    </span>
                  ),
                )}
              </div>
            </div>

            {filteredNotes.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-black/40 p-4 text-center font-mono text-xs text-white/50">
                {copy.notes.empty}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2">
                {filteredNotes.map(({ note, score }) => (
                  <article
                    key={note.id}
                    className="rounded-xl border border-white/10 bg-black/45 p-3 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded border border-purple-400/30 bg-purple-500/15 px-1.5 py-0.5 font-mono text-[10px] text-purple-200">
                          {note.layer}
                        </span>
                        <h3 className="font-mono text-xs font-semibold text-white">{note.title}</h3>
                        {noteQuery.trim() && (
                          <span className="font-mono text-[10px] text-emerald-300">
                            {copy.notes.matchLabel}: {score}%
                          </span>
                        )}
                      </div>
                      <p className="font-mono text-[11px] text-white/70">{note.content}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteNote(note.id)}
                      aria-label={`Delete ${note.title}`}
                      className="rounded-lg p-1.5 text-white/40 hover:bg-rose-500/15 hover:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </article>
                ))}
              </div>
            )}
          </>
        )}

        {/* Custom Core App: AI Agents */}
        {activeApp === "agents" && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={probingFleet}
                onClick={() => void probeFleet()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-500/20 px-3 py-2 font-mono text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <Play className="h-3.5 w-3.5" />
                {probingFleet ? copy.agents.probing : copy.agents.probeBtn}
              </button>
              <button
                type="button"
                onClick={() => openApp("code")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 font-mono text-xs text-white/80 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <Terminal className="h-3.5 w-3.5" />
                {copy.agents.launchTerminal}
              </button>
              <button
                type="button"
                onClick={() => openApp("notes")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 font-mono text-xs text-white/80 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <NotebookPen className="h-3.5 w-3.5" />
                {copy.agents.launchNotes}
              </button>
              <a
                href="/dashboard/settings"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 font-mono text-xs text-white/80 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                {copy.agents.openSettings}
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {copy.agents.fleet.map((agent) => {
                const probe = fleetStatus[agent.id];
                return (
                  <div key={agent.id} className="rounded-xl border border-white/10 bg-black/45 p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded border border-cyan-400/25 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
                        {agent.layer}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 font-mono text-[10px] ${
                          probe
                            ? probe.ok
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-rose-500/20 text-rose-300"
                            : "bg-white/10 text-white/50"
                        }`}
                      >
                        {probe ? `${probe.ok ? copy.agents.statusReady : "ERR"} (${probe.status})` : copy.agents.statusStandby}
                      </span>
                    </div>
                    <h3 className="font-mono text-xs font-bold text-white">{agent.name}</h3>
                    <p className="font-mono text-[11px] text-white/65">{agent.role}</p>
                    <div className="font-mono text-[10px] text-cyan-400/80">{agent.endpoint}</div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Custom Core App: PAI Gspace */}
        {activeApp === "gspace" && activeTab === "mcp" && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={syncingGspace}
                  onClick={() => void syncGspaceTelemetry()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-500/20 px-3 py-2 font-mono text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncingGspace ? "animate-spin" : ""}`} />
                  {syncingGspace ? copy.gspace.syncing : copy.gspace.syncBtn}
                </button>
                <a
                  href={resolveSubdomainHref("gspace")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3 py-2 font-mono text-xs text-emerald-200 hover:bg-emerald-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                >
                  <Globe className="h-3.5 w-3.5" />
                  {copy.gspace.openPortal}
                </a>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openApp("code")}
                  className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 font-mono text-[11px] text-white/80 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <Terminal className="h-3.5 w-3.5" />
                  Harness
                </button>
                <button
                  type="button"
                  onClick={() => openApp("notes")}
                  className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 font-mono text-[11px] text-white/80 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <NotebookPen className="h-3.5 w-3.5" />
                  Memory
                </button>
                <button
                  type="button"
                  onClick={() => openApp("subdomains")}
                  className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 font-mono text-[11px] text-white/80 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Subdomains
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl border border-cyan-400/20 bg-cyan-500/5 p-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-white/55">
                  {copy.gspace.attentionLabel}
                </div>
                <div className="mt-1 font-mono text-lg font-bold text-cyan-300">
                  {gspaceTelemetry.attention}%
                </div>
              </div>
              <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/5 p-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-white/55">
                  {copy.gspace.consciousnessLabel}
                </div>
                <div className="mt-1 font-mono text-lg font-bold text-emerald-300">
                  {gspaceTelemetry.consciousness}
                </div>
              </div>
              <div className="rounded-xl border border-indigo-400/20 bg-indigo-500/5 p-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-white/55">
                  {copy.gspace.peersLabel}
                </div>
                <div className="mt-1 font-mono text-lg font-bold text-indigo-300">
                  {SUBDOMAINS_CATALOG.length} *.axiomid.app
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-wider text-cyan-300/80">
                {copy.gspace.channelsTitle}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {copy.gspace.channels.map((ch) => (
                  <div
                    key={ch.layer}
                    className="rounded-xl border border-white/10 bg-black/45 p-3 space-y-1 hover:border-cyan-400/30 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded border border-cyan-400/25 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
                        {ch.layer}
                      </span>
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                    </div>
                    <div className="font-mono text-xs font-bold text-white">{ch.name}</div>
                    <div className="font-mono text-[10px] text-white/60">{ch.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Custom Core App: 25-Entry Subdomains Explorer & In-Window Live View */}
        {activeApp === "subdomains" && (
          selectedSubdomain ? (
            <div data-testid={`subdomain-live-view-${selectedSubdomain.id}`} className="space-y-3">
              {selectedSubdomain.embeddable ? (
                <div className="overflow-hidden rounded-xl border border-cyan-400/30 bg-black/80 shadow-[0_14px_45px_rgba(0,0,0,0.65)]">
                  <iframe
                    key={iframeReloadKeys[selectedSubdomain.id] ?? 0}
                    src={resolveSubdomainHref(selectedSubdomain.id)}
                    title={selectedSubdomain.locales[lang].name}
                    data-testid={`live-app-iframe-${selectedSubdomain.id}`}
                    loading="lazy"
                    allow={selectedSubdomain.id === "camera" ? "camera; microphone; clipboard-write" : undefined}
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"
                    className="h-[400px] w-full border-0 bg-[#050811]"
                  />
                </div>
              ) : (
                renderSecureLaunchCard({
                  testId: `secure-launch-panel-${selectedSubdomain.id}`,
                  iconId: selectedSubdomain.id,
                  heading: selectedSubdomain.locales[lang].name,
                  subline: `${selectedSubdomain.host} · ${selectedSubdomain.locales[lang].tagline}`,
                  href: resolveSubdomainHref(selectedSubdomain.id),
                  btnLabel: copy.windowChrome.launchSecureBtn,
                  descPrefix: copy.axiomReset.descriptionPrefix,
                  policyCode: selectedSubdomain.id === "reset" ? "X-Frame-Options: SAMEORIGIN" : "X-Frame-Options: DENY / Access",
                  descSuffix: copy.axiomReset.descriptionSuffix,
                })
              )}
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-white/40" />
                  <input
                    type="search"
                    value={subdomainQuery}
                    onChange={(e) => setSubdomainQuery(e.target.value)}
                    placeholder={copy.subdomains.searchPlaceholder}
                    aria-label={copy.subdomains.searchPlaceholder}
                    data-testid="subdomains-search-input"
                    className="w-full rounded-xl border border-white/15 bg-black/50 pl-9 pr-3 py-2 font-mono text-xs text-white placeholder:text-white/40 focus:border-cyan-400/60 focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="subdomains-pinned-toggle"
                    aria-pressed={pinnedOnly}
                    onClick={() => setPinnedOnly((p) => !p)}
                    className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-2 font-mono text-[10px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      pinnedOnly
                        ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
                        : "border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
                    }`}
                  >
                    <Star className={`h-3 w-3 ${pinnedOnly ? "fill-amber-300" : ""}`} />
                    {copy.subdomains.pinnedOnly} ({pinnedIds.length})
                  </button>
                  <button
                    type="button"
                    data-testid="subdomains-probe-all-btn"
                    disabled={probingHealth}
                    onClick={() => void runHealthProbe(activeApp)}
                    className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-2 font-mono text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                  >
                    <Activity className="h-3 w-3" />
                    {probingHealth ? copy.subdomains.probingAll : copy.subdomains.probeAll}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Subdomain categories">
                {(["all", "workspace", "ai-loop", "identity", "protocol", "vercel-apps"] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    data-testid={`subdomain-cat-${cat}`}
                    onClick={() => setSubdomainCategory(cat)}
                    className={`rounded-lg px-2.5 py-1.5 font-mono text-[10px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                      subdomainCategory === cat
                        ? "border border-cyan-400/40 bg-cyan-500/20 text-cyan-200"
                        : "border border-white/10 bg-white/5 text-white/65 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {SUBDOMAIN_CATEGORY_LABELS[lang][cat]}
                  </button>
                ))}
              </div>

              {healthProbes.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/5 px-3 py-2 font-mono text-[10px]">
                  {healthProbes.map((p) => (
                    <span
                      key={p.endpoint}
                      className={`rounded border px-2 py-0.5 ${
                        p.ok
                          ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-200"
                          : "border-rose-400/30 bg-rose-500/15 text-rose-200"
                      }`}
                    >
                      {p.endpoint} · {p.status} ({p.latencyMs}ms)
                    </span>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-400/20 bg-gradient-to-r from-cyan-500/10 via-emerald-500/10 to-amber-500/10 px-3 py-2 font-mono text-[10px]">
                <span className="flex items-center gap-1.5 text-cyan-200 font-semibold">
                  <LayoutGrid className="h-3.5 w-3.5" />
                  {copy.subdomains.loopTitle}
                </span>
                <div className="flex flex-wrap items-center gap-2 text-white/80">
                  <a href="https://learn.axiomid.app" target="_blank" rel="noopener noreferrer" className="hover:text-cyan-300 underline decoration-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400">
                    learn.axiomid.app
                  </a>
                  <span aria-hidden="true">→</span>
                  <a href="https://earn.axiomid.app" target="_blank" rel="noopener noreferrer" className="hover:text-amber-300 underline decoration-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400">
                    earn.axiomid.app
                  </a>
                  <span aria-hidden="true">→</span>
                  <a href="https://skills.axiomid.app" target="_blank" rel="noopener noreferrer" className="hover:text-emerald-300 underline decoration-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400">
                    skills.axiomid.app
                  </a>
                </div>
              </div>

              {filteredSubdomains.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-black/40 p-4 text-center font-mono text-xs text-white/50">
                  {copy.subdomains.empty}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {filteredSubdomains.map((entry) => {
                    const [gStart, gEnd] = entry.gradient;
                    const localized = entry.locales[lang];
                    const isPinned = pinnedSet.has(entry.id);
                    return (
                      <div
                        key={entry.id}
                        data-testid={`subdomain-card-${entry.id}`}
                        className="group flex flex-col justify-between gap-2.5 rounded-xl border border-white/10 bg-black/45 p-3 transition-colors hover:border-cyan-400/40"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15"
                                style={{
                                  background: `linear-gradient(135deg, ${gStart}28 0%, ${gEnd}18 100%)`,
                                }}
                              >
                                <SubdomainIcon id={entry.id} scope="explorer" className="h-5 w-5" />
                              </span>
                              <span
                                className="rounded-md border border-white/15 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-white"
                                style={{
                                  background: `linear-gradient(135deg, ${gStart}33 0%, ${gEnd}22 100%)`,
                                }}
                              >
                                {entry.shortTag}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                data-testid={`pin-subdomain-${entry.id}`}
                                aria-label={isPinned ? copy.subdomains.unpinAction : copy.subdomains.pinAction}
                                aria-pressed={isPinned}
                                onClick={() => togglePinSubdomain(entry.id)}
                                className={`rounded-md p-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                                  isPinned ? "text-amber-300" : "text-white/35 hover:text-amber-200"
                                }`}
                              >
                                <Star className={`h-3.5 w-3.5 ${isPinned ? "fill-amber-300" : ""}`} />
                              </button>
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[9px] text-emerald-300">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                                {copy.subdomains.liveLabel}
                              </span>
                            </div>
                          </div>
                          <h3 className="font-mono text-xs font-bold text-white">{localized.name}</h3>
                          <p className="font-mono text-[11px] text-white/65 leading-relaxed">{localized.tagline}</p>
                        </div>

                        <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                          <span className="truncate font-mono text-[10px] text-cyan-300/80">{entry.host}</span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {entry.windowApp && (
                              <button
                                type="button"
                                onClick={() => openApp(entry.windowApp!)}
                                className="rounded-lg border border-cyan-400/30 bg-cyan-500/15 px-2 py-1 font-mono text-[10px] text-cyan-200 hover:bg-cyan-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                              >
                                {copy.subdomains.openInOs}
                              </button>
                            )}
                            <button
                              type="button"
                              data-testid={`open-subdomain-live-${entry.id}`}
                              onClick={() => setSelectedSubdomain(entry)}
                              className="rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-2 py-1 font-mono text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                            >
                              {copy.subdomains.openLiveView}
                            </button>
                            <a
                              href={resolveSubdomainHref(entry.id)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 font-mono text-[10px] text-white/85 hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                            >
                              {copy.subdomains.openExternal}
                            </a>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )
        )}

        {/* Custom Core App: AI Camera Studio (Nano Banana Cam + Local WebRTC + Permission Guide) */}
        {activeApp === "camera" && activeTab === "live" && (
          <AiCameraStudioPanel
            lang={lang}
            templateUrl={NANO_BANANA_TEMPLATE_URL}
            isMinimized={win.minimized}
            onRunVisionMcp={(args) =>
              void invokeMcpTool("camera", "camera_vision_capture", "/mcp.json", args)
            }
          />
        )}

        {/* Generic Live View for Embeddable Subdomain / Web Apps (including ?embed=aura iframe portals) */}
        {!isCustomCoreApp &&
          activeApp !== "assistant" &&
          activeApp !== "camera" &&
          activeTab === "live" &&
          externalAppUrl &&
          (activeEmbeddable && embedIframeUrl ? (
            <div className="flex flex-1 min-h-0 flex-col gap-2">
              {activeApp === "gspace" && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-400/25 bg-black/50 px-3 py-2 font-mono text-[11px] shrink-0">
                  <span className="text-cyan-200">
                    {copy.gspace.attentionLabel}: <strong>{gspaceTelemetry.attention}%</strong> ·{" "}
                    {gspaceTelemetry.consciousness}
                  </span>
                  <button
                    type="button"
                    disabled={syncingGspace}
                    onClick={() => void syncGspaceTelemetry()}
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/20 px-2.5 py-1 text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-50"
                  >
                    {syncingGspace ? copy.gspace.syncing : copy.gspace.syncBtn}
                  </button>
                </div>
              )}
              <div className="relative flex flex-1 min-h-0 flex-col overflow-hidden rounded-xl border border-white/[0.1] bg-[#090d18] shadow-[0_14px_45px_rgba(0,0,0,0.55)]">
                {!iframeLoaded && (() => {
                  const [splashStart, splashEnd] = APP_GRADIENTS[activeApp] ?? ["#06b6d4", "#3b82f6"];
                  return (
                    <div
                      data-testid={`iframe-loading-skeleton-${activeApp}`}
                      aria-busy="true"
                      aria-label={`${SPLASH_COPY[lang].opening} ${appSpec.locales[lang].name}`}
                      className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 overflow-hidden bg-gradient-to-b from-[#0c1222] via-[#090d18] to-[#060912] p-6 text-center"
                    >
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute h-56 w-56 rounded-full blur-3xl opacity-25"
                        style={{
                          background: `radial-gradient(circle, ${splashStart}, ${splashEnd} 60%, transparent 100%)`,
                        }}
                      />
                      <div className="relative">
                        <div
                          aria-hidden="true"
                          className="absolute -inset-2 rounded-[26px] border opacity-35 animate-pulse"
                          style={{ borderColor: splashStart }}
                        />
                        <div
                          className="relative flex h-16 w-16 items-center justify-center rounded-[20px] border border-white/25 shadow-[0_16px_42px_rgba(0,0,0,0.55)] ring-1 ring-inset ring-white/25 backdrop-blur-xl"
                          style={{
                            background: `linear-gradient(135deg, ${splashStart}42 0%, ${splashEnd}28 100%)`,
                          }}
                        >
                          <SubdomainIcon id={activeApp} scope="desktop" className="h-9 w-9" />
                        </div>
                      </div>
                      <div className="relative max-w-sm space-y-1">
                        <p className="font-sans text-sm font-semibold text-white">
                          {SPLASH_COPY[lang].opening} {appSpec.locales[lang].name}
                        </p>
                        <p className="font-sans text-xs text-white/60">
                          {appSpec.locales[lang].subtitle}
                        </p>
                      </div>
                      <div className="relative flex flex-col items-center gap-2">
                        <div className="h-1.5 w-48 overflow-hidden rounded-full border border-white/10 bg-white/[0.08]">
                          <div
                            className="aura-loading-shimmer h-full w-2/5 rounded-full"
                            style={{
                              background: `linear-gradient(90deg, ${splashStart}, ${splashEnd})`,
                            }}
                          />
                        </div>
                        <span className="font-mono text-[10px] text-white/50">
                          {SPLASH_COPY[lang].readyHint}
                        </span>
                      </div>
                      <div className="relative flex flex-wrap items-center justify-center gap-2">
                        {!isCustomCoreApp && (
                          <button
                            type="button"
                            data-testid={`splash-switch-mcp-${activeApp}`}
                            onClick={() =>
                              setAppTabs((prev) => ({ ...prev, [activeApp]: "mcp" }))
                            }
                            className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-3.5 py-1.5 font-mono text-[11px] font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                          >
                            <Terminal className="h-3 w-3" />
                            MCP Studio
                          </button>
                        )}
                        {activeTargetUrl && (
                          <a
                            href={activeTargetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 font-sans text-[11px] font-medium text-white/80 transition-colors hover:bg-white/[0.12] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                          >
                            {SPLASH_COPY[lang].openNewTab}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })()}
                <iframe
                  ref={(el) => auraCtx?.registerIframe(activeApp, el)}
                  key={iframeKey}
                  src={embedIframeUrl}
                  title={appSpec.locales[lang].windowTitle}
                  data-testid={`live-app-iframe-${activeApp}`}
                  loading="lazy"
                  onLoad={() =>
                    setLoadedIframes((prev) => ({ ...prev, [iframeKey]: true }))
                  }
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"
                  className="w-full h-full flex-1 border-0 bg-[#050811]"
                />
              </div>
            </div>
          ) : (
            renderSecureLaunchCard({
              testId: `secure-launch-panel-${activeApp}`,
              iconId: activeApp,
              heading: appSpec.locales[lang].name,
              subline: appSpec.locales[lang].subtitle,
              href: externalAppUrl,
              btnLabel: copy.windowChrome.launchSecureBtn,
              descPrefix: copy.axiomReset.descriptionPrefix,
              policyCode: "X-Frame-Options: SAMEORIGIN",
              descSuffix: copy.axiomReset.descriptionSuffix,
            })
          ))}

        {/* Edge Health Tab (for any app with live URL) */}
        {activeTab === "health" && (
          <div data-testid="edge-health-panel" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-400/25 bg-black/50 p-3.5">
              <div className="space-y-1">
                <div className="flex items-center gap-2 font-mono text-xs font-bold text-white">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  <span>{copy.windowChrome.healthTitle}</span>
                </div>
                <div className="font-mono text-[10px] text-cyan-300/80">
                  {activeEmbeddable ? copy.windowChrome.embeddablePolicy : copy.windowChrome.secureTabPolicy}
                </div>
              </div>
              <button
                type="button"
                data-testid="run-health-probe-btn"
                disabled={probingHealth}
                onClick={() => void runHealthProbe(activeApp)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/20 px-3 py-1.5 font-mono text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                <Activity className="h-3.5 w-3.5" />
                {probingHealth ? copy.windowChrome.probingHealth : copy.windowChrome.runHealthProbe}
              </button>
            </div>

            {healthProbes.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {healthProbes.map((p) => (
                  <div
                    key={p.endpoint}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-black/45 px-3 py-2 font-mono text-[11px]"
                  >
                    <span className="text-white/85">{p.endpoint}</span>
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                        p.ok ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/20 text-rose-300"
                      }`}
                    >
                      HTTP {p.status} · {p.latencyMs}ms
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 font-mono text-[11px] space-y-1">
                <span className={`inline-block rounded border px-2 py-0.5 text-[10px] font-semibold ${primaryProvider.accentBorder} ${primaryProvider.accentBg} ${primaryProvider.accentText}`}>
                  {primaryProvider.badge}
                </span>
                <div className="text-white/70">{primaryProvider.stackLabel}</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 font-mono text-[11px] space-y-1">
                <span className={`inline-block rounded border px-2 py-0.5 text-[10px] font-semibold ${secondaryProvider.accentBorder} ${secondaryProvider.accentBg} ${secondaryProvider.accentText}`}>
                  {secondaryProvider.badge}
                </span>
                <div className="text-white/70">{secondaryProvider.stackLabel}</div>
              </div>
            </div>
          </div>
        )}

        {/* MCP Studio Tab (for non-core apps, OR non-core apps when switched to mcp tab) */}
        {!isCustomCoreApp && activeTab === "mcp" && (
          <div data-testid={`mcp-studio-${activeApp}`} className="space-y-4">
            {(activeApp === "skills" || activeApp === "mcp") && (
              <SkillsMcpStudioPanel
                mode={activeApp}
                lang={lang}
                calling={mcpCalling}
                onInvokeTool={(toolName, endpoint, sampleArgs) =>
                  void invokeMcpTool(activeApp, toolName, endpoint, sampleArgs)
                }
              />
            )}
            <div className="rounded-xl border border-cyan-400/25 bg-gradient-to-r from-cyan-500/10 via-indigo-500/10 to-emerald-500/10 p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-white">
                  {appSpec.locales[lang].name} · MCP App Studio
                </span>
                <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[10px] text-emerald-300">
                  JSON-RPC 2.0 READY
                </span>
              </div>
              <p className="font-mono text-xs text-white/75 leading-relaxed">
                {appSpec.locales[lang].mcpSummary}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1 font-mono text-[10px] text-white/60">
                <span className="rounded border border-white/10 bg-black/40 px-2 py-0.5">
                  {primaryProvider.shortBadge}: {primaryProvider.stackLabel}
                </span>
                <span className="rounded border border-white/10 bg-black/40 px-2 py-0.5">
                  {secondaryProvider.shortBadge}: {secondaryProvider.stackLabel}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-wider text-cyan-300/80">
                MCP Tool Invocations ({appSpec.mcpServer})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {appSpec.actions.map((action) => (
                  <div
                    key={action.id}
                    className="flex flex-col justify-between gap-2.5 rounded-xl border border-white/10 bg-black/45 p-3 hover:border-cyan-400/35 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-white">
                          {action.label[lang]}
                        </span>
                        <span className="rounded border border-cyan-400/25 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[9px] text-cyan-300">
                          {action.toolName}
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-white/65">
                        {action.description[lang]}
                      </p>
                      <div className="rounded bg-black/60 px-2 py-1 font-mono text-[10px] text-emerald-300/90 truncate">
                        args: {JSON.stringify(action.sampleArgs)}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                      <span className="font-mono text-[10px] text-white/45">{action.endpoint}</span>
                      <button
                        type="button"
                        disabled={mcpCalling}
                        data-testid={`mcp-action-${action.id}`}
                        onClick={() =>
                          void invokeMcpTool(
                            activeApp,
                            action.toolName,
                            action.endpoint,
                            action.sampleArgs,
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/20 px-2.5 py-1 font-mono text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                      >
                        <Play className="h-3 w-3" />
                        Execute
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-wider text-white/55">
                Ecosystem Integrations (Vercel · Cloudflare · Pi Network · Google)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {appSpec.modules.map((mod) => {
                  const modProvider = ECOSYSTEM_PROVIDERS[mod.provider];
                  return (
                    <div
                      key={mod.code}
                      className="rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded border px-2 py-0.5 font-mono text-[9px] font-semibold ${modProvider.accentBorder} ${modProvider.accentBg} ${modProvider.accentText}`}
                        >
                          {modProvider.shortBadge} · {mod.code}
                        </span>
                        <span className="font-mono text-[10px] text-emerald-300">
                          {mod.metric}
                        </span>
                      </div>
                      <h3 className="font-mono text-xs font-bold text-white">
                        {mod.title[lang]}
                      </h3>
                      <p className="font-mono text-[11px] text-white/65 leading-relaxed">
                        {mod.detail[lang]}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {activeApp === "settings" && (
              <div className="rounded-xl border border-white/10 bg-black/45 p-3.5 space-y-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">
                  AuraOS Live Wallpaper & Quad-Lingual Preferences
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {WALLPAPERS.map((wp) => (
                    <button
                      key={wp.id}
                      type="button"
                      onClick={() => {
                        try {
                          window.localStorage.setItem(WALLPAPER_STORAGE_KEY, wp.id);
                        } catch {
                          // ignore restricted storage
                        }
                        window.dispatchEvent(
                          new CustomEvent<string>("aura:wallpaper", { detail: wp.id }),
                        );
                      }}
                      className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[10px] text-white/85 hover:border-cyan-400/40 hover:bg-cyan-500/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                    >
                      {wp.name}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(["en", "ar", "zh", "hi"] as const).map((loc) => (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => setLanguage(loc)}
                      className={`rounded-lg border px-2.5 py-1 font-mono text-[10px] uppercase focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                        lang === loc
                          ? "border-cyan-400/50 bg-cyan-500/20 text-cyan-200"
                          : "border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
                      }`}
                    >
                      {loc}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeApp === "code" && (
              <div
                data-testid="mcp-code-preview"
                className="rounded-xl border border-white/10 bg-black/75 p-3 font-mono text-[11px] text-cyan-200 space-y-1"
              >
                <div className="text-[10px] text-white/45">
                  {"// Vercel AI SDK + Cloudflare MCP + Pi x402 + Google Gemini Tool Contract"}
                </div>
                <pre className="overflow-x-auto text-[10px] text-emerald-300">
                  {`const result = await mcp.callTool("pi_kyc_verify", { uid: "pioneer-710", runtime: "vercel+workerd" });`}
                </pre>
              </div>
            )}
          </div>
        )}

        {/* Eve AI Assistant Session-Preserving Container (User-Pays BYOK $0 server cost) */}
        {activeApp === "assistant" && (
          <div
            className={eveVisible ? "space-y-3" : "hidden"}
            aria-hidden={!eveVisible}
          >
            {/* User-Pays Free AI Connection Banner */}
            <div
              data-testid="eve-user-ai-banner"
              className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 font-mono text-[11px] ${
                userAiConfig
                  ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200"
                  : "border-cyan-400/35 bg-cyan-500/10 text-cyan-100"
              }`}
            >
              {userAiConfig ? (
                <span>
                  $0 BYOK Active: <strong>{USER_AI_PROVIDERS[userAiConfig.provider].name}</strong> ·{" "}
                  {userAiConfig.model}
                </span>
              ) : (
                <span>
                  Connect your free AI (OpenRouter 1-Click, Gemini, or Groq) so Eve runs at $0 server cost.
                </span>
              )}
              <button
                type="button"
                data-testid="eve-connect-ai-btn"
                onClick={() => setConnectAiOpen(true)}
                className="rounded-lg border border-cyan-400/40 bg-cyan-500/20 px-2.5 py-1 text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/30"
              >
                {userAiConfig ? "Switch / Manage AI" : "Connect Free AI"}
              </button>
            </div>

            {eveRateLimited && (
              <div
                data-testid="eve-rate-limit-banner"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 font-mono text-[11px] text-amber-200"
              >
                <span>{eveRateLimited} — switch to another free provider or model in 1 click.</span>
                <button
                  type="button"
                  data-testid="eve-switch-provider-btn"
                  onClick={() => setConnectAiOpen(true)}
                  className="rounded-lg border border-amber-300/45 bg-amber-500/25 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-amber-500/35"
                >
                  Switch Free Provider
                </button>
              </div>
            )}

            {eveMessages.length > 0 && (
              <div
                data-testid="eve-byok-chat-log"
                className="max-h-48 space-y-2 overflow-y-auto rounded-xl border border-white/10 bg-black/65 p-3 font-mono text-[11px]"
              >
                {eveMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={msg.role === "user" ? "text-cyan-200" : "text-emerald-200"}
                  >
                    <span className="font-bold uppercase text-[9px] opacity-75">
                      {msg.role === "user" ? "You" : `Eve (${msg.meta ?? "BYOK"})`}:{" "}
                    </span>
                    <span className="whitespace-pre-wrap">{msg.content}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="overflow-hidden rounded-xl border border-amber-400/30 bg-black/75 shadow-[0_12px_40px_rgba(0,0,0,0.6)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/60 px-3 py-2 font-mono text-[10px]">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" aria-hidden="true" />
                  <span className="font-semibold text-amber-200">{copy.eve.badge}</span>
                  <span className="text-white/50">eve.axiomid.app</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => bumpFrameKey("assistant")}
                    className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2 py-0.5 text-white/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <RefreshCw className="h-3 w-3" />
                    {copy.eve.reload}
                  </button>
                  <a
                    href={EVE_ASSISTANT_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-amber-200 transition-colors hover:bg-amber-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    {copy.eve.openFullApp}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
              <iframe
                ref={(el) => auraCtx?.registerIframe("assistant", el)}
                key={`${win.reloadKey}-${iframeReloadKeys.assistant ?? 0}`}
                src={EVE_ASSISTANT_URL}
                title={copy.eve.iframeTitle}
                data-testid="eve-live-iframe"
                loading="lazy"
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                className="h-[360px] w-full border-0 bg-[#050811]"
              />
            </div>

            <form
              data-testid="mcp-assistant-form"
              onSubmit={(e) => {
                e.preventDefault();
                const q = assistantPrompt.trim();
                if (!q) {
                  void invokeMcpTool("assistant", "context_get", "https://mcp.axiomid.app/mcp", {
                    prompt: "Synthesize AuraOS MCP ecosystem status",
                    agent: "eve-pai-agent",
                    domain: "eve.axiomid.app",
                  });
                  return;
                }
                const activeCfg = getUserAIConfig();
                if (!activeCfg) {
                  setConnectAiOpen(true);
                  return;
                }
                setAssistantPrompt("");
                setEveRateLimited(null);
                setEveSending(true);
                const nextHistory = [
                  ...eveMessages.map((m) => ({ role: m.role, content: m.content })),
                  { role: "user" as const, content: q },
                ];
                setEveMessages((prev) => [
                  ...prev,
                  { id: `u-${Date.now()}`, role: "user", content: q },
                ]);
                void sendUserAIChat(activeCfg, nextHistory)
                  .then((res) => {
                    if (res.ok) {
                      setEveMessages((prev) => [
                        ...prev,
                        {
                          id: `a-${Date.now()}`,
                          role: "assistant",
                          content: res.text,
                          meta: `${res.model} · ${res.latencyMs}ms`,
                        },
                      ]);
                    } else if (res.rateLimited) {
                      setEveRateLimited(res.message);
                    } else {
                      setEveMessages((prev) => [
                        ...prev,
                        {
                          id: `e-${Date.now()}`,
                          role: "assistant",
                          content: `⚠️ ${res.message}`,
                          meta: "error",
                        },
                      ]);
                    }
                  })
                  .finally(() => setEveSending(false));
              }}
              className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/50 p-2.5"
            >
              <input
                type="text"
                data-testid="mcp-assistant-input"
                value={assistantPrompt}
                onChange={(e) => setAssistantPrompt(e.target.value)}
                placeholder={copy.eve.mcpPlaceholder}
                className="flex-1 rounded-lg border border-white/15 bg-black/60 px-3 py-1.5 font-mono text-xs text-white placeholder:text-white/40 focus:border-cyan-400/60 focus:outline-none"
              />
              <button
                type="submit"
                disabled={mcpCalling || eveSending}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/20 px-3 py-1.5 font-mono text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                {eveSending ? "Sending..." : copy.eve.mcpSubmit}
              </button>
            </form>
          </div>
        )}
      </div>

      {/* macOS Finder-style Bottom Status Bar & MCP JSON-RPC 2.0 Quick Action */}
      <div
        data-testid="mcp-app-toolbar"
        className="flex shrink-0 items-center justify-between gap-2 overflow-x-auto border-t border-white/[0.08] bg-[#0a0d17]/90 px-3 sm:px-4 py-1.5 text-[10px]"
      >
        <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 shrink-0 font-mono">
          <span
            className={`rounded-full border px-2 py-0.5 text-[9px] font-medium ${primaryProvider.accentBorder} ${primaryProvider.accentBg} ${primaryProvider.accentText}`}
          >
            {primaryProvider.badge}
          </span>
          <span
            className={`hidden sm:inline-flex rounded-full border px-2 py-0.5 text-[9px] ${secondaryProvider.accentBorder} ${secondaryProvider.accentBg} ${secondaryProvider.accentText}`}
          >
            {secondaryProvider.shortBadge}
          </span>
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[9px] text-white/60">
            {appSpec.mcpServer}
          </span>
          <span className="hidden md:inline-flex rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2 py-0.5 text-[9px] text-emerald-300/90">
            tool: {appSpec.mcpTool}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            data-testid="run-mcp-tool-btn"
            disabled={mcpCalling}
            onClick={() =>
              void invokeMcpTool(
                activeApp,
                appSpec.mcpTool,
                appSpec.defaultEndpoint,
                appSpec.defaultArgs,
              )
            }
            className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.07] px-2.5 py-0.5 font-sans text-[10px] font-medium text-cyan-200 transition-colors hover:border-cyan-400/35 hover:bg-cyan-500/20 hover:text-white disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Play className="h-2.5 w-2.5" />
            {mcpCalling ? "MCP Calling…" : `Run MCP: ${appSpec.mcpTool}`}
          </button>
        </div>
      </div>
      </>
    );

    if (standalone) {
      return (
        <section
          key={activeApp}
          dir={dir}
          role="region"
          aria-label={title}
          data-testid={`desktop-window-${activeApp}`}
          className="mx-auto flex w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-cyan-400/30 bg-[#0b0d15]/95 shadow-[0_24px_70px_rgba(0,0,0,0.85)] backdrop-blur-2xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/50 px-4 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {headerLeftExtra}
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-cyan-500/10">
                <SubdomainIcon id={titleIconId} scope="window" className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate font-mono text-xs font-bold text-white">{title}</h2>
                <p className="truncate font-mono text-[10px] text-white/50">{subtitle}</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">{headerRightExtra}</div>
          </div>
          {windowBody}
        </section>
      );
    }

    return (
      <AuraAppWindow
        key={activeApp}
        appId={activeApp}
        iconId={titleIconId}
        title={title}
        subtitle={subtitle}
        lang={lang}
        dir={dir}
        mode={win.mode}
        minimized={win.minimized}
        isActive={isActive}
        zIndex={win.zIndex}
        position={win.position}
        size={win.size}
        externalUrl={activeTargetUrl}
        hasIframe={hasIframe}
        headerLeftExtra={headerLeftExtra}
        headerRightExtra={headerRightExtra}
        onFocus={() => auraCtx?.focusWindow(activeApp)}
        onClose={() => closeApp(activeApp)}
        onMinimize={() => auraCtx?.minimizeWindow(activeApp)}
        onToggleMaximize={() => auraCtx?.toggleMaximize(activeApp)}
        onSplitLeft={() => auraCtx?.snapWindow(activeApp, "split-left")}
        onSplitRight={() => auraCtx?.snapWindow(activeApp, "split-right")}
        onCenter={() => auraCtx?.centerWindow(activeApp)}
        onReload={
          hasIframe
            ? () => {
                auraCtx?.reloadWindow(activeApp);
                bumpFrameKey(inSubdomainPreview ? selectedSubdomain.id : activeApp);
              }
            : undefined
        }
        onPositionChange={(x, y) => auraCtx?.updateWindowPosition(activeApp, x, y)}
        onSizeChange={(w, h) => auraCtx?.updateWindowSize(activeApp, w, h)}
      >
        {windowBody}
      </AuraAppWindow>
    );
  };

  if (standalone) {
    return renderWindow(windowsToRender[0]);
  }

  return (
    <div
      data-testid="aura-window-stage"
      className="fixed inset-x-0 top-11 bottom-16 pointer-events-none z-30"
    >
      {windowsToRender.map((win) => renderWindow(win))}
      <ConnectUserAIModal
        open={connectAiOpen}
        onClose={() => setConnectAiOpen(false)}
        onConnected={(cfg) => {
          setUserAiConfig(cfg);
          setEveRateLimited(null);
          if (cfg) setConnectAiOpen(false);
        }}
      />
    </div>
  );
}
