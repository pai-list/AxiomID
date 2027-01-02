"use client";

import {
  memo,
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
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
import { AuraAppWindow, type AuraAppWindowProps } from "./AuraAppWindow";
import { ConnectUserAIModal } from "./ConnectUserAIModal";
import { DeferredNewTabLink } from "./DeferredNewTabLink";
import { SkillsMcpStudioPanel } from "./SkillsMcpStudioPanel";
import {
  AuraWindowProvider,
  useOptionalAuraWindows,
  type AuraWindowContextValue,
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
      promptPlaceholder: "Type a command (help, status, truth-check, evals, sandbox, memory, pai, gspace, clear)...",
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
    subdomains: {
      title: "PAI Universe — Live Subdomains Directory",
      subtitle: `${SUBDOMAINS_CATALOG.length} Live *.axiomid.app Services, Vercel Apps & Protocol Surfaces`,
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
      backToDirectory: `All ${SUBDOMAINS_CATALOG.length} Subdomains`,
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
        { layer: "L7 Workspace", name: "PAI Gspace Mesh Bus", detail: "gspace.axiomid.app · Live Edge Bus" },
      ],
    },
    eve: {
      badge: "PAI Agent",
      reload: "Reload",
      openFullApp: "Open Full App",
      iframeTitle: "PAI Agent — AuraOS Sovereign AI Assistant",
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
      promptPlaceholder: "اكتب أمراً (help, status, truth-check, evals, sandbox, memory, pai, clear)...",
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
    subdomains: {
      title: "منظومة باي — دليل النطاقات الفرعية الحية",
      subtitle: `${SUBDOMAINS_CATALOG.length} خدمة وعامل حافة وتطبيق Vercel عبر نطاقات *.axiomid.app`,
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
      backToDirectory: `كل الـ ${SUBDOMAINS_CATALOG.length} نطاقاً`,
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
        { layer: "L7 مساحة العمل", name: "ناقل شبكة PAI Gspace", detail: "gspace.axiomid.app · ناقل الحافة الحي" },
      ],
    },
    eve: {
      badge: "وكيل باي (PAI Agent)",
      reload: "إعادة التحميل",
      openFullApp: "فتح التطبيق بالكامل",
      iframeTitle: "وكيل باي (PAI Agent) — AuraOS",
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
      promptPlaceholder: "输入命令 (help, status, truth-check, evals, sandbox, memory, pai, clear)...",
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
    subdomains: {
      title: "PAI Universe — 实时子域目录中心",
      subtitle: `${SUBDOMAINS_CATALOG.length} 个活跃运行中的 *.axiomid.app 协议服务与 Vercel 应用`,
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
      backToDirectory: `返回全部 ${SUBDOMAINS_CATALOG.length} 个子域`,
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
        { layer: "L7 工作区", name: "PAI Gspace 遥测总线", detail: "gspace.axiomid.app · 实时边缘总线" },
      ],
    },
    eve: {
      badge: "PAI 智能体",
      reload: "重新加载",
      openFullApp: "打开完整应用",
      iframeTitle: "PAI 智能体 — AuraOS AI 助手",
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
      promptPlaceholder: "कमांड लिखें (help, status, truth-check, evals, sandbox, memory, pai, clear)...",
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
    subdomains: {
      title: "PAI यूनिवर्स — लाइव सबडोमेन निर्देशिका",
      subtitle: `${SUBDOMAINS_CATALOG.length} सक्रिय *.axiomid.app सेवाएं, Vercel ऐप्स और प्रोटोकॉल पोर्टल`,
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
      backToDirectory: `सभी ${SUBDOMAINS_CATALOG.length} सबडोमेन`,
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
        { layer: "L7 वर्कस्पेस", name: "PAI Gspace मेश बस", detail: "gspace.axiomid.app · लाइव एज बस" },
      ],
    },
    eve: {
      badge: "PAI एजेंट",
      reload: "रीलोड करें",
      openFullApp: "पूरा ऐप खोलें",
      iframeTitle: "PAI एजेंट — AuraOS AI असिस्टेंट",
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
  "stayx",
  "gspace",
  "skills",
  "mcp",
  "settings",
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

/**
 * Yields until right after the browser paints the window frame + splash
 * screen (rAF -> macrotask) before creating a cross-origin OOPIF iframe.
 */
function useAfterPaint(): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    const rafId = requestAnimationFrame(() => {
      timerId = setTimeout(() => {
        if (!cancelled) setReady(true);
      }, 0);
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (timerId !== null) clearTimeout(timerId);
    };
  }, []);

  return ready;
}

interface LiveIframePaneProps {
  appId: DesktopAppId;
  embedIframeUrl: string;
  title: string;
  appName: string;
  appSubtitle: string;
  openingLabel: string;
  readyHint: string;
  openNewTabLabel: string;
  activeTargetUrl: string | null;
  showMcpButton: boolean;
  onSwitchToMcp: (appId: DesktopAppId) => void;
  registerIframe?: AuraWindowContextValue["registerIframe"];
}

const LiveIframePane = memo(function LiveIframePane({
  appId,
  embedIframeUrl,
  title,
  appName,
  appSubtitle,
  openingLabel,
  readyHint,
  openNewTabLabel,
  activeTargetUrl,
  showMcpButton,
  onSwitchToMcp,
  registerIframe,
}: LiveIframePaneProps) {
  const [loaded, setLoaded] = useState(false);
  const iframeReady = useAfterPaint();
  const [splashStart, splashEnd] = APP_GRADIENTS[appId] ?? ["#06b6d4", "#3b82f6"];

  const handleRef = useCallback(
    (el: HTMLIFrameElement | null) => {
      registerIframe?.(appId, el);
    },
    [appId, registerIframe],
  );

  const handleLoad = useCallback(() => {
    setLoaded(true);
  }, []);

  const handleSwitchMcp = useCallback(() => {
    onSwitchToMcp(appId);
  }, [appId, onSwitchToMcp]);

  return (
    <div className="relative flex flex-1 min-h-0 flex-col overflow-hidden rounded-xl border border-white/[0.1] bg-[#090d18] [contain:strict]">
      {!loaded && (
        <div
          data-testid={`iframe-loading-skeleton-${appId}`}
          aria-busy="true"
          aria-label={`${openingLabel} ${appName}`}
          className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 overflow-hidden bg-[#090d18] p-6 text-center"
        >
          <div
            className="relative flex h-16 w-16 items-center justify-center rounded-[20px] border border-white/25 ring-1 ring-inset ring-white/20"
            style={{
              background: `linear-gradient(135deg, ${splashStart}42 0%, ${splashEnd}28 100%)`,
            }}
          >
            <SubdomainIcon id={appId} scope="preview" className="h-9 w-9" />
          </div>
          <div className="relative max-w-sm space-y-1">
            <p className="font-sans text-sm font-semibold text-white">
              {openingLabel} {appName}
            </p>
            <p className="font-sans text-xs text-white/60">
              {appSubtitle}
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
              {readyHint}
            </span>
          </div>
          <div className="relative flex flex-wrap items-center justify-center gap-2">
            {showMcpButton && (
              <button
                type="button"
                data-testid={`splash-switch-mcp-${appId}`}
                onClick={handleSwitchMcp}
                className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-3.5 py-1.5 font-mono text-[11px] font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <Terminal className="h-3 w-3" />
                MCP Studio
              </button>
            )}
            {activeTargetUrl && (
              <DeferredNewTabLink
                href={activeTargetUrl}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 font-sans text-[11px] font-medium text-white/80 transition-colors hover:bg-white/[0.12] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                {openNewTabLabel}
                <ExternalLink className="h-3 w-3" />
              </DeferredNewTabLink>
            )}
          </div>
        </div>
      )}
      {iframeReady && (
        <iframe
          ref={handleRef}
          src={embedIframeUrl}
          title={title}
          data-testid={`live-app-iframe-${appId}`}
          loading="lazy"
          onLoad={handleLoad}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"
          className="w-full h-full flex-1 border-0 bg-[#050811]"
        />
      )}
    </div>
  );
});

interface EveLiveIframePaneProps {
  src: string;
  title: string;
  badge: string;
  reloadLabel: string;
  openFullAppLabel: string;
  openingLabel: string;
  readyHint: string;
  onReload: () => void;
  registerIframe?: (id: DesktopAppId, el: HTMLIFrameElement | null) => void;
}

const EveLiveIframePane = memo(function EveLiveIframePane({
  src,
  title,
  badge,
  reloadLabel,
  openFullAppLabel,
  openingLabel,
  readyHint,
  onReload,
  registerIframe,
}: EveLiveIframePaneProps) {
  const iframeReady = useAfterPaint();
  const [loaded, setLoaded] = useState(false);

  const handleRef = useCallback(
    (el: HTMLIFrameElement | null) => {
      registerIframe?.("assistant", el);
    },
    [registerIframe],
  );

  const handleLoad = useCallback(() => {
    setLoaded(true);
  }, []);

  return (
    <div className="overflow-hidden rounded-xl border border-amber-400/30 bg-black/75 [contain:layout_style_paint]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/60 px-3 py-2 font-mono text-[10px]">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
          <span className="font-semibold text-amber-200">{badge}</span>
          <span className="text-white/50">pai.axiomid.app</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onReload}
            className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2 py-0.5 text-white/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <RefreshCw className="h-3 w-3" />
            {reloadLabel}
          </button>
          <DeferredNewTabLink
            href={src}
            className="inline-flex items-center gap-1 rounded-md border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-amber-200 transition-colors hover:bg-amber-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            {openFullAppLabel}
            <ExternalLink className="h-3 w-3" />
          </DeferredNewTabLink>
        </div>
      </div>
      <div className="relative h-[360px] w-full bg-[#050811] [contain:strict]">
        {!loaded && (
          <div
            data-testid="eve-iframe-loading-skeleton"
            aria-busy="true"
            aria-label={`${openingLabel} ${badge}`}
            className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#090d18] p-5 text-center"
          >
            <SubdomainIcon id="assistant" scope="preview" className="h-10 w-10" />
            <p className="font-sans text-xs font-semibold text-white">
              {openingLabel} {badge}
            </p>
            <div className="h-1.5 w-44 overflow-hidden rounded-full border border-white/10 bg-white/[0.08]">
              <div className="aura-loading-shimmer h-full w-2/5 rounded-full bg-gradient-to-r from-sky-400 via-indigo-400 to-emerald-400" />
            </div>
            <span className="font-mono text-[10px] text-white/50">{readyHint}</span>
          </div>
        )}
        {iframeReady && (
          <iframe
            ref={handleRef}
            src={src}
            title={title}
            data-testid="eve-live-iframe"
            loading="lazy"
            onLoad={handleLoad}
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
            className="h-[360px] w-full border-0 bg-[#050811]"
          />
        )}
      </div>
    </div>
  );
});

interface DeferredSubdomainIframeProps {
  subdomainId: string;
  src: string;
  title: string;
  allow?: string;
  openingLabel: string;
  readyHint: string;
}

const DeferredSubdomainIframe = memo(function DeferredSubdomainIframe({
  subdomainId,
  src,
  title,
  allow,
  openingLabel,
  readyHint,
}: DeferredSubdomainIframeProps) {
  const iframeReady = useAfterPaint();
  const [loaded, setLoaded] = useState(false);

  const handleLoad = useCallback(() => {
    setLoaded(true);
  }, []);

  return (
    <div className="relative h-[400px] w-full overflow-hidden rounded-xl border border-cyan-400/30 bg-[#050811] shadow-lg [contain:strict]">
      {!loaded && (
        <div
          data-testid={`subdomain-iframe-loading-${subdomainId}`}
          aria-busy="true"
          aria-label={`${openingLabel} ${title}`}
          className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#090d18] p-5 text-center"
        >
          <SubdomainIcon id={subdomainId} scope="preview" className="h-10 w-10" />
          <p className="font-sans text-xs font-semibold text-white">
            {openingLabel} {title}
          </p>
          <div className="h-1.5 w-44 overflow-hidden rounded-full border border-white/10 bg-white/[0.08]">
            <div className="aura-loading-shimmer h-full w-2/5 rounded-full bg-gradient-to-r from-cyan-400 to-blue-500" />
          </div>
          <span className="font-mono text-[10px] text-white/50">{readyHint}</span>
        </div>
      )}
      {iframeReady && (
        <iframe
          src={src}
          title={title}
          data-testid={`live-app-iframe-${subdomainId}`}
          loading="lazy"
          allow={allow}
          onLoad={handleLoad}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"
          className="h-[400px] w-full border-0 bg-[#050811]"
        />
      )}
    </div>
  );
});

const INITIAL_SUBDOMAIN_SLICE = 6;
const SUBDOMAIN_CATEGORIES = [
  "all",
  "workspace",
  "ai-loop",
  "identity",
  "protocol",
  "vercel-apps",
] as const;

const SUBDOMAIN_CARD_STYLES = new Map<
  string,
  { iconBg: React.CSSProperties; tagBg: React.CSSProperties }
>(
  SUBDOMAINS_CATALOG.map((entry) => {
    const [gStart, gEnd] = entry.gradient;
    return [
      entry.id,
      {
        iconBg: { background: `linear-gradient(135deg, ${gStart}28 0%, ${gEnd}18 100%)` },
        tagBg: { background: `linear-gradient(135deg, ${gStart}33 0%, ${gEnd}22 100%)` },
      },
    ];
  }),
);

interface SubdomainCardProps {
  entry: SubdomainEntry;
  lang: Language;
  isPinned: boolean;
  copy: WindowCopy["subdomains"];
  onTogglePin: (id: string) => void;
  onOpenApp: (id: DesktopAppId) => void;
  onSelectSubdomain: (entry: SubdomainEntry) => void;
}

const SubdomainCard = memo(function SubdomainCard({
  entry,
  lang,
  isPinned,
  copy,
  onTogglePin,
  onOpenApp,
  onSelectSubdomain,
}: SubdomainCardProps) {
  const localized = entry.locales[lang];
  const cardStyle = SUBDOMAIN_CARD_STYLES.get(entry.id);
  const resolvedHref = resolveSubdomainHref(entry.id);

  return (
    <div
      data-testid={`subdomain-card-${entry.id}`}
      className="group flex flex-col justify-between gap-2.5 rounded-xl border border-white/10 bg-black/45 p-3 transition-colors hover:border-cyan-400/40 [contain:layout_style_paint] [content-visibility:auto] [contain-intrinsic-size:auto_152px]"
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15"
              style={cardStyle?.iconBg}
            >
              <SubdomainIcon id={entry.id} scope="explorer" className="h-5 w-5" />
            </span>
            <span
              className="rounded-md border border-white/15 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-white"
              style={cardStyle?.tagBg}
            >
              {entry.shortTag}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid={`pin-subdomain-${entry.id}`}
              aria-label={isPinned ? copy.unpinAction : copy.pinAction}
              aria-pressed={isPinned}
              onClick={() => onTogglePin(entry.id)}
              className={`rounded-md p-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                isPinned ? "text-amber-300" : "text-white/35 hover:text-amber-200"
              }`}
            >
              <Star className={`h-3.5 w-3.5 ${isPinned ? "fill-amber-300" : ""}`} />
            </button>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[9px] text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {copy.liveLabel}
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
              onClick={() => onOpenApp(entry.windowApp!)}
              className="rounded-lg border border-cyan-400/30 bg-cyan-500/15 px-2 py-1 font-mono text-[10px] text-cyan-200 transition-colors hover:bg-cyan-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              {copy.openInOs}
            </button>
          )}
          <button
            type="button"
            data-testid={`open-subdomain-live-${entry.id}`}
            onClick={() => onSelectSubdomain(entry)}
            className="rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-2 py-1 font-mono text-[10px] font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            {copy.openLiveView}
          </button>
          <a
            href={resolvedHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 font-mono text-[10px] text-white/85 transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            {copy.openExternal}
          </a>
        </div>
      </div>
    </div>
  );
});

interface SubdomainsFilterSnapshot {
  query: string;
  category: "all" | SubdomainCategory;
  pinnedOnly: boolean;
}

function createSubdomainsSession() {
  let state: SubdomainsFilterSnapshot = {
    query: "",
    category: "all",
    pinnedOnly: false,
  };
  return {
    getSnapshot: () => state,
    update: (patch: Partial<SubdomainsFilterSnapshot>) => {
      state = { ...state, ...patch };
    },
  };
}

type SubdomainsSession = ReturnType<typeof createSubdomainsSession>;

interface EveMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  meta?: string;
}

interface EveSessionSnapshot {
  messages: EveMessage[];
  sending: boolean;
  rateLimited: string | null;
}

function createEveSession() {
  let state: EveSessionSnapshot = {
    messages: [],
    sending: false,
    rateLimited: null,
  };
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of listeners) listener();
  };

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => state,
    clearRateLimit: () => {
      if (state.rateLimited === null) return;
      state = { ...state, rateLimited: null };
      notify();
    },
    send: (activeCfg: UserAIConfig, prompt: string) => {
      const nextHistory = [
        ...state.messages.map((m) => ({ role: m.role, content: m.content })),
        { role: "user" as const, content: prompt },
      ];
      state = {
        messages: [...state.messages, { id: `u-${Date.now()}`, role: "user", content: prompt }],
        sending: true,
        rateLimited: null,
      };
      notify();
      void sendUserAIChat(activeCfg, nextHistory)
        .then((res) => {
          if (res.ok) {
            state = {
              ...state,
              messages: [
                ...state.messages,
                {
                  id: `a-${Date.now()}`,
                  role: "assistant",
                  content: res.text,
                  meta: `${res.model} · ${res.latencyMs}ms`,
                },
              ],
            };
          } else if (res.rateLimited) {
            state = { ...state, rateLimited: res.message };
          } else {
            state = {
              ...state,
              messages: [
                ...state.messages,
                {
                  id: `e-${Date.now()}`,
                  role: "assistant",
                  content: `⚠️ ${res.message}`,
                  meta: "error",
                },
              ],
            };
          }
        })
        .finally(() => {
          state = { ...state, sending: false };
          notify();
        });
    },
  };
}

type EveSession = ReturnType<typeof createEveSession>;

interface SubdomainsExplorerPanelProps {
  session: SubdomainsSession;
  lang: Language;
  copy: WindowCopy["subdomains"];
  probingHealth: boolean;
  healthProbes: ProbeEntry[];
  onProbeAll: () => void;
  onOpenApp: (id: DesktopAppId) => void;
  onSelectSubdomain: (entry: SubdomainEntry) => void;
}

const SubdomainsExplorerPanel = memo(function SubdomainsExplorerPanel({
  session,
  lang,
  copy,
  probingHealth,
  healthProbes,
  onProbeAll,
  onOpenApp,
  onSelectSubdomain,
}: SubdomainsExplorerPanelProps) {
  const showAllCards = useAfterPaint();
  const [subdomainQuery, setSubdomainQuery] = useState(() => session.getSnapshot().query);
  const [subdomainCategory, setSubdomainCategory] = useState<"all" | SubdomainCategory>(
    () => session.getSnapshot().category,
  );
  const [pinnedIds, setPinnedIds] = useState<string[]>(loadPinnedSubdomains);
  const [pinnedOnly, setPinnedOnly] = useState(() => session.getSnapshot().pinnedOnly);

  const handleQueryChange = useCallback(
    (value: string) => {
      session.update({ query: value });
      setSubdomainQuery(value);
    },
    [session],
  );

  const handleCategoryChange = useCallback(
    (cat: "all" | SubdomainCategory) => {
      session.update({ category: cat });
      setSubdomainCategory(cat);
    },
    [session],
  );

  const handleTogglePinnedOnly = useCallback(() => {
    setPinnedOnly((prev) => {
      const next = !prev;
      session.update({ pinnedOnly: next });
      return next;
    });
  }, [session]);

  const initialPinnedRef = useRef<string[]>(pinnedIds);
  const pendingPinnedRef = useRef<string[] | null>(null);
  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (pinnedIds === initialPinnedRef.current) return;
    if (persistTimerRef.current !== null) {
      clearTimeout(persistTimerRef.current);
    }
    const snapshot = pinnedIds;
    pendingPinnedRef.current = snapshot;
    persistTimerRef.current = setTimeout(() => {
      persistTimerRef.current = null;
      pendingPinnedRef.current = null;
      savePinnedSubdomains(snapshot);
    }, 0);
  }, [pinnedIds]);

  useEffect(() => {
    return () => {
      if (persistTimerRef.current !== null) {
        clearTimeout(persistTimerRef.current);
        persistTimerRef.current = null;
      }
      const pending = pendingPinnedRef.current;
      if (pending !== null) {
        pendingPinnedRef.current = null;
        savePinnedSubdomains(pending);
      }
    };
  }, []);

  const togglePinSubdomain = useCallback((id: string) => {
    setPinnedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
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

  const isFiltered =
    subdomainCategory !== "all" || Boolean(subdomainQuery.trim()) || pinnedOnly;
  const renderedSubdomains =
    isFiltered || showAllCards
      ? filteredSubdomains
      : filteredSubdomains.slice(0, INITIAL_SUBDOMAIN_SLICE);

  return (
    <div data-testid="subdomains-directory" className="space-y-3 sm:space-y-4">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-2.5 h-3.5 w-3.5 text-white/55" />
          <input
            type="search"
            value={subdomainQuery}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder={copy.searchPlaceholder}
            aria-label={copy.searchPlaceholder}
            data-testid="subdomains-search-input"
            className="w-full rounded-xl border border-white/15 bg-black/50 ps-9 pe-3 py-2 font-mono text-xs text-white placeholder:text-white/45 transition-colors focus:border-cyan-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-testid="subdomains-pinned-toggle"
            aria-pressed={pinnedOnly}
            onClick={handleTogglePinnedOnly}
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-2 font-mono text-[10px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              pinnedOnly
                ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
                : "border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
            }`}
          >
            <Star className={`h-3 w-3 ${pinnedOnly ? "fill-amber-300" : ""}`} />
            {copy.pinnedOnly} ({pinnedIds.length})
          </button>
          <button
            type="button"
            data-testid="subdomains-probe-all-btn"
            disabled={probingHealth}
            onClick={onProbeAll}
            className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-2 font-mono text-[10px] font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <Activity className="h-3 w-3" />
            {probingHealth ? copy.probingAll : copy.probeAll}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Subdomain categories">
        {SUBDOMAIN_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            data-testid={`subdomain-cat-${cat}`}
            onClick={() => handleCategoryChange(cat)}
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
          {copy.loopTitle}
        </span>
        <div className="flex flex-wrap items-center gap-2 text-white/80">
          <a href="https://learn.axiomid.app" target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-cyan-300 underline decoration-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400">
            learn.axiomid.app
          </a>
          <span aria-hidden="true">→</span>
          <a href="https://earn.axiomid.app" target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-amber-300 underline decoration-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400">
            earn.axiomid.app
          </a>
          <span aria-hidden="true">→</span>
          <a href="https://skills.axiomid.app" target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-emerald-300 underline decoration-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400">
            skills.axiomid.app
          </a>
        </div>
      </div>

      {renderedSubdomains.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-black/40 p-4 text-center font-mono text-xs text-white/50">
          {copy.empty}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {renderedSubdomains.map((entry) => (
            <SubdomainCard
              key={entry.id}
              entry={entry}
              lang={lang}
              isPinned={pinnedSet.has(entry.id)}
              copy={copy}
              onTogglePin={togglePinSubdomain}
              onOpenApp={onOpenApp}
              onSelectSubdomain={onSelectSubdomain}
            />
          ))}
        </div>
      )}
    </div>
  );
});

interface EveAssistantPaneProps {
  session: EveSession;
  visible: boolean;
  userAiConfig: UserAIConfig | null;
  copy: WindowCopy["eve"];
  openingLabel: string;
  readyHint: string;
  mcpCalling: boolean;
  reloadKey: number;
  onOpenConnectAi: () => void;
  onReload: () => void;
  onInvokeContextGet: () => void;
  registerIframe?: (id: DesktopAppId, el: HTMLIFrameElement | null) => void;
}

const EveAssistantPane = memo(function EveAssistantPane({
  session,
  visible,
  userAiConfig,
  copy,
  openingLabel,
  readyHint,
  mcpCalling,
  reloadKey,
  onOpenConnectAi,
  onReload,
  onInvokeContextGet,
  registerIframe,
}: EveAssistantPaneProps) {
  const [assistantPrompt, setAssistantPrompt] = useState("");
  const {
    messages: eveMessages,
    sending: eveSending,
    rateLimited: eveRateLimited,
  } = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);

  const handleOpenConnectAi = useCallback(() => {
    session.clearRateLimit();
    onOpenConnectAi();
  }, [onOpenConnectAi, session]);

  return (
    <div
      className={visible ? "space-y-3" : "hidden"}
      aria-hidden={!visible}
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
            Connect your free AI (OpenRouter 1-Click, Gemini, or Groq) so PAI Agent runs at $0 server cost.
          </span>
        )}
        <button
          type="button"
          data-testid="eve-connect-ai-btn"
          onClick={handleOpenConnectAi}
          className="rounded-lg border border-cyan-400/40 bg-cyan-500/20 px-2.5 py-1 text-[10px] font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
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
            onClick={handleOpenConnectAi}
            className="rounded-lg border border-amber-300/45 bg-amber-500/25 px-2.5 py-1 text-[10px] font-semibold text-white transition-colors hover:bg-amber-500/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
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
                {msg.role === "user" ? "You" : `PAI Agent (${msg.meta ?? "BYOK"})`}:{" "}
              </span>
              <span className="whitespace-pre-wrap">{msg.content}</span>
            </div>
          ))}
        </div>
      )}

      <EveLiveIframePane
        key={reloadKey}
        src={EVE_ASSISTANT_URL}
        title={copy.iframeTitle}
        badge={copy.badge}
        reloadLabel={copy.reload}
        openFullAppLabel={copy.openFullApp}
        openingLabel={openingLabel}
        readyHint={readyHint}
        onReload={onReload}
        registerIframe={registerIframe}
      />

      <form
        data-testid="mcp-assistant-form"
        onSubmit={(e) => {
          e.preventDefault();
          const q = assistantPrompt.trim();
          if (!q) {
            onInvokeContextGet();
            return;
          }
          const activeCfg = getUserAIConfig();
          if (!activeCfg) {
            handleOpenConnectAi();
            return;
          }
          setAssistantPrompt("");
          session.send(activeCfg, q);
        }}
        className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/50 p-2.5"
      >
        <input
          type="text"
          data-testid="mcp-assistant-input"
          value={assistantPrompt}
          onChange={(e) => setAssistantPrompt(e.target.value)}
          placeholder={copy.mcpPlaceholder}
          className="flex-1 rounded-lg border border-white/15 bg-black/60 px-3 py-1.5 font-mono text-xs text-white placeholder:text-white/40 focus:border-cyan-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        />
        <button
          type="submit"
          disabled={mcpCalling || eveSending}
          className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/20 px-3 py-1.5 font-mono text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:opacity-50"
        >
          <Play className="h-3.5 w-3.5" />
          {eveSending ? "Sending..." : copy.mcpSubmit}
        </button>
      </form>
    </div>
  );
});

interface GspaceTelemetryState {
  attention: number | null;
  consciousness: string | null;
  activeAgents: number | null;
  error: boolean;
}

interface McpCallResultState {
  appId: DesktopAppId;
  toolName: string;
  endpoint: string;
  ok: boolean;
  status: number;
  latencyMs: number;
  envelope: string;
}

const EMPTY_PROBES: ProbeEntry[] = [];
const EMPTY_TERMINAL_LINES: readonly TerminalLine[] = [];
const EMPTY_FILTERED_NOTES: readonly { note: AiNote; score: number }[] = [];
const EMPTY_GSPACE_TELEMETRY: GspaceTelemetryState = {
  attention: null,
  consciousness: null,
  activeAgents: null,
  error: false,
};

interface McpAppBottomToolbarProps {
  appId: DesktopAppId;
  mcpCalling: boolean;
  onInvokeTool: (
    appId: DesktopAppId,
    toolName: string,
    endpoint: string,
    sampleArgs: Record<string, string | number | boolean>,
  ) => void;
}

const McpAppBottomToolbar = memo(function McpAppBottomToolbar({
  appId,
  mcpCalling,
  onInvokeTool,
}: McpAppBottomToolbarProps) {
  const appSpec = MCP_APPS_CATALOG[appId];
  const primaryProvider = ECOSYSTEM_PROVIDERS[appSpec.primaryEcosystem];
  const secondaryProvider = ECOSYSTEM_PROVIDERS[appSpec.secondaryEcosystem];

  const handleRunDefault = useCallback(() => {
    onInvokeTool(
      appId,
      appSpec.mcpTool,
      appSpec.defaultEndpoint,
      appSpec.defaultArgs,
    );
  }, [appId, appSpec.defaultArgs, appSpec.defaultEndpoint, appSpec.mcpTool, onInvokeTool]);

  return (
    <div
      data-testid="mcp-app-toolbar"
      className="flex shrink-0 items-center justify-between gap-2 overflow-x-auto border-t border-white/[0.08] bg-[#0a0d17] px-3 sm:px-4 py-1.5 text-[10px] [contain:layout_style_paint]"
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
        <span className="hidden sm:inline-flex rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[9px] text-white/60">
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
          onClick={handleRunDefault}
          className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.07] px-2.5 py-0.5 font-sans text-[10px] font-medium text-cyan-200 transition-colors hover:border-cyan-400/35 hover:bg-cyan-500/20 hover:text-white disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <Play className="h-2.5 w-2.5" />
          {mcpCalling ? "MCP Calling…" : `Run MCP: ${appSpec.mcpTool}`}
        </button>
      </div>
    </div>
  );
});

const SAMPLE_ARGS_CACHE = new WeakMap<object, string>();

function formatSampleArgs(args: Record<string, string | number | boolean>): string {
  const cached = SAMPLE_ARGS_CACHE.get(args);
  if (cached !== undefined) return cached;
  const serialized = JSON.stringify(args);
  SAMPLE_ARGS_CACHE.set(args, serialized);
  return serialized;
}

interface McpAppStudioPanelProps {
  appId: DesktopAppId;
  lang: Language;
  visible: boolean;
  mcpCalling: boolean;
  onInvokeTool: (
    appId: DesktopAppId,
    toolName: string,
    endpoint: string,
    sampleArgs: Record<string, string | number | boolean>,
  ) => void;
  onSetLanguage: (lang: Language) => void;
}

const McpAppStudioPanel = memo(function McpAppStudioPanel({
  appId,
  lang,
  visible,
  mcpCalling,
  onInvokeTool,
  onSetLanguage,
}: McpAppStudioPanelProps) {
  const detailsReady = useAfterPaint();
  const appSpec = MCP_APPS_CATALOG[appId];
  const primaryProvider = ECOSYSTEM_PROVIDERS[appSpec.primaryEcosystem];
  const secondaryProvider = ECOSYSTEM_PROVIDERS[appSpec.secondaryEcosystem];

  const handleInvokeStudioTool = useCallback(
    (
      toolName: string,
      endpoint: string,
      sampleArgs: Record<string, string | number | boolean>,
    ) => {
      onInvokeTool(appId, toolName, endpoint, sampleArgs);
    },
    [appId, onInvokeTool],
  );

  return (
    <div
      data-testid={`mcp-studio-${appId}`}
      hidden={!visible}
      aria-hidden={!visible}
      className={visible ? "space-y-4 [contain:layout_style]" : "hidden"}
    >
      {/* Frame-0 Hero Card */}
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

      {/* Post-Paint Interactive Skills / MCP Federation Studio */}
      {detailsReady && (appId === "skills" || appId === "mcp") && (
        <SkillsMcpStudioPanel
          mode={appId}
          lang={lang}
          calling={mcpCalling}
          onInvokeTool={handleInvokeStudioTool}
        />
      )}

      {/* Frame-0 MCP Tool Invocations */}
      <div className="space-y-2">
        <div className="font-mono text-[10px] uppercase tracking-wider text-cyan-300/80">
          MCP Tool Invocations ({appSpec.mcpServer})
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {appSpec.actions.map((action) => (
            <div
              key={action.id}
              className="flex flex-col justify-between gap-2.5 rounded-xl border border-white/10 bg-black/45 p-3 hover:border-cyan-400/35 transition-colors [content-visibility:auto] [contain:layout_style_paint]"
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
                  args: {formatSampleArgs(action.sampleArgs)}
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                <span className="font-mono text-[10px] text-white/45">{action.endpoint}</span>
                <button
                  type="button"
                  disabled={mcpCalling}
                  data-testid={`mcp-action-${action.id}`}
                  onClick={() =>
                    onInvokeTool(
                      appId,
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

      {/* Post-Paint Below-the-Fold Ecosystem Integrations */}
      {detailsReady && (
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
                  className="rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-1.5 [content-visibility:auto] [contain:layout_style_paint]"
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
      )}

      {detailsReady && appId === "settings" && (
        <div className="rounded-xl border border-white/10 bg-black/45 p-3.5 space-y-3 [content-visibility:auto] [contain:layout_style_paint]">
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
                onClick={() => onSetLanguage(loc)}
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

      {appId === "code" && (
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
  );
});

interface WindowAddressBarProps {
  appId: DesktopAppId;
  reloadTargetKey: string;
  activeTargetUrl: string | null;
  activeEmbeddable: boolean;
  showModeTabs: boolean;
  activeTab: WindowTab;
  copyUrlLabel: string;
  copiedLabel: string;
  reloadFrameLabel: string;
  openNewTabLabel: string;
  tabLiveLabel: string;
  tabMcpLabel: string;
  tabHealthLabel: string;
  onReloadFrame: (targetKey: string) => void;
  onSelectTab: (appId: DesktopAppId, tab: WindowTab) => void;
}

const WINDOW_TAB_KEYS: readonly WindowTab[] = ["live", "mcp", "health"];

const WindowAddressBar = memo(function WindowAddressBar({
  appId,
  reloadTargetKey,
  activeTargetUrl,
  activeEmbeddable,
  showModeTabs,
  activeTab,
  copyUrlLabel,
  copiedLabel,
  reloadFrameLabel,
  openNewTabLabel,
  tabLiveLabel,
  tabMcpLabel,
  tabHealthLabel,
  onReloadFrame,
  onSelectTab,
}: WindowAddressBarProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [optimisticTab, setOptimisticTab] = useOptimistic(activeTab);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  const handleCopy = useCallback(async () => {
    if (!activeTargetUrl) return;
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(activeTargetUrl);
      }
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
    setCopiedUrl(true);
    if (copyTimerRef.current !== null) {
      clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = setTimeout(() => {
      copyTimerRef.current = null;
      setCopiedUrl(false);
    }, 1800);
  }, [activeTargetUrl]);

  const handleReload = useCallback(() => {
    onReloadFrame(reloadTargetKey);
  }, [onReloadFrame, reloadTargetKey]);

  return (
    <div
      data-testid="window-address-bar"
      className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#101422] px-3 sm:px-4 py-1.5 [contain:layout_style]"
    >
      {activeTargetUrl && (
        <div className="flex flex-1 min-w-0 sm:min-w-[210px] items-center gap-2 rounded-full border border-white/[0.1] bg-black/35 px-3 py-1 transition-colors hover:border-white/20">
          <span
            aria-hidden="true"
            className={`h-2 w-2 shrink-0 rounded-full ${
              activeEmbeddable ? "bg-emerald-400" : "bg-sky-400"
            }`}
          />
          <span className="truncate font-sans text-[11px] text-white/75">{activeTargetUrl}</span>
          <div className="ms-auto flex shrink-0 items-center gap-1">
            <button
              type="button"
              data-testid="copy-url-btn"
              onClick={() => void handleCopy()}
              className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.06] px-2.5 py-1 font-sans text-[10px] font-medium text-white/80 transition-colors hover:bg-white/[0.14] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              {copiedUrl ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
              <span className="hidden sm:inline">{copiedUrl ? copiedLabel : copyUrlLabel}</span>
            </button>
            {activeEmbeddable && (
              <button
                type="button"
                data-testid="reload-frame-btn"
                onClick={handleReload}
                aria-label={reloadFrameLabel}
                title={reloadFrameLabel}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.06] text-white/75 transition-colors hover:bg-white/[0.14] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            )}
            <DeferredNewTabLink
              href={activeTargetUrl}
              aria-label={openNewTabLabel}
              title={openNewTabLabel}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.06] text-cyan-200 transition-colors hover:bg-cyan-500/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </DeferredNewTabLink>
          </div>
        </div>
      )}

      {showModeTabs && (
        <div
          className="flex flex-nowrap items-center gap-0.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden rounded-full border border-white/[0.08] bg-black/35 p-0.5 max-w-full"
          role="tablist"
          aria-label="Window view mode"
        >
          {WINDOW_TAB_KEYS.map((tabKey) => {
            const selected = optimisticTab === tabKey;
            const label =
              tabKey === "live"
                ? tabLiveLabel
                : tabKey === "mcp"
                  ? tabMcpLabel
                  : tabHealthLabel;
            return (
              <button
                key={tabKey}
                type="button"
                role="tab"
                aria-selected={selected}
                data-testid={`window-tab-${tabKey}`}
                onClick={() => {
                  if (tabKey === optimisticTab) return;
                  startTransition(() => {
                    setOptimisticTab(tabKey);
                    onSelectTab(appId, tabKey);
                  });
                }}
                className={`rounded-full px-3 py-1 font-sans text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400/50 ${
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
  );
});

interface DesktopWindowItemProps {
  win: AuraWindowState;
  standalone: boolean;
  isActive: boolean;
  lang: Language;
  dir: "ltr" | "rtl";
  activeTab: WindowTab;
  mcpVisited: boolean;
  iframeReloadKey: number;
  subdomainReloadKey: number;
  mcpCalling: boolean;
  appMcpCallResult: McpCallResultState | null;
  healthProbes: ProbeEntry[];
  probingHealth: boolean;
  selectedSubdomain: SubdomainEntry | null;
  subdomainsSession: ReturnType<typeof createSubdomainsSession>;
  eveSession: ReturnType<typeof createEveSession>;
  userAiConfig: UserAIConfig | null;
  syncingGspace: boolean;
  gspaceTelemetry: GspaceTelemetryState;
  commandInput: string;
  terminalRunning: boolean;
  terminalLines: readonly TerminalLine[];
  filteredNotes: readonly { note: AiNote; score: number }[];
  noteQuery: string;
  newTitle: string;
  newContent: string;
  newLayer: AiNote["layer"];
  registerIframe?: AuraWindowContextValue["registerIframe"];
  onDismissMcpResult: () => void;
  onSelectSubdomain: (entry: SubdomainEntry | null) => void;
  onProbeSubdomains: () => void;
  onRunHealthProbe: (appId: DesktopAppId) => void;
  onInvokeMcpTool: (
    appId: DesktopAppId,
    toolName: string,
    endpoint: string,
    sampleArgs: Record<string, string | number | boolean>,
  ) => void;
  onOpenApp: (id: DesktopAppId) => void;
  onCloseApp: (id: DesktopAppId) => void;
  onFocusWindow: (id: DesktopAppId) => void;
  onMinimizeWindow: (id: DesktopAppId) => void;
  onToggleMaximizeWindow: (id: DesktopAppId) => void;
  onSnapWindow: (id: DesktopAppId, side: "split-left" | "split-right") => void;
  onCenterWindow: (id: DesktopAppId) => void;
  onReloadWindow: (id: DesktopAppId, targetKey: string) => void;
  onPositionWindow: (id: DesktopAppId, x: number, y: number) => void;
  onSizeWindow: (id: DesktopAppId, width: number, height: number) => void;
  onBumpFrameKey: (key: string) => void;
  onSelectWindowTab: (id: DesktopAppId, tab: WindowTab) => void;
  onSwitchToMcpTab: (id: DesktopAppId) => void;
  onReloadAssistant: () => void;
  onOpenConnectAi: () => void;
  onInvokeEveContextGet: () => void;
  onRunCameraVisionMcp: (args: Record<string, string | number | boolean>) => void;
  onSyncGspace: () => void;
  onSetCommandInput: (value: string) => void;
  onRunTerminalCommand: (cmd: string) => void;
  onSetNoteQuery: (value: string) => void;
  onSetNewLayer: (value: AiNote["layer"]) => void;
  onSetNewTitle: (value: string) => void;
  onSetNewContent: (value: string) => void;
  onAddNote: (e: React.FormEvent) => void;
  onDeleteNote: (id: string) => void;
  onSetLanguage: (lang: Language) => void;
}

const DesktopWindowItem = memo(function DesktopWindowItem({
  win,
  standalone,
  isActive,
  lang,
  dir,
  activeTab,
  mcpVisited,
  iframeReloadKey,
  subdomainReloadKey,
  mcpCalling,
  appMcpCallResult,
  healthProbes,
  probingHealth,
  selectedSubdomain,
  subdomainsSession,
  eveSession,
  userAiConfig,
  syncingGspace,
  gspaceTelemetry,
  commandInput,
  terminalRunning,
  terminalLines,
  filteredNotes,
  noteQuery,
  newTitle,
  newContent,
  newLayer,
  registerIframe,
  onDismissMcpResult,
  onSelectSubdomain,
  onProbeSubdomains,
  onRunHealthProbe,
  onInvokeMcpTool,
  onOpenApp,
  onCloseApp,
  onFocusWindow,
  onMinimizeWindow,
  onToggleMaximizeWindow,
  onSnapWindow,
  onCenterWindow,
  onReloadWindow,
  onPositionWindow,
  onSizeWindow,
  onBumpFrameKey,
  onSelectWindowTab,
  onSwitchToMcpTab,
  onReloadAssistant,
  onOpenConnectAi,
  onInvokeEveContextGet,
  onRunCameraVisionMcp,
  onSyncGspace,
  onSetCommandInput,
  onRunTerminalCommand,
  onSetNoteQuery,
  onSetNewLayer,
  onSetNewTitle,
  onSetNewContent,
  onAddNote,
  onDeleteNote,
  onSetLanguage,
}: DesktopWindowItemProps) {
  const copy = COPY[lang];
  const activeApp = win.id;
  const appSpec = MCP_APPS_CATALOG[activeApp];
  const primaryProvider = ECOSYSTEM_PROVIDERS[appSpec.primaryEcosystem];
  const secondaryProvider = ECOSYSTEM_PROVIDERS[appSpec.secondaryEcosystem];
  const coreApp = isCoreAuraAppId(activeApp) ? AURA_APPS[activeApp] : null;
  const isIframeCoreApp = coreApp?.kind === "iframe";

  const isCustomCoreApp =
    activeApp === "notes" ||
    activeApp === "subdomains" ||
    (activeApp === "code" && standalone);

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
            : appSpec.locales[lang].subtitle;

  const titleIconId = inSubdomainPreview ? selectedSubdomain.id : activeApp;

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
        className="overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-white/[0.06] via-[#0e1322] to-white/[0.03] p-6 shadow-[0_18px_50px_rgba(0,0,0,0.45)] space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <span
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] border border-white/20 shadow-[0_10px_28px_rgba(0,0,0,0.45)]"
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
          <DeferredNewTabLink
            href={opts.href}
            data-testid={opts.btnTestId}
            className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-gradient-to-r from-[#0A84FF] to-[#00C4B4] px-5 py-2.5 font-sans text-xs font-semibold text-white shadow-[0_8px_24px_rgba(10,132,255,0.35)] transition-colors hover:brightness-110 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            {opts.btnLabel}
            <ExternalLink className="h-3.5 w-3.5" />
          </DeferredNewTabLink>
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

  const headerLeftExtra = inSubdomainPreview ? (
    <button
      type="button"
      data-testid="subdomain-back-btn"
      onClick={() => onSelectSubdomain(null)}
      className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/30 bg-cyan-500/15 px-2.5 py-1 font-mono text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
    >
      <ArrowLeft className="h-3 w-3" />
      {copy.subdomains.backToDirectory}
    </button>
  ) : null;

  const headerRightExtra = (
    <>
      {standalone &&
        (activeApp === "camera" ? (
          <a
            href="https://axiomid.app"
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
        ))}
      {activeApp === "notes" && !standalone && (
        <a
          href="/memory"
          className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-purple-400/30 bg-purple-500/10 px-2 py-1 font-mono text-[10px] text-purple-200 hover:bg-purple-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          {copy.openFullPage}
        </a>
      )}
    </>
  );

  const iframeKey = `${activeApp}-${win.reloadKey}-${iframeReloadKey}`;

  const windowBody = (
    <>
      {(activeTargetUrl || showModeTabs) && (
        <WindowAddressBar
          appId={activeApp}
          reloadTargetKey={inSubdomainPreview ? selectedSubdomain.id : activeApp}
          activeTargetUrl={activeTargetUrl}
          activeEmbeddable={activeEmbeddable}
          showModeTabs={showModeTabs}
          activeTab={activeTab}
          copyUrlLabel={copy.windowChrome.copyUrl}
          copiedLabel={copy.windowChrome.copied}
          reloadFrameLabel={copy.windowChrome.reloadFrame}
          openNewTabLabel={SPLASH_COPY[lang].openNewTab}
          tabLiveLabel={copy.windowChrome.tabLive}
          tabMcpLabel={copy.windowChrome.tabMcp}
          tabHealthLabel={copy.windowChrome.tabHealth}
          onReloadFrame={onBumpFrameKey}
          onSelectTab={onSelectWindowTab}
        />
      )}

      <div
        className={
          hasIframe
            ? "flex-1 min-h-0 flex flex-col overflow-hidden p-2 sm:p-2.5 gap-2"
            : "flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-3 sm:space-y-4"
        }
      >
        {appMcpCallResult && (
          <div
            data-testid="mcp-jsonrpc-output"
            className="rounded-xl border border-cyan-400/30 bg-black/80 p-3 font-mono text-[11px] space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                    appMcpCallResult.ok
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-rose-500/20 text-rose-300"
                  }`}
                >
                  {appMcpCallResult.ok
                    ? `JSON-RPC 2.0 OK (${appMcpCallResult.status})`
                    : `ERR (${appMcpCallResult.status})`}
                </span>
                <span className="text-cyan-300 font-semibold">{appMcpCallResult.toolName}</span>
                <span className="text-white/50">
                  {appMcpCallResult.endpoint} · {appMcpCallResult.latencyMs}ms
                </span>
              </div>
              <button
                type="button"
                onClick={onDismissMcpResult}
                className="rounded border border-white/10 px-2 py-0.5 text-[10px] text-white/60 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                Dismiss
              </button>
            </div>
            <pre className="max-h-40 overflow-x-auto whitespace-pre-wrap break-all text-[10px] text-slate-300">
              {appMcpCallResult.envelope}
            </pre>
          </div>
        )}

        {activeApp === "code" && standalone && activeTab === "mcp" && (
          <>
            <div className="flex flex-wrap gap-1.5">
              {(["help", "status", "truth-check", "evals", "sandbox", "memory", "pai", "clear"] as const).map(
                (preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={terminalRunning}
                    onClick={() => onRunTerminalCommand(preset)}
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
                onRunTerminalCommand(commandInput);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={commandInput}
                onChange={(e) => onSetCommandInput(e.target.value)}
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

        {activeApp === "notes" && activeTab === "mcp" && (
          <>
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-2.5 h-3.5 w-3.5 text-white/55" />
              <input
                type="search"
                value={noteQuery}
                onChange={(e) => onSetNoteQuery(e.target.value)}
                placeholder={copy.notes.searchPlaceholder}
                aria-label={copy.notes.searchPlaceholder}
                className="w-full rounded-xl border border-white/15 bg-black/50 ps-9 pe-3 py-2 font-mono text-xs text-white placeholder:text-white/45 focus:border-purple-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
              />
            </div>

            <form onSubmit={onAddNote} className="rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-2">
              <div className="flex flex-wrap gap-2">
                <select
                  value={newLayer}
                  onChange={(e) => onSetNewLayer(e.target.value as AiNote["layer"])}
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
                  onChange={(e) => onSetNewTitle(e.target.value)}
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
                onChange={(e) => onSetNewContent(e.target.value)}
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
                      onClick={() => onDeleteNote(note.id)}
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

        {activeApp === "gspace" && activeTab === "mcp" && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={syncingGspace}
                  onClick={onSyncGspace}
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
                  onClick={() => onOpenApp("code")}
                  className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 font-mono text-[11px] text-white/80 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <Terminal className="h-3.5 w-3.5" />
                  Harness
                </button>
                <button
                  type="button"
                  onClick={() => onOpenApp("notes")}
                  className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 font-mono text-[11px] text-white/80 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <NotebookPen className="h-3.5 w-3.5" />
                  Memory
                </button>
                <button
                  type="button"
                  onClick={() => onOpenApp("subdomains")}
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
                <div className="mt-1 font-mono text-lg font-bold text-cyan-300 tabular-nums">
                  {gspaceTelemetry.attention !== null ? `${gspaceTelemetry.attention}%` : "—"}
                </div>
              </div>
              <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/5 p-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-white/55">
                  {copy.gspace.consciousnessLabel}
                </div>
                <div className="mt-1 font-mono text-lg font-bold text-emerald-300">
                  {gspaceTelemetry.consciousness ?? (syncingGspace ? copy.gspace.syncing : "—")}
                </div>
              </div>
              <div className="rounded-xl border border-indigo-400/20 bg-indigo-500/5 p-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-white/55">
                  {copy.gspace.peersLabel}
                </div>
                <div className="mt-1 font-mono text-lg font-bold text-indigo-300 tabular-nums">
                  {gspaceTelemetry.activeAgents !== null
                    ? `${gspaceTelemetry.activeAgents} live probes`
                    : "—"}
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

        {activeApp === "subdomains" && (
          <>
            {selectedSubdomain && (
              <div data-testid={`subdomain-live-view-${selectedSubdomain.id}`} className="space-y-3">
                {selectedSubdomain.embeddable ? (
                  <DeferredSubdomainIframe
                    key={subdomainReloadKey}
                    subdomainId={selectedSubdomain.id}
                    src={resolveSubdomainHref(selectedSubdomain.id)}
                    title={selectedSubdomain.locales[lang].name}
                    allow={selectedSubdomain.id === "camera" ? "camera; microphone; clipboard-write" : undefined}
                    openingLabel={SPLASH_COPY[lang].opening}
                    readyHint={SPLASH_COPY[lang].readyHint}
                  />
                ) : (
                  renderSecureLaunchCard({
                    testId: `secure-launch-panel-${selectedSubdomain.id}`,
                    iconId: selectedSubdomain.id,
                    heading: selectedSubdomain.locales[lang].name,
                    subline: `${selectedSubdomain.host} · ${selectedSubdomain.locales[lang].tagline}`,
                    href: resolveSubdomainHref(selectedSubdomain.id),
                    btnLabel: copy.windowChrome.launchSecureBtn,
                    descPrefix: copy.axiomReset.descriptionPrefix,
                    policyCode:
                      selectedSubdomain.id === "reset"
                        ? "X-Frame-Options: SAMEORIGIN"
                        : "X-Frame-Options: DENY / Access",
                    descSuffix: copy.axiomReset.descriptionSuffix,
                  })
                )}
              </div>
            )}
            <div hidden={Boolean(selectedSubdomain)} className={selectedSubdomain ? "hidden" : ""}>
              <SubdomainsExplorerPanel
                session={subdomainsSession}
                lang={lang}
                copy={copy.subdomains}
                probingHealth={probingHealth}
                healthProbes={healthProbes}
                onProbeAll={onProbeSubdomains}
                onOpenApp={onOpenApp}
                onSelectSubdomain={onSelectSubdomain}
              />
            </div>
          </>
        )}

        {activeApp === "camera" && activeTab === "live" && (
          <AiCameraStudioPanel
            lang={lang}
            isMinimized={win.minimized}
            onRunVisionMcp={onRunCameraVisionMcp}
          />
        )}

        {!isCustomCoreApp &&
          activeApp !== "assistant" &&
          activeApp !== "camera" &&
          externalAppUrl &&
          (activeEmbeddable && embedIframeUrl ? (
            <div
              hidden={activeTab !== "live"}
              aria-hidden={activeTab !== "live"}
              className={activeTab === "live" ? "flex flex-1 min-h-0 flex-col gap-2" : "hidden"}
            >
              {activeApp === "gspace" && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-400/25 bg-black/50 px-3 py-2 font-mono text-[11px] shrink-0">
                  <span className={gspaceTelemetry.error ? "text-amber-200" : "text-cyan-200"}>
                    {copy.gspace.attentionLabel}:{" "}
                    <strong className="tabular-nums">
                      {gspaceTelemetry.attention !== null ? `${gspaceTelemetry.attention}%` : "—"}
                    </strong>{" "}
                    · {gspaceTelemetry.consciousness ?? (syncingGspace ? copy.gspace.syncing : "—")}
                  </span>
                  <button
                    type="button"
                    disabled={syncingGspace}
                    onClick={onSyncGspace}
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/20 px-2.5 py-1 text-[10px] font-semibold text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-50"
                  >
                    {syncingGspace ? copy.gspace.syncing : copy.gspace.syncBtn}
                  </button>
                </div>
              )}
              <LiveIframePane
                key={iframeKey}
                appId={activeApp}
                embedIframeUrl={embedIframeUrl}
                title={appSpec.locales[lang].windowTitle}
                appName={appSpec.locales[lang].name}
                appSubtitle={appSpec.locales[lang].subtitle}
                openingLabel={SPLASH_COPY[lang].opening}
                readyHint={SPLASH_COPY[lang].readyHint}
                openNewTabLabel={SPLASH_COPY[lang].openNewTab}
                activeTargetUrl={activeTargetUrl}
                showMcpButton={!isCustomCoreApp}
                onSwitchToMcp={onSwitchToMcpTab}
                registerIframe={registerIframe}
              />
            </div>
          ) : activeTab === "live" ? (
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
          ) : null)}

        {activeTab === "health" && (
          <div data-testid="edge-health-panel" className="space-y-3 [contain:layout_style]">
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
                onClick={() => onRunHealthProbe(activeApp)}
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

        {!isCustomCoreApp && (mcpVisited || activeTab === "mcp") && (
          <McpAppStudioPanel
            appId={activeApp}
            lang={lang}
            visible={activeTab === "mcp"}
            mcpCalling={mcpCalling}
            onInvokeTool={onInvokeMcpTool}
            onSetLanguage={onSetLanguage}
          />
        )}

        {activeApp === "assistant" && (
          <EveAssistantPane
            session={eveSession}
            visible={eveVisible}
            userAiConfig={userAiConfig}
            copy={copy.eve}
            openingLabel={SPLASH_COPY[lang].opening}
            readyHint={SPLASH_COPY[lang].readyHint}
            mcpCalling={mcpCalling}
            reloadKey={win.reloadKey + iframeReloadKey}
            onOpenConnectAi={onOpenConnectAi}
            onReload={onReloadAssistant}
            onInvokeContextGet={onInvokeEveContextGet}
            registerIframe={registerIframe}
          />
        )}
      </div>

      <McpAppBottomToolbar
        appId={activeApp}
        mcpCalling={mcpCalling}
        onInvokeTool={onInvokeMcpTool}
      />
    </>
  );

  if (standalone) {
    return (
      <section
        dir={dir}
        role="region"
        aria-label={title}
        data-testid={`desktop-window-${activeApp}`}
        className="mx-auto flex w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-cyan-400/30 bg-[#0b0d15] shadow-[0_24px_70px_rgba(0,0,0,0.85)]"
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
    <AuraWindowSlot
      appId={activeApp}
      reloadKeyTarget={inSubdomainPreview ? selectedSubdomain.id : activeApp}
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
      onFocusApp={onFocusWindow}
      onCloseApp={onCloseApp}
      onMinimizeApp={onMinimizeWindow}
      onToggleMaximizeApp={onToggleMaximizeWindow}
      onSnapApp={onSnapWindow}
      onCenterApp={onCenterWindow}
      onReloadApp={hasIframe ? onReloadWindow : undefined}
      onPositionApp={onPositionWindow}
      onSizeApp={onSizeWindow}
    >
      {windowBody}
    </AuraWindowSlot>
  );
});

interface AuraWindowSlotProps
  extends Omit<
    AuraAppWindowProps,
    | "appId"
    | "onFocus"
    | "onClose"
    | "onMinimize"
    | "onToggleMaximize"
    | "onSplitLeft"
    | "onSplitRight"
    | "onCenter"
    | "onReload"
    | "onPositionChange"
    | "onSizeChange"
  > {
  appId: DesktopAppId;
  reloadKeyTarget: string;
  onFocusApp: (id: DesktopAppId) => void;
  onCloseApp: (id: DesktopAppId) => void;
  onMinimizeApp: (id: DesktopAppId) => void;
  onToggleMaximizeApp: (id: DesktopAppId) => void;
  onSnapApp: (id: DesktopAppId, side: "split-left" | "split-right") => void;
  onCenterApp: (id: DesktopAppId) => void;
  onReloadApp?: (id: DesktopAppId, targetKey: string) => void;
  onPositionApp: (id: DesktopAppId, x: number, y: number) => void;
  onSizeApp: (id: DesktopAppId, width: number, height: number) => void;
}

const AuraWindowSlot = memo(function AuraWindowSlot({
  appId,
  reloadKeyTarget,
  onFocusApp,
  onCloseApp,
  onMinimizeApp,
  onToggleMaximizeApp,
  onSnapApp,
  onCenterApp,
  onReloadApp,
  onPositionApp,
  onSizeApp,
  ...rest
}: AuraWindowSlotProps) {
  const handleFocus = useCallback(() => onFocusApp(appId), [appId, onFocusApp]);
  const handleClose = useCallback(() => onCloseApp(appId), [appId, onCloseApp]);
  const handleMinimize = useCallback(() => onMinimizeApp(appId), [appId, onMinimizeApp]);
  const handleToggleMaximize = useCallback(
    () => onToggleMaximizeApp(appId),
    [appId, onToggleMaximizeApp],
  );
  const handleSplitLeft = useCallback(() => onSnapApp(appId, "split-left"), [appId, onSnapApp]);
  const handleSplitRight = useCallback(() => onSnapApp(appId, "split-right"), [appId, onSnapApp]);
  const handleCenter = useCallback(() => onCenterApp(appId), [appId, onCenterApp]);
  const handleReload = useCallback(() => {
    onReloadApp?.(appId, reloadKeyTarget);
  }, [appId, onReloadApp, reloadKeyTarget]);
  const handlePositionChange = useCallback(
    (x: number, y: number) => onPositionApp(appId, x, y),
    [appId, onPositionApp],
  );
  const handleSizeChange = useCallback(
    (w: number, h: number) => onSizeApp(appId, w, h),
    [appId, onSizeApp],
  );

  return (
    <AuraAppWindow
      {...rest}
      appId={appId}
      onFocus={handleFocus}
      onClose={handleClose}
      onMinimize={handleMinimize}
      onToggleMaximize={handleToggleMaximize}
      onSplitLeft={handleSplitLeft}
      onSplitRight={handleSplitRight}
      onCenter={handleCenter}
      onReload={onReloadApp ? handleReload : undefined}
      onPositionChange={handlePositionChange}
      onSizeChange={handleSizeChange}
    />
  );
});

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
  const [mcpVisitedApps, setMcpVisitedApps] = useState<Partial<Record<DesktopAppId, boolean>>>({});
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

  // Notes state (hydrated post-mount to prevent SSR localStorage mismatch)
  const [notes, setNotes] = useState<AiNote[]>([]);
  const [noteQuery, setNoteQuery] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [newLayer, setNewLayer] = useState<AiNote["layer"]>("L3");

  // Manager-owned session stores preserve filters, chat history, and in-flight responses across standalone app switches without parent re-renders
  const [subdomainsSession] = useState(createSubdomainsSession);
  const [eveSession] = useState(createEveSession);

  // Subdomains inline preview selection
  const [selectedSubdomain, setSelectedSubdomain] = useState<SubdomainEntry | null>(null);

  // Edge health & directory probe state (scoped per appId)
  const [probingHealth, setProbingHealth] = useState(false);
  const [healthProbesByApp, setHealthProbesByApp] = useState<Partial<Record<DesktopAppId, ProbeEntry[]>>>({});

  // Gspace GWT telemetry state (zero mock defaults)
  const [syncingGspace, setSyncingGspace] = useState(false);
  const [gspaceTelemetry, setGspaceTelemetry] = useState<{
    attention: number | null;
    consciousness: string | null;
    activeAgents: number | null;
    error: boolean;
  }>({ attention: null, consciousness: null, activeAgents: null, error: false });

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
  const [userAiConfig, setUserAiConfig] = useState<UserAIConfig | null>(null);
  const [connectAiOpen, setConnectAiOpen] = useState(false);

  useEffect(() => {
    const sync = () => setUserAiConfig(getUserAIConfig());
    queueMicrotask(() => {
      setNotes(loadNotes());
      sync();
    });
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
      setMcpVisitedApps((prev) => {
        if (!prev[id]) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
      if (standalone) {
        setStandaloneApp(null);
      } else {
        auraCtx?.closeWindow(id);
      }
    },
    [auraCtx, standalone],
  );

  const bumpFrameKey = useCallback((key: string) => {
    setIframeReloadKeys((prev) => ({ ...prev, [key]: (prev[key] ?? 0) + 1 }));
  }, []);

  const handleReloadAssistant = useCallback(() => {
    bumpFrameKey("assistant");
  }, [bumpFrameKey]);

  const handleSwitchToMcpTab = useCallback((id: DesktopAppId) => {
    setMcpVisitedApps((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
    setAppTabs((prev) => ({ ...prev, [id]: "mcp" }));
  }, []);

  const handleSelectWindowTab = useCallback((id: DesktopAppId, tab: WindowTab) => {
    if (tab === "mcp") {
      setMcpVisitedApps((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
    }
    setAppTabs((prev) => (prev[id] === tab ? prev : { ...prev, [id]: tab }));
  }, []);

  const handleFocusWindow = useCallback(
    (id: DesktopAppId) => {
      auraCtx?.focusWindow(id);
    },
    [auraCtx],
  );
  const handleMinimizeWindow = useCallback(
    (id: DesktopAppId) => {
      auraCtx?.minimizeWindow(id);
    },
    [auraCtx],
  );
  const handleToggleMaximizeWindow = useCallback(
    (id: DesktopAppId) => {
      auraCtx?.toggleMaximize(id);
    },
    [auraCtx],
  );
  const handleSnapWindow = useCallback(
    (id: DesktopAppId, side: "split-left" | "split-right") => {
      auraCtx?.snapWindow(id, side);
    },
    [auraCtx],
  );
  const handleCenterWindow = useCallback(
    (id: DesktopAppId) => {
      auraCtx?.centerWindow(id);
    },
    [auraCtx],
  );
  const handleReloadWindow = useCallback(
    (id: DesktopAppId, targetKey: string) => {
      auraCtx?.reloadWindow(id);
      bumpFrameKey(targetKey);
    },
    [auraCtx, bumpFrameKey],
  );
  const handlePositionWindow = useCallback(
    (id: DesktopAppId, x: number, y: number) => {
      auraCtx?.updateWindowPosition(id, x, y);
    },
    [auraCtx],
  );
  const handleSizeWindow = useCallback(
    (id: DesktopAppId, width: number, height: number) => {
      auraCtx?.updateWindowSize(id, width, height);
    },
    [auraCtx],
  );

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
            text: "Available commands: help, status, truth-check, evals, sandbox, memory, pai, gspace, clear",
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

      if (cmd === "agents" || cmd === "pai") {
        openApp("assistant");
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

  const hasNotesWindow = standalone
    ? standaloneApp === "notes"
    : Boolean(auraCtx?.windows.some((w) => w.id === "notes" && !w.minimized));

  useEffect(() => {
    if (!hasNotesWindow) return;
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
  }, [hasNotesWindow]);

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

  const syncGspaceTelemetry = useCallback(async () => {
    setSyncingGspace(true);
    try {
      const res = await fetch("/api/telemetry", { cache: "no-store" });
      if (!res.ok) {
        setGspaceTelemetry({
          attention: null,
          consciousness: "UNAVAILABLE",
          activeAgents: null,
          error: true,
        });
        return;
      }
      const data = (await res.json()) as {
        globalWorkspace?: {
          attention?: number;
          consciousness?: string;
          activeAgents?: number;
        };
      };
      setGspaceTelemetry({
        attention:
          typeof data?.globalWorkspace?.attention === "number"
            ? data.globalWorkspace.attention
            : null,
        consciousness:
          typeof data?.globalWorkspace?.consciousness === "string"
            ? data.globalWorkspace.consciousness
            : null,
        activeAgents:
          typeof data?.globalWorkspace?.activeAgents === "number"
            ? data.globalWorkspace.activeAgents
            : null,
        error: false,
      });
    } catch {
      setGspaceTelemetry({
        attention: null,
        consciousness: "UNAVAILABLE",
        activeAgents: null,
        error: true,
      });
    } finally {
      setSyncingGspace(false);
    }
  }, []);

  const hasVisibleGspaceWindow = standalone
    ? standaloneApp === "gspace"
    : Boolean(auraCtx?.windows.some((w) => w.id === "gspace" && !w.minimized));

  useEffect(() => {
    if (!hasVisibleGspaceWindow || process.env.NODE_ENV === "test") return;
    const id = setTimeout(() => {
      void syncGspaceTelemetry();
    }, 180);
    return () => clearTimeout(id);
  }, [hasVisibleGspaceWindow, syncGspaceTelemetry]);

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

  const handleOpenConnectAi = useCallback(() => {
    setConnectAiOpen(true);
  }, []);

  const handleProbeSubdomains = useCallback(() => {
    void runHealthProbe("subdomains");
  }, [runHealthProbe]);

  const handleInvokeEveContextGet = useCallback(() => {
    void invokeMcpTool("assistant", "context_get", "https://mcp.axiomid.app/mcp", {
      prompt: "Synthesize AuraOS MCP ecosystem status",
      agent: "eve-pai-agent",
      domain: "pai.axiomid.app",
    });
  }, [invokeMcpTool]);

  const handleRunCameraVisionMcp = useCallback(
    (args: Record<string, string | number | boolean>) => {
      void invokeMcpTool("camera", "camera_vision_capture", "/mcp.json", args);
    },
    [invokeMcpTool],
  );

  const handleDismissMcpResult = useCallback(() => {
    setMcpCallResult(null);
  }, []);

  const handleSyncGspace = useCallback(() => {
    void syncGspaceTelemetry();
  }, [syncGspaceTelemetry]);

  const handleRunHealthProbeForWindow = useCallback(
    (appId: DesktopAppId) => {
      void runHealthProbe(appId);
    },
    [runHealthProbe],
  );

  const handleRunTerminalForWindow = useCallback(
    (cmd: string) => {
      void runTerminalCommand(cmd);
    },
    [runTerminalCommand],
  );

  const handleInvokeMcpForWindow = useCallback(
    (
      appId: DesktopAppId,
      toolName: string,
      endpoint: string,
      sampleArgs: Record<string, string | number | boolean>,
    ) => {
      void invokeMcpTool(appId, toolName, endpoint, sampleArgs);
    },
    [invokeMcpTool],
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

  const renderWindowItem = (win: AuraWindowState) => {
    const activeApp = win.id;
    const isActive = standalone ? true : auraCtx?.activeWindowId === activeApp && !win.minimized;
    const activeTab: WindowTab = appTabs[activeApp] ?? getDefaultWindowTab(activeApp);
    const appSelectedSubdomain = activeApp === "subdomains" ? selectedSubdomain : null;
    const subdomainReloadKey =
      appSelectedSubdomain ? (iframeReloadKeys[appSelectedSubdomain.id] ?? 0) : 0;

    return (
      <DesktopWindowItem
        key={activeApp}
        win={win}
        standalone={standalone}
        isActive={isActive}
        lang={lang}
        dir={dir}
        activeTab={activeTab}
        mcpVisited={Boolean(mcpVisitedApps[activeApp])}
        iframeReloadKey={iframeReloadKeys[activeApp] ?? 0}
        subdomainReloadKey={subdomainReloadKey}
        mcpCalling={mcpCalling}
        appMcpCallResult={mcpCallResult?.appId === activeApp ? mcpCallResult : null}
        healthProbes={healthProbesByApp[activeApp] ?? EMPTY_PROBES}
        probingHealth={probingHealth}
        selectedSubdomain={appSelectedSubdomain}
        subdomainsSession={subdomainsSession}
        eveSession={eveSession}
        userAiConfig={activeApp === "assistant" ? userAiConfig : null}
        syncingGspace={activeApp === "gspace" ? syncingGspace : false}
        gspaceTelemetry={activeApp === "gspace" ? gspaceTelemetry : EMPTY_GSPACE_TELEMETRY}
        commandInput={activeApp === "code" && standalone ? commandInput : ""}
        terminalRunning={activeApp === "code" && standalone ? terminalRunning : false}
        terminalLines={activeApp === "code" && standalone ? terminalLines : EMPTY_TERMINAL_LINES}
        filteredNotes={activeApp === "notes" ? filteredNotes : EMPTY_FILTERED_NOTES}
        noteQuery={activeApp === "notes" ? noteQuery : ""}
        newTitle={activeApp === "notes" ? newTitle : ""}
        newContent={activeApp === "notes" ? newContent : ""}
        newLayer={activeApp === "notes" ? newLayer : "L3"}
        registerIframe={auraCtx?.registerIframe}
        onDismissMcpResult={handleDismissMcpResult}
        onSelectSubdomain={setSelectedSubdomain}
        onProbeSubdomains={handleProbeSubdomains}
        onRunHealthProbe={handleRunHealthProbeForWindow}
        onInvokeMcpTool={handleInvokeMcpForWindow}
        onOpenApp={openApp}
        onCloseApp={closeApp}
        onFocusWindow={handleFocusWindow}
        onMinimizeWindow={handleMinimizeWindow}
        onToggleMaximizeWindow={handleToggleMaximizeWindow}
        onSnapWindow={handleSnapWindow}
        onCenterWindow={handleCenterWindow}
        onReloadWindow={handleReloadWindow}
        onPositionWindow={handlePositionWindow}
        onSizeWindow={handleSizeWindow}
        onBumpFrameKey={bumpFrameKey}
        onSelectWindowTab={handleSelectWindowTab}
        onSwitchToMcpTab={handleSwitchToMcpTab}
        onReloadAssistant={handleReloadAssistant}
        onOpenConnectAi={handleOpenConnectAi}
        onInvokeEveContextGet={handleInvokeEveContextGet}
        onRunCameraVisionMcp={handleRunCameraVisionMcp}
        onSyncGspace={handleSyncGspace}
        onSetCommandInput={setCommandInput}
        onRunTerminalCommand={handleRunTerminalForWindow}
        onSetNoteQuery={setNoteQuery}
        onSetNewLayer={setNewLayer}
        onSetNewTitle={setNewTitle}
        onSetNewContent={setNewContent}
        onAddNote={handleAddNote}
        onDeleteNote={handleDeleteNote}
        onSetLanguage={setLanguage}
      />
    );
  };

  if (standalone) {
    return renderWindowItem(windowsToRender[0]);
  }

  return (
    <>
      <div
        data-testid="aura-window-stage"
        className="fixed inset-x-0 top-11 bottom-[calc(4rem+env(safe-area-inset-bottom))] pointer-events-none z-30 [contain:layout_style]"
      >
        {windowsToRender.map((win) => renderWindowItem(win))}
      </div>
      {connectAiOpen && (
        <ConnectUserAIModal
          open={connectAiOpen}
          onClose={() => setConnectAiOpen(false)}
          onConnected={(cfg) => {
            setUserAiConfig(cfg);
            eveSession.clearRateLimit();
            if (cfg) setConnectAiOpen(false);
          }}
        />
      )}
    </>
  );
}
