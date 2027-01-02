import type { Language } from "@/app/context/language-context";

export type DesktopAppId =
  | "gspace"
  | "notes"
  | "skills"
  | "mcp"
  | "subdomains"
  | "settings"
  | "code"
  | "files"
  | "assistant"
  | "camera"
  | "trading"
  | "agency"
  | "stayx";

export type EcosystemProviderId = "vercel" | "cloudflare" | "pi-network" | "google";

export interface EcosystemProviderMeta {
  id: EcosystemProviderId;
  badge: string;
  shortBadge: string;
  stackLabel: string;
  accentText: string;
  accentBorder: string;
  accentBg: string;
}

export const ECOSYSTEM_PROVIDERS: Record<EcosystemProviderId, EcosystemProviderMeta> = {
  vercel: {
    id: "vercel",
    badge: "▲ Vercel Cloud",
    shortBadge: "▲ Vercel",
    stackLabel: "Next.js 16 · AI SDK · Fluid Compute · Sandbox",
    accentText: "text-cyan-200",
    accentBorder: "border-cyan-400/35",
    accentBg: "bg-cyan-500/15",
  },
  cloudflare: {
    id: "cloudflare",
    badge: "☁ Cloudflare Edge",
    shortBadge: "☁ Cloudflare",
    stackLabel: "Workers · Durable Objects · D1 · R2 · Vectorize",
    accentText: "text-amber-200",
    accentBorder: "border-amber-400/35",
    accentBg: "bg-amber-500/15",
  },
  "pi-network": {
    id: "pi-network",
    badge: "π Pi Network",
    shortBadge: "π Pi Network",
    stackLabel: "Pi KYC · Pi Wallet Escrow · x402 · W3C DID",
    accentText: "text-purple-200",
    accentBorder: "border-purple-400/35",
    accentBg: "bg-purple-500/15",
  },
  google: {
    id: "google",
    badge: "✦ Google AI",
    shortBadge: "✦ Google",
    stackLabel: "Gemini 2.5 · ADK · A2A Protocol · Cloud Run",
    accentText: "text-emerald-200",
    accentBorder: "border-emerald-400/35",
    accentBg: "bg-emerald-500/15",
  },
};

export interface McpToolAction {
  id: string;
  toolName: string;
  endpoint: string;
  sampleArgs: Record<string, string | number | boolean>;
  label: Record<Language, string>;
  description: Record<Language, string>;
}

export interface McpAppModuleCard {
  code: string;
  provider: EcosystemProviderId;
  metric: string;
  title: Record<Language, string>;
  detail: Record<Language, string>;
}

export interface McpAppSpec {
  id: DesktopAppId;
  href: string;
  isExternal?: boolean;
  embeddable?: boolean;
  primaryEcosystem: EcosystemProviderId;
  secondaryEcosystem: EcosystemProviderId;
  mcpServer: string;
  mcpTool: string;
  defaultEndpoint: string;
  defaultArgs: Record<string, string | number | boolean>;
  locales: Record<
    Language,
    {
      name: string;
      windowTitle: string;
      subtitle: string;
      mcpSummary: string;
    }
  >;
  actions: readonly McpToolAction[];
  modules: readonly McpAppModuleCard[];
}

export const PAI_AGENT_URL = "https://pai.axiomid.app";
export const EVE_ASSISTANT_URL = PAI_AGENT_URL;
export const AI_CAMERA_SUBDOMAIN_URL = "https://camera.axiomid.app";
export const AI_CAMERA_URL = AI_CAMERA_SUBDOMAIN_URL;
export const NANO_BANANA_TEMPLATE_URL = "https://nano-banana-cam-20b129f6b2088fb9.v0.build/";
export const AI_TRADING_URL = "/trade";
export const AI_AGENCY_URL = "https://agency.axiomid.app/";
export const ALPHA_TRAVEL_APP_URL = "/alpha-travel";
export const STAYX_APP_URL = ALPHA_TRAVEL_APP_URL;

export const DESKTOP_APP_IDS: readonly DesktopAppId[] = [
  "gspace",
  "notes",
  "skills",
  "mcp",
  "subdomains",
  "settings",
  "code",
  "files",
  "assistant",
  "camera",
  "trading",
  "agency",
  "stayx",
] as const;

export const MCP_APPS_CATALOG: Record<DesktopAppId, McpAppSpec> = {
  gspace: {
    id: "gspace",
    href: "https://gspace.axiomid.app",
    isExternal: true,
    primaryEcosystem: "vercel",
    secondaryEcosystem: "cloudflare",
    mcpServer: "mcp://pai-gspace/gwt",
    mcpTool: "gwt_telemetry_sync",
    defaultEndpoint: "/api/telemetry",
    defaultArgs: { layers: 7, includeProbes: true },
    locales: {
      en: {
        name: "PAI Gspace",
        windowTitle: "PAI Gspace — Global Workspace MCP Console",
        subtitle: "Vercel Edge Runtime + Cloudflare Workers Mesh · gspace.axiomid.app",
        mcpSummary: "Broadcasts real-time Global Workspace Theory (GWT) consciousness state and live edge probe latency telemetry.",
      },
      ar: {
        name: "مساحة باي",
        windowTitle: "مساحة باي — Gspace · منصة الوعي الجمعي MCP",
        subtitle: "Vercel Edge + شبكة Cloudflare Workers · gspace.axiomid.app",
        mcpSummary: "بث حالة الوعي الجمعي (GWT) والقياس الحي لزمن الاستجابة عبر فحوصات الحافة الحقيقية.",
      },
      zh: {
        name: "PAI 工作区",
        windowTitle: "PAI Gspace — 全局工作区 MCP 控制台",
        subtitle: "Vercel 边缘运行时 + Cloudflare 网格 · gspace.axiomid.app",
        mcpSummary: "实时广播全局工作空间理论 (GWT) 意识状态与真实边缘探针延迟遥测。",
      },
      hi: {
        name: "PAI Gspace",
        windowTitle: "PAI Gspace — ग्लोबल वर्कस्पेस MCP कंसोल",
        subtitle: "Vercel Edge + Cloudflare Workers मेश · gspace.axiomid.app",
        mcpSummary: "रीयल-टाइम ग्लोबल वर्कस्पेस थ्योरी (GWT) चेतना स्थिति और लाइव एज प्रोब टेलीमेट्री।",
      },
    },
    actions: [
      {
        id: "gwt-pulse",
        toolName: "gwt_telemetry_sync",
        endpoint: "/api/telemetry",
        sampleArgs: { stream: "centerboard", format: "gwt-v3" },
        label: { en: "Run GWT Pulse", ar: "نبضة الوعي GWT", zh: "运行 GWT 脉冲", hi: "GWT पल्स चलाएं" },
        description: {
          en: "Query live Global Workspace attention & consciousness bus",
          ar: "استعلام ناقل الانتباه والوعي الجمعي الحي",
          zh: "查询实时全局工作空间注意力与意识总线",
          hi: "लाइव ग्लोबल वर्कस्पेस अटेंशन और चेतना बस जांचें",
        },
      },
    ],
    modules: [
      {
        code: "VERCEL-EDGE",
        provider: "vercel",
        metric: "Next.js 16 Edge",
        title: { en: "Vercel Edge Telemetry Aggregator", ar: "مجمّع قياسات Vercel Edge", zh: "Vercel 边缘遥测聚合器", hi: "Vercel एज टेलीमेट्री एग्रीगेटर" },
        detail: {
          en: "Low-latency edge probes across skills, earn, aip, memory, and ppp.",
          ar: "فحوصات حافة فائقة السرعة عبر المهارات والكسب والأمان والذاكرة.",
          zh: "跨 skills、earn、aip、memory 与 ppp 的低延迟边缘探针。",
          hi: "skills, earn, aip, memory और ppp पर लो-लेटेंसी एज प्रोब्स।",
        },
      },
      {
        code: "CF-MESH",
        provider: "cloudflare",
        metric: "Live Edge Probes",
        title: { en: "Cloudflare Global Constellation", ar: "كوكبة Cloudflare العالمية", zh: "Cloudflare 全球协议星座", hi: "Cloudflare ग्लोबल तारामंडल" },
        detail: {
          en: "Unified 7-layer broadcast mesh probing live *.axiomid.app services with zero mock data.",
          ar: "شبكة بث موحدة من 7 طبقات تفحص خدمات *.axiomid.app الحية بدون بيانات وهمية.",
          zh: "统一 7 层广播网格，零模拟数据实时探测 *.axiomid.app 服务。",
          hi: "शून्य मॉक डेटा के साथ *.axiomid.app सेवाओं की जांच करने वाला 7-लेयर मेश।",
        },
      },
    ],
  },

  notes: {
    id: "notes",
    href: "https://memory.axiomid.app",
    primaryEcosystem: "cloudflare",
    secondaryEcosystem: "google",
    mcpServer: "mcp://pai-memory/wikigraph",
    mcpTool: "memory_recall",
    defaultEndpoint: "/llms.txt",
    defaultArgs: { query: "7-layer bitemporal memory graph", layer: "L5" },
    locales: {
      en: {
        name: "AI Notes",
        windowTitle: "AI Notes — 7-Layer Memory MCP Engine",
        subtitle: "Cloudflare D1 + Vectorize + Durable Objects · memory.axiomid.app",
        mcpSummary: "Persists and recalls bitemporal notes across L1 Episodic through L7 TrustChain memory layers.",
      },
      ar: {
        name: "ملاحظات الذكاء الاصطناعي",
        windowTitle: "ملاحظات الذكاء الاصطناعي — محرك ذاكرة MCP ذو 7 طبقات",
        subtitle: "Cloudflare D1 + Vectorize + Durable Objects · memory.axiomid.app",
        mcpSummary: "حفظ واسترجاع الملاحظات ثنائية الزمن عبر طبقات الذاكرة السبع L1–L7.",
      },
      zh: {
        name: "AI 笔记",
        windowTitle: "AI 笔记 — 7 层记忆 MCP 引擎",
        subtitle: "Cloudflare D1 + Vectorize + Durable Objects · memory.axiomid.app",
        mcpSummary: "在 L1 情景记忆至 L7 信任链记忆层之间持久化并检索双时态笔记。",
      },
      hi: {
        name: "AI नोट्स",
        windowTitle: "AI नोट्स — 7-लेयर मेमोरी MCP इंजन",
        subtitle: "Cloudflare D1 + Vectorize + Durable Objects · memory.axiomid.app",
        mcpSummary: "L1 से L7 मेमोरी लेयर्स में बायटेम्पोरल नोट्स सहेजें और रिकॉल करें।",
      },
    },
    actions: [
      {
        id: "recall-context",
        toolName: "memory_recall",
        endpoint: "/llms.txt",
        sampleArgs: { query: "SOUL Protocol & 7-Layer WikiGraph", topK: 5 },
        label: { en: "Execute memory_recall", ar: "تنفيذ memory_recall", zh: "执行 memory_recall", hi: "memory_recall चलाएं" },
        description: {
          en: "Run MCP bitemporal recall against the active knowledge index",
          ar: "تشغيل استرجاع الذاكرة ثنائي الزمن عبر فهرس المعرفة",
          zh: "对活跃知识索引执行 MCP 双时态语义检索",
          hi: "सक्रिय नॉलेज इंडेक्स पर MCP बायटेम्पोरल रिकॉल चलाएं",
        },
      },
    ],
    modules: [
      {
        code: "CF-VECTORIZE",
        provider: "cloudflare",
        metric: "L1–L7 WikiGraph",
        title: { en: "Cloudflare D1 & Vectorize Store", ar: "مخزن Cloudflare D1 و Vectorize", zh: "Cloudflare D1 与 Vectorize 存储", hi: "Cloudflare D1 और Vectorize स्टोर" },
        detail: {
          en: "Edge SQL + vector embeddings with Durable Object session consistency.",
          ar: "قاعدة بيانات طرفية وتضمينات متجهة مع اتساق الكائنات الدائمة.",
          zh: "兼具边缘 SQL、向量嵌入与 Durable Object 会话一致性。",
          hi: "Durable Object सत्र स्थिरता के साथ एज SQL और वेक्टर एम्बेडिंग।",
        },
      },
      {
        code: "MATRYOSHKA",
        provider: "google",
        metric: "64d → 768d",
        title: { en: "Matryoshka Adaptive Embeddings", ar: "تضمينات Matryoshka التكيفية", zh: "Matryoshka 自适应嵌套向量", hi: "Matryoshka एडेप्टिव एम्बेडिंग" },
        detail: {
          en: "Coarse-to-fine semantic reranking for O(1) context window efficiency.",
          ar: "ترتيب دلالي متدرج لكفاءة نافذة السياق بزمن O(1).",
          zh: "从粗到细的语义重排序，实现 O(1) 上下文窗口效率。",
          hi: "O(1) संदर्भ दक्षता के लिए सेमांटिक रीरैंकिंग।",
        },
      },
    ],
  },

  skills: {
    id: "skills",
    href: "https://skills.axiomid.app",
    isExternal: true,
    primaryEcosystem: "pi-network",
    secondaryEcosystem: "cloudflare",
    mcpServer: "mcp://pai-skills/registry",
    mcpTool: "pi_kyc_verify",
    defaultEndpoint: "/mcp.json",
    defaultArgs: { skill: "pi_kyc_verify", tier: "SOVEREIGN" },
    locales: {
      en: {
        name: "PAI Skills",
        windowTitle: "PAI Skills — Agentic MCP Skills Registry",
        subtitle: "Pi Network x402 + Cloudflare Workers · skills.axiomid.app",
        mcpSummary: "Mount and invoke sovereign SKILL.md capabilities with Pi fuel metering and x402 manifest verification.",
      },
      ar: {
        name: "متجر المهارات",
        windowTitle: "متجر المهارات — سجل مهارات الوكلاء MCP",
        subtitle: "Pi Network x402 + Cloudflare Workers · skills.axiomid.app",
        mcpSummary: "تثبيت واستدعاء مهارات الوكلاء السيادية مع قياس وقود Pi والتحقق من قوائم x402.",
      },
      zh: {
        name: "PAI 技能库",
        windowTitle: "PAI 技能库 — 智能体 MCP 技能注册中心",
        subtitle: "Pi Network x402 + Cloudflare Workers · skills.axiomid.app",
        mcpSummary: "挂载并调用支持 Pi 燃料计费与 x402 清单校验的主权 SKILL.md 技能。",
      },
      hi: {
        name: "PAI स्किल्स",
        windowTitle: "PAI स्किल्स — एजेंटिक MCP स्किल्स रजिस्ट्री",
        subtitle: "Pi Network x402 + Cloudflare Workers · skills.axiomid.app",
        mcpSummary: "Pi फ़्यूल मीटरिंग और x402 मैनिफेस्ट सत्यापन के साथ एजेंट स्किल्स चलाएं।",
      },
    },
    actions: [
      {
        id: "skill-kyc",
        toolName: "pi_kyc_verify",
        endpoint: "/mcp.json",
        sampleArgs: { uid: "pioneer-kyc-710", level: "full_kyc" },
        label: { en: "Call pi_kyc_verify", ar: "استدعاء pi_kyc_verify", zh: "调用 pi_kyc_verify", hi: "pi_kyc_verify कॉल करें" },
        description: {
          en: "Verify Pioneer KYC UID proof via MCP tool call (0.01 PI fuel)",
          ar: "التحقق من إثبات KYC لرائد Pi عبر أداة MCP (0.01 PI)",
          zh: "通过 MCP 工具调用验证 Pioneer KYC 证明 (0.01 PI 燃料)",
          hi: "MCP टूल कॉल द्वारा Pioneer KYC UID सत्यापित करें (0.01 PI)",
        },
      },
      {
        id: "skill-llms",
        toolName: "skills_catalog_list",
        endpoint: "/llms.txt",
        sampleArgs: { tier: "SOVEREIGN", format: "skill-md" },
        label: { en: "Fetch SKILL.md Index", ar: "جلب فهرس SKILL.md", zh: "获取 SKILL.md 索引", hi: "SKILL.md इंडेक्स लाएं" },
        description: {
          en: "Inspect machine-readable skill discovery index",
          ar: "فحص فهرس اكتشاف المهارات المقروء آلياً",
          zh: "检查机器可读的技能发现索引",
          hi: "मशीन-पठनीय स्किल डिस्कवरी इंडेक्स जांचें",
        },
      },
    ],
    modules: [
      {
        code: "X402-PI",
        provider: "pi-network",
        metric: "0.01 PI / call",
        title: { en: "Pi x402 Gated Skill Manifests", ar: "قوائم مهارات Pi x402", zh: "Pi x402 门控技能清单", hi: "Pi x402 स्किल मैनिफेस्ट" },
        detail: {
          en: "Per-turn Pi fuel caps protect users from runaway autonomous agent spend.",
          ar: "حدود استهلاك وقود Pi لكل دورة تحمي المستخدم من الإنفاق غير المنضبط.",
          zh: "每轮 Pi 燃料上限保护用户免受智能体失控消耗。",
          hi: "प्रति-टर्न Pi फ़्यूल कैप उपयोगकर्ताओं को अतिरिक्त खर्च से बचाता है।",
        },
      },
      {
        code: "CF-EDGE-KV",
        provider: "cloudflare",
        metric: "Global KV Cache",
        title: { en: "Cloudflare Edge Skill Router", ar: "موجّه مهارات Cloudflare الطرفي", zh: "Cloudflare 边缘技能路由器", hi: "Cloudflare एज स्किल राउटर" },
        detail: {
          en: "Serves SKILL.md prefaces and JSON schemas from 300+ edge locations.",
          ar: "تقديم ملفات SKILL.md ومخططات JSON من أكثر من 300 موقع حافة.",
          zh: "从全球 300+ 边缘节点分发 SKILL.md 规范与 JSON 模式。",
          hi: "300+ एज लोकेशंस से SKILL.md और JSON स्कीमा प्रदान करता है।",
        },
      },
    ],
  },

  mcp: {
    id: "mcp",
    href: "https://mcp.axiomid.app",
    isExternal: true,
    primaryEcosystem: "cloudflare",
    secondaryEcosystem: "google",
    mcpServer: "mcp://pai-mcp/al-mizan",
    mcpTool: "mcp_discover_tools",
    defaultEndpoint: "/mcp.json",
    defaultArgs: { jsonrpc: "2.0", method: "tools/list" },
    locales: {
      en: {
        name: "MCP Gateway",
        windowTitle: "MCP Gateway — Al-Mizan JSON-RPC 2.0 Inspector",
        subtitle: "Cloudflare Durable Objects + Google A2A Bridge · mcp.axiomid.app",
        mcpSummary: "Live Model Context Protocol router inspecting JSON-RPC 2.0 tool schemas, fuel rates, and transport health.",
      },
      ar: {
        name: "بوابة MCP",
        windowTitle: "بوابة MCP — مفتش الميزان لبروتوكول JSON-RPC 2.0",
        subtitle: "Cloudflare Durable Objects + جسر Google A2A · mcp.axiomid.app",
        mcpSummary: "موجّه بروتوكول سياق النموذج الحي لفحص مخططات الأدوات ورسائل JSON-RPC 2.0.",
      },
      zh: {
        name: "MCP 网关",
        windowTitle: "MCP 网关 — Al-Mizan JSON-RPC 2.0 调试器",
        subtitle: "Cloudflare Durable Objects + Google A2A 桥接 · mcp.axiomid.app",
        mcpSummary: "实时模型上下文协议路由器，检查 JSON-RPC 2.0 工具模式、燃料费率与传输健康度。",
      },
      hi: {
        name: "MCP गेटवे",
        windowTitle: "MCP गेटवे — Al-Mizan JSON-RPC 2.0 इंस्पेक्टर",
        subtitle: "Cloudflare Durable Objects + Google A2A ब्रिज · mcp.axiomid.app",
        mcpSummary: "JSON-RPC 2.0 टूल स्कीमा और ट्रांसपोर्ट स्वास्थ्य की जांच करने वाला लाइव MCP राउटर।",
      },
    },
    actions: [
      {
        id: "mcp-tools-list",
        toolName: "mcp_discover_tools",
        endpoint: "/mcp.json",
        sampleArgs: { jsonrpc: "2.0", method: "tools/list", id: 1 },
        label: { en: "JSON-RPC tools/list", ar: "طلب tools/list", zh: "调用 tools/list", hi: "tools/list चलाएं" },
        description: {
          en: "Fetch canonical /mcp.json server & tool definitions",
          ar: "جلب تعريفات خوادم وأدوات /mcp.json القياسية",
          zh: "获取标准 /mcp.json 服务器与工具定义",
          hi: "प्रामाणिक /mcp.json सर्वर और टूल परिभाषाएं प्राप्त करें",
        },
      },
      {
        id: "mcp-context-get",
        toolName: "context_get",
        endpoint: "/agent.json",
        sampleArgs: { session: "aura-os-desktop", includeEcosystems: true },
        label: { en: "Call context_get", ar: "استدعاء context_get", zh: "调用 context_get", hi: "context_get कॉल करें" },
        description: {
          en: "Fetch Context-as-a-Service (CaaS) session payload",
          ar: "جلب سياق الجلسة الفوري (CaaS) للوكيل",
          zh: "获取上下文即服务 (CaaS) 会话载荷",
          hi: "Context-as-a-Service (CaaS) सत्र पेलोड प्राप्त करें",
        },
      },
      {
        id: "mcp-pi-developers-interop",
        toolName: "pi_developers_mcp_status",
        endpoint: "/mcp.json",
        sampleArgs: { server: "pi-developers", url: "https://developers.minepi.com/mcp" },
        label: {
          en: "Pi Developers MCP",
          ar: "خادم Pi MCP الرسمي",
          zh: "Pi 官方开发者 MCP",
          hi: "Pi डेवलपर्स MCP",
        },
        description: {
          en: "Inspect official developers.minepi.com/mcp OAuth 2.1 PKCE interop for *.axiomid.app",
          ar: "فحص توافق خادم developers.minepi.com/mcp الرسمي ومصادقة OAuth 2.1 لإدارة *.axiomid.app",
          zh: "检查官方 developers.minepi.com/mcp OAuth 2.1 PKCE 与 *.axiomid.app 的互操作配置",
          hi: "*.axiomid.app के लिए आधिकारिक developers.minepi.com/mcp OAuth 2.1 PKCE इंटरऑप जांचें",
        },
      },
    ],
    modules: [
      {
        code: "AL-MIZAN-DO",
        provider: "cloudflare",
        metric: "JSON-RPC 2.0",
        title: { en: "Cloudflare Durable Object Session Bus", ar: "ناقل جلسات Durable Object", zh: "Cloudflare Durable Object 会话总线", hi: "Cloudflare Durable Object सेशन बस" },
        detail: {
          en: "Stateful SSE / Streamable HTTP MCP transport with zero cold-start drift.",
          ar: "نقل MCP المستمر عبر HTTP و SSE مع حفظ حالة الجلسة.",
          zh: "有状态 SSE / 流式 HTTP MCP 传输，零冷启动漂移。",
          hi: "स्टेटफुल SSE और स्ट्रीमेबल HTTP MCP ट्रांसपोर्ट।",
        },
      },
      {
        code: "PUBLIC-MCP",
        provider: "google",
        metric: "MCP + A2A v3",
        title: { en: "Cross-Ecosystem Tool Interop", ar: "التشغيل البيني للأدوات", zh: "跨生态工具互操作", hi: "क्रॉस-इकोसिस्टम टूल इंटरऑप" },
        detail: {
          en: "Bridges Google Gemini tool calls, Vercel AI SDK, and Pi Network skills.",
          ar: "يربط استدعاءات أدوات Gemini مع Vercel AI SDK ومهارات Pi.",
          zh: "桥接 Google Gemini 工具调用、Vercel AI SDK 与 Pi Network 技能。",
          hi: "Google Gemini, Vercel AI SDK और Pi Network स्किल्स को जोड़ता है।",
        },
      },
      {
        code: "PI-DEV-MCP",
        provider: "pi-network",
        metric: "OAuth 2.1 PKCE",
        title: {
          en: "Official Pi Developers MCP Compatible",
          ar: "متوافق مع خادم Pi MCP الرسمي",
          zh: "兼容 Pi 官方开发者 MCP",
          hi: "आधिकारिक Pi डेवलपर्स MCP संगत",
        },
        detail: {
          en: "Federates https://developers.minepi.com/mcp with Antigravity, Cursor & Claude Code for *.axiomid.app app/wallet/domain automation.",
          ar: "يدمج https://developers.minepi.com/mcp مع Antigravity وCursor وClaude Code لأتمتة إدارة تطبيقات ونطاقات *.axiomid.app.",
          zh: "联合 https://developers.minepi.com/mcp 与 Antigravity、Cursor 及 Claude Code 自动化管理 *.axiomid.app。",
          hi: "*.axiomid.app के स्वचालित प्रबंधन के लिए https://developers.minepi.com/mcp को Antigravity, Cursor व Claude Code से जोड़ता है।",
        },
      },
    ],
  },

  subdomains: {
    id: "subdomains",
    href: "https://index.axiomid.app",
    primaryEcosystem: "cloudflare",
    secondaryEcosystem: "vercel",
    mcpServer: "mcp://pai-index/constellation",
    mcpTool: "constellation_radar",
    defaultEndpoint: "/llms.txt",
    defaultArgs: { subdomains: 26, domain: "axiomid.app" },
    locales: {
      en: {
        name: "Subdomains",
        windowTitle: "PAI Universe — 26-Subdomain MCP Constellation Directory",
        subtitle: "Cloudflare DNS/Workers + Vercel Edge · index.axiomid.app",
        mcpSummary: "Interactive radar for all 26 live *.axiomid.app portals across Workspace, AI Loop, Identity, and Protocol mesh.",
      },
      ar: {
        name: "كل النطاقات",
        windowTitle: "منظومة باي — دليل كوكبة النطاقات الـ 26 عبر MCP",
        subtitle: "Cloudflare DNS/Workers + Vercel Edge · index.axiomid.app",
        mcpSummary: "رادار تفاعلي لجميع البوابات الـ 26 الحية عبر *.axiomid.app.",
      },
      zh: {
        name: "全部子域",
        windowTitle: "PAI Universe — 26 子域 MCP 星座目录",
        subtitle: "Cloudflare DNS/Workers + Vercel Edge · index.axiomid.app",
        mcpSummary: "覆盖全部 26 个 *.axiomid.app 实时子域服务的交互式星座雷达。",
      },
      hi: {
        name: "सबडोमेन हब",
        windowTitle: "PAI Universe — 26-सबडोमेन MCP तारामंडल निर्देशिका",
        subtitle: "Cloudflare DNS/Workers + Vercel Edge · index.axiomid.app",
        mcpSummary: "सभी 26 लाइव *.axiomid.app सबडोमेन पोर्टल्स के लिए इंटरैक्टिव रडार।",
      },
    },
    actions: [
      {
        id: "radar-sweep",
        toolName: "constellation_radar",
        endpoint: "/llms.txt",
        sampleArgs: { sweep: "all-26-subdomains" },
        label: { en: "Sweep 26 Subdomains", ar: "مسح الـ 26 نطاقاً", zh: "扫描 26 个子域", hi: "26 सबडोमेन स्कैन करें" },
        description: {
          en: "Verify all 26 *.axiomid.app hosts in the canonical llms.txt index",
          ar: "التحقق من وجود جميع النطاقات الـ 26 في فهرس llms.txt",
          zh: "验证权威 llms.txt 索引中的全部 26 个 *.axiomid.app 主机",
          hi: "प्रामाणिक llms.txt इंडेक्स में सभी 26 *.axiomid.app होस्ट सत्यापित करें",
        },
      },
    ],
    modules: [
      {
        code: "CF-ZONES",
        provider: "cloudflare",
        metric: "26 *.axiomid.app",
        title: { en: "Cloudflare Custom Domains & Workers", ar: "نطاقات وعمال Cloudflare", zh: "Cloudflare 自定义域与 Workers", hi: "Cloudflare कस्टम डोमेन और वर्कर्स" },
        detail: {
          en: "Edge-routed subdomains with automatic SSL and zero-trust posture.",
          ar: "نطاقات فرعية موجهة على الحافة مع تشفير SSL تلقائي.",
          zh: "具备自动 SSL 与零信任策略的边缘路由子域群。",
          hi: "ऑटोमैटिक SSL और ज़ीरो-ट्रस्ट सुरक्षा के साथ एज सबडोमेन।",
        },
      },
      {
        code: "VERCEL-APEX",
        provider: "vercel",
        metric: "axiomid.app",
        title: { en: "Vercel Production Apex & Gspace", ar: "نطاق القمة على Vercel", zh: "Vercel 生产主站与 Gspace", hi: "Vercel प्रोडक्शन एपेक्स और Gspace" },
        detail: {
          en: "Hosts AuraOS desktop shell and PAI Gspace Next.js 16 edge portals.",
          ar: "يستضيف سطح المكتب AuraOS وبوابة PAI Gspace المبنية بـ Next.js 16.",
          zh: "承载 AuraOS 桌面环境与 PAI Gspace Next.js 16 边缘门户。",
          hi: "AuraOS डेस्कटॉप शेल और PAI Gspace Next.js 16 पोर्टल होस्ट करता है।",
        },
      },
    ],
  },

  settings: {
    id: "settings",
    href: "/dashboard/settings",
    primaryEcosystem: "pi-network",
    secondaryEcosystem: "vercel",
    mcpServer: "mcp://pai-aip/settings",
    mcpTool: "aip_token_scope_audit",
    defaultEndpoint: "/agentic.txt",
    defaultArgs: { zeroRawKeys: true, muraqabah: "strict" },
    locales: {
      en: {
        name: "Settings",
        windowTitle: "Settings — Sovereign AIP & Ecosystem Control Plane",
        subtitle: "Pi AIP Zero-Key Vault + Vercel Environment Config · /dashboard/settings",
        mcpSummary: "Configure AuraOS procedural themes, quad-lingual locale, and audit Zero Raw Keys AIP security policies.",
      },
      ar: {
        name: "الإعدادات",
        windowTitle: "الإعدادات — لوحة تحكم أمان AIP وإعدادات المنظومة",
        subtitle: "خزنة AIP بلا مفاتيح خام + إعدادات Vercel · /dashboard/settings",
        mcpSummary: "ضبط مظاهر AuraOS واللغات الأربع وفحص سياسة انعدام المفاتيح الخام (Zero Raw Keys).",
      },
      zh: {
        name: "设置",
        windowTitle: "设置 — 主权 AIP 与生态控制中心",
        subtitle: "Pi AIP 零原始密钥库 + Vercel 环境配置 · /dashboard/settings",
        mcpSummary: "配置 AuraOS 动态主题、四语界面，并审计零原始密钥 (Zero Raw Keys) AIP 安全策略。",
      },
      hi: {
        name: "सेटिंग्स",
        windowTitle: "सेटिंग्स — सॉवरेन AIP और इकोसिस्टम नियंत्रण पटल",
        subtitle: "Pi AIP ज़ीरो-की वॉल्ट + Vercel कॉन्फ़िग · /dashboard/settings",
        mcpSummary: "AuraOS थीम, 4 भाषाएं और Zero Raw Keys AIP सुरक्षा नीतियां कॉन्फ़िगर करें।",
      },
    },
    actions: [
      {
        id: "audit-zero-keys",
        toolName: "aip_token_scope_audit",
        endpoint: "/agentic.txt",
        sampleArgs: { policy: "ZERO_RAW_KEYS", checkLocalStorage: true },
        label: { en: "Audit Zero-Key Policy", ar: "فحص سياسة Zero-Key", zh: "审计零密钥策略", hi: "Zero-Key नीति जांचें" },
        description: {
          en: "Verify agentic security policy & scoped AIP token compliance",
          ar: "التحقق من سياسة الأمان وامتثال رموز AIP المقيدة",
          zh: "验证智能体安全策略与作用域 AIP 令牌合规性",
          hi: "एजेंटिक सुरक्षा नीति और स्कोप्ड AIP टोकन अनुपालन सत्यापित करें",
        },
      },
    ],
    modules: [
      {
        code: "AIP-VAULT",
        provider: "pi-network",
        metric: "0 Raw Keys",
        title: { en: "Scoped AIP Capability Tokens", ar: "رموز قدرات AIP المقيدة", zh: "作用域 AIP 能力令牌", hi: "स्कोप्ड AIP क्षमता टोकन" },
        detail: {
          en: "Agents never touch raw API secrets; short-lived tokens enforce scope.",
          ar: "لا تلمس الوكلاء المفاتيح الخام أبداً؛ الرموز المؤقتة تفرض الصلاحيات.",
          zh: "智能体绝不接触原始密钥，短期令牌严格限制权限范围。",
          hi: "एजेंट कभी भी रॉ API कुंजियों को नहीं छूते; अल्पकालिक टोकन सुरक्षा सुनिश्चित करते हैं।",
        },
      },
      {
        code: "VERCEL-OIDC",
        provider: "vercel",
        metric: "OIDC Federation",
        title: { en: "Vercel OIDC & Encrypted Env", ar: "هوية Vercel OIDC المشفرة", zh: "Vercel OIDC 与加密环境变量", hi: "Vercel OIDC और एन्क्रिप्टेड Env" },
        detail: {
          en: "Workload identity federation across Vercel, Cloudflare, and GCP.",
          ar: "اتحاد هوية أعباء العمل عبر Vercel و Cloudflare و Google Cloud.",
          zh: "跨 Vercel、Cloudflare 与 Google Cloud 的工作负载身份联邦。",
          hi: "Vercel, Cloudflare और Google Cloud के बीच OIDC पहचान संघ।",
        },
      },
    ],
  },

  code: {
    id: "code",
    href: "https://harness.axiomid.app",
    primaryEcosystem: "vercel",
    secondaryEcosystem: "google",
    mcpServer: "mcp://vercel-sandbox/code-studio",
    mcpTool: "sandbox_exec_preview",
    defaultEndpoint: "/mcp.json",
    defaultArgs: { runtime: "typescript-strict", sdk: "vercel-ai-sdk-v5" },
    locales: {
      en: {
        name: "AI Code",
        windowTitle: "AI Code — Vercel Sandbox & MCP Tool Studio",
        subtitle: "Vercel AI SDK + Firecracker Sandbox + Gemini Code Assist",
        mcpSummary: "Interactive TypeScript & MCP JSON-RPC studio for synthesizing, type-checking, and sandboxing agent tools.",
      },
      ar: {
        name: "محرر الأكواد الذكي",
        windowTitle: "محرر الأكواد الذكي — استوديو Vercel Sandbox وأدوات MCP",
        subtitle: "Vercel AI SDK + بيئة عزل Firecracker + مساعد الكود Gemini",
        mcpSummary: "استوديو تفاعلي لكتابة وفحص وتشغيل أدوات الوكلاء بـ TypeScript و JSON-RPC في بيئة معزولة.",
      },
      zh: {
        name: "AI 代码工坊",
        windowTitle: "AI 代码工坊 — Vercel 沙盒与 MCP 工具工作室",
        subtitle: "Vercel AI SDK + Firecracker 沙盒 + Gemini 代码助手",
        mcpSummary: "交互式 TypeScript 与 MCP JSON-RPC 工作室，用于合成、类型检查与沙盒测试智能体工具。",
      },
      hi: {
        name: "AI कोड स्टूडियो",
        windowTitle: "AI कोड — Vercel सैंडबॉक्स और MCP टूल स्टूडियो",
        subtitle: "Vercel AI SDK + Firecracker सैंडबॉक्स + Gemini कोड असिस्ट",
        mcpSummary: "एजेंट टूल्स के निर्माण, टाइप-चेकिंग और सैंडबॉक्स परीक्षण के लिए इंटरैक्टिव स्टूडियो।",
      },
    },
    actions: [
      {
        id: "code-mcp-validate",
        toolName: "sandbox_exec_preview",
        endpoint: "/mcp.json",
        sampleArgs: { check: "strict-ts+mcp-schema", target: "pai-hub" },
        label: { en: "Validate MCP Tool Schema", ar: "فحص مخطط أداة MCP", zh: "验证 MCP 工具模式", hi: "MCP टूल स्कीमा सत्यापित करें" },
        description: {
          en: "Run schema & type validation against /mcp.json tool contracts",
          ar: "تشغيل فحص الأنواع والمخططات لعقود أدوات /mcp.json",
          zh: "对 /mcp.json 工具契约执行模式与类型校验",
          hi: "/mcp.json टूल अनुबंधों पर स्कीमा और टाइप सत्यापन चलाएं",
        },
      },
    ],
    modules: [
      {
        code: "AI-SDK",
        provider: "vercel",
        metric: "streamText + tools",
        title: { en: "Vercel AI SDK & AI Gateway", ar: "حزمة Vercel AI SDK وبوابة الذكاء", zh: "Vercel AI SDK 与 AI 网关", hi: "Vercel AI SDK और AI गेटवे" },
        detail: {
          en: "Unified tool-calling & structured outputs with automatic provider fallback.",
          ar: "استدعاء موحد للأدوات ومخرجات مهيكلة مع تبديل تلقائي للمزودين.",
          zh: "统一工具调用与结构化输出，支持多模型自动故障切换。",
          hi: "ऑटोमैटिक फ़ॉलबैक के साथ एकीकृत टूल-कॉलिंग और स्ट्रक्चर्ड आउटपुट।",
        },
      },
      {
        code: "GEMINI-CODE",
        provider: "google",
        metric: "AST Verified",
        title: { en: "Google Gemini Deterministic AST Guard", ar: "مدقق AST الحتمي من Gemini", zh: "Google Gemini 确定性 AST 守卫", hi: "Google Gemini AST गार्ड" },
        detail: {
          en: "Zero `as any`, strict TypeScript parity, and O(1) abstraction density.",
          ar: "صرامة TypeScript تامة وكثافة تجريد بمعيار O(1).",
          zh: "零 `as any`、严格 TypeScript 类型对齐与 O(1) 抽象密度。",
          hi: "सख्त TypeScript सुरक्षा और O(1) एब्स्ट्रैक्शन डेंसिटी।",
        },
      },
    ],
  },

  files: {
    id: "files",
    href: "/llms.txt",
    primaryEcosystem: "cloudflare",
    secondaryEcosystem: "vercel",
    mcpServer: "mcp://cloudflare-r2/artifacts",
    mcpTool: "r2_artifact_inspect",
    defaultEndpoint: "/llms.txt",
    defaultArgs: { bucket: "pai-sovereign-artifacts", artifact: "/llms.txt" },
    locales: {
      en: {
        name: "Cloud Files",
        windowTitle: "Cloud Files — Cloudflare R2 & Discovery Artifact Vault",
        subtitle: "Cloudflare R2 + Basin Iceberg + Vercel Blob · Sovereign Storage",
        mcpSummary: "Inspect and verify live machine-readable discovery files (/llms.txt, /agent.json, /mcp.json, /agentic.txt).",
      },
      ar: {
        name: "ملفات السحابة",
        windowTitle: "ملفات السحابة — خزنة Cloudflare R2 وملفات الاكتشاف",
        subtitle: "Cloudflare R2 + Basin Iceberg + Vercel Blob · التخزين السيادي",
        mcpSummary: "فحص واستعراض ملفات الاكتشاف القياسية الحية (/llms.txt و /agent.json و /mcp.json و /agentic.txt).",
      },
      zh: {
        name: "云端文件库",
        windowTitle: "云端文件库 — Cloudflare R2 与发现清单存储库",
        subtitle: "Cloudflare R2 + Basin Iceberg + Vercel Blob · 主权存储",
        mcpSummary: "实时检查与验证机器可读发现文件 (/llms.txt、/agent.json、/mcp.json、/agentic.txt)。",
      },
      hi: {
        name: "क्लाउड फ़ाइलें",
        windowTitle: "क्लाउड फ़ाइलें — Cloudflare R2 और आर्टिफैक्ट वॉल्ट",
        subtitle: "Cloudflare R2 + Basin Iceberg + Vercel Blob · सॉवरेन स्टोरेज",
        mcpSummary: "लाइव मशीन-पठनीय डिस्कवरी फ़ाइलें (/llms.txt, /agent.json, /mcp.json, /agentic.txt) जांचें।",
      },
    },
    actions: [
      {
        id: "inspect-llms-txt",
        toolName: "r2_artifact_inspect",
        endpoint: "/llms.txt",
        sampleArgs: { path: "/llms.txt", encoding: "utf-8" },
        label: { en: "Read /llms.txt", ar: "قراءة /llms.txt", zh: "读取 /llms.txt", hi: "/llms.txt पढ़ें" },
        description: {
          en: "Load live /llms.txt discovery manifest into the MCP viewer",
          ar: "تحميل ملف الاكتشاف الحي /llms.txt في عارض MCP",
          zh: "将实时 /llms.txt 发现清单加载至 MCP 查看器",
          hi: "MCP व्यूअर में लाइव /llms.txt मैनिफेस्ट लोड करें",
        },
      },
      {
        id: "inspect-agentic-txt",
        toolName: "r2_artifact_inspect",
        endpoint: "/agentic.txt",
        sampleArgs: { path: "/agentic.txt", verifyPolicy: true },
        label: { en: "Read /agentic.txt", ar: "قراءة /agentic.txt", zh: "读取 /agentic.txt", hi: "/agentic.txt पढ़ें" },
        description: {
          en: "Inspect sovereign security & crawling policy manifest",
          ar: "فحص وثيقة سياسات الأمان والوصول للوكلاء",
          zh: "检查主权安全与智能体访问策略清单",
          hi: "सॉवरेन सुरक्षा और एजेंट नीति मैनिफेस्ट जांचें",
        },
      },
    ],
    modules: [
      {
        code: "CF-R2",
        provider: "cloudflare",
        metric: "Zero Egress",
        title: { en: "Cloudflare R2 Object & Iceberg Vault", ar: "خزنة كائنات Cloudflare R2", zh: "Cloudflare R2 对象与数据湖存储", hi: "Cloudflare R2 ऑब्जेक्ट वॉल्ट" },
        detail: {
          en: "S3-compatible zero-egress storage for agent snapshots and audit logs.",
          ar: "تخزين سحابي متوافق مع S3 بدون رسوم نقل للقطات الوكلاء وسجلات التدقيق.",
          zh: "兼容 S3 的零出口流量存储，用于智能体快照与审计日志。",
          hi: "एजेंट स्नैपशॉट और ऑडिट लॉग के लिए ज़ीरो-इग्रेस R2 स्टोरेज।",
        },
      },
      {
        code: "VERCEL-BLOB",
        provider: "vercel",
        metric: "Edge CDN Cached",
        title: { en: "Vercel Edge Discovery Artifacts", ar: "ملفات اكتشاف Vercel الطرفية", zh: "Vercel 边缘发现制品", hi: "Vercel एज डिस्कवरी आर्टिफैक्ट्स" },
        detail: {
          en: "Serves /llms.txt, /agent.json, and /mcp.json with instant global cache.",
          ar: "تقديم ملفات /llms.txt و /agent.json و /mcp.json بتخزين مؤقت عالمي فوري.",
          zh: "通过全球边缘缓存即时分发 /llms.txt、/agent.json 与 /mcp.json。",
          hi: "वैश्विक एज कैश के साथ /llms.txt, /agent.json और /mcp.json प्रदान करता है।",
        },
      },
    ],
  },

  assistant: {
    id: "assistant",
    href: EVE_ASSISTANT_URL,
    isExternal: true,
    embeddable: true,
    primaryEcosystem: "vercel",
    secondaryEcosystem: "google",
    mcpServer: "mcp://eve-pai-agent/assistant",
    mcpTool: "context_get",
    defaultEndpoint: "/mcp.json",
    defaultArgs: {
      agent: "pai-agent",
      domain: "pai.axiomid.app",
      session: "aura-sovereign-copilot",
    },
    locales: {
      en: {
        name: "PAI Agent",
        windowTitle: "PAI Agent — Sovereign AI Assistant (pai.axiomid.app)",
        subtitle: "Vercel Production Deployment + Google Gemini + PublicMCP · pai.axiomid.app",
        mcpSummary: "Live PAI Agent assistant deployed on Vercel and wired into AuraOS MCP tools, 7-layer memory, and live telemetry.",
      },
      ar: {
        name: "وكيل باي (PAI Agent)",
        windowTitle: "وكيل باي (PAI Agent) — المساعد الذكي السيادي (pai.axiomid.app)",
        subtitle: "نشر Vercel الإنتاجي + Google Gemini + PublicMCP · pai.axiomid.app",
        mcpSummary: "وكيل باي الحي (PAI Agent) المنشور على Vercel والمتصل بأدوات AuraOS MCP وذاكرة الطبقات السبع.",
      },
      zh: {
        name: "PAI 智能体",
        windowTitle: "PAI 智能体 — 主权 AI 助手 (pai.axiomid.app)",
        subtitle: "Vercel 生产部署 + Google Gemini + PublicMCP · pai.axiomid.app",
        mcpSummary: "部署于 Vercel 的实时 PAI Agent 智能体，直连 AuraOS MCP 工具、7 层记忆与实时遥测。",
      },
      hi: {
        name: "PAI एजेंट",
        windowTitle: "PAI एजेंट — सॉवरेन AI असिस्टेंट (pai.axiomid.app)",
        subtitle: "Vercel प्रोडक्शन डिप्लॉयमेंट + Google Gemini + PublicMCP · pai.axiomid.app",
        mcpSummary: "Vercel पर लाइव PAI Agent असिस्टेंट, जो AuraOS MCP टूल्स और 7-लेयर मेमोरी से जुड़ा है।",
      },
    },
    actions: [
      {
        id: "assistant-caas",
        toolName: "context_get",
        endpoint: "/mcp.json",
        sampleArgs: { agent: "pai-agent", session: "aura-assistant-session", lang: "quad-lingual" },
        label: { en: "Load PAI Agent Context (CaaS)", ar: "تحميل سياق وكيل PAI (CaaS)", zh: "加载 PAI Agent 会话上下文", hi: "PAI Agent कॉन्टेक्स्ट लोड करें" },
        description: {
          en: "Invoke context_get MCP tool (0.00 PI fuel) to hydrate PAI Agent memory",
          ar: "استدعاء أداة context_get عبر MCP (مجاناً 0.00 PI) لتغذية ذاكرة وكيل PAI",
          zh: "调用 context_get MCP 工具 (0.00 PI 燃料) 注入 PAI Agent 上下文",
          hi: "PAI Agent मेमोरी लोड करने के लिए context_get MCP टूल (0.00 PI) चलाएं",
        },
      },
    ],
    modules: [
      {
        code: "PAI-VERCEL",
        provider: "vercel",
        metric: "pai.axiomid.app",
        title: { en: "PAI Agent Production Runtime", ar: "بيئة تشغيل PAI Agent على Vercel", zh: "PAI Agent Vercel 生产运行时", hi: "PAI Agent Vercel प्रोडक्शन रनटाइम" },
        detail: {
          en: "Live Vercel deployment (axiom-id team) embedded directly inside AuraOS.",
          ar: "نشر حي على Vercel ضمن فريق axiom-id مدمج مباشرة داخل AuraOS.",
          zh: "axiom-id 团队的 Vercel 生产部署，直接内嵌于 AuraOS 桌面窗口。",
          hi: "axiom-id टीम का लाइव Vercel डिप्लॉयमेंट सीधे AuraOS में एम्बेडेड है।",
        },
      },
      {
        code: "GEMINI-MCP",
        provider: "google",
        metric: "1M Context + MCP",
        title: { en: "Google Gemini & PublicMCP Bridge", ar: "جسر Google Gemini و PublicMCP", zh: "Google Gemini 与 PublicMCP 桥接", hi: "Google Gemini और PublicMCP ब्रिज" },
        detail: {
          en: "Native MCP tool use grounded in live workspace state and SOUL ethics.",
          ar: "استخدام أصيل لأدوات MCP مرتكز على حالة مساحة العمل وميثاق SOUL.",
          zh: "基于实时工作区状态与 SOUL 伦理准则的原生 MCP 工具调用。",
          hi: "लाइव वर्कस्पेस स्टेट और SOUL नैतिकता पर आधारित नेटिव MCP टूल उपयोग।",
        },
      },
    ],
  },

  camera: {
    id: "camera",
    href: AI_CAMERA_URL,
    isExternal: true,
    embeddable: true,
    primaryEcosystem: "vercel",
    secondaryEcosystem: "google",
    mcpServer: "mcp://pai-camera/nano-banana",
    mcpTool: "camera_vision_capture",
    defaultEndpoint: "/mcp.json",
    defaultArgs: { preset: "nano-banana", facingMode: "user", mode: "studio" },
    locales: {
      en: {
        name: "AI Camera",
        windowTitle: "AI Camera — Nano Banana Cam Studio (camera.axiomid.app)",
        subtitle: "Nano Banana Cam v0 + Local WebRTC Studio · camera.axiomid.app",
        mcpSummary: "Live WebRTC camera capture with Nano Banana style filters, platform permission diagnostics, and MCP Vision tools on camera.axiomid.app.",
      },
      ar: {
        name: "الكاميرا الذكية",
        windowTitle: "الكاميرا الذكية — استوديو Nano Banana Cam (camera.axiomid.app)",
        subtitle: "قالب Nano Banana Cam v0 + بث WebRTC محلي · camera.axiomid.app",
        mcpSummary: "التقاط مباشر عبر WebRTC مع فلاتر Nano Banana ودليل حل أذونات الكاميرا وتكامل MCP Vision عبر camera.axiomid.app.",
      },
      zh: {
        name: "AI 相机",
        windowTitle: "AI 相机 — Nano Banana 相机工作室 (camera.axiomid.app)",
        subtitle: "Nano Banana Cam v0 + 本地 WebRTC 相机 · camera.axiomid.app",
        mcpSummary: "部署于 camera.axiomid.app 的实时 WebRTC 相机，支持 Nano Banana 滤镜与 MCP 视觉分析。",
      },
      hi: {
        name: "AI कैमरा",
        windowTitle: "AI कैमरा — Nano Banana कैम स्टूडियो (camera.axiomid.app)",
        subtitle: "Nano Banana Cam v0 + लाइव WebRTC स्टूडियो · camera.axiomid.app",
        mcpSummary: "camera.axiomid.app पर Nano Banana फ़िल्टर, अनुमति गाइड और MCP विज़न टूल के साथ लाइव WebRTC स्टूडियो।",
      },
    },
    actions: [
      {
        id: "camera-vision-capture",
        toolName: "camera_vision_capture",
        endpoint: "/mcp.json",
        sampleArgs: { preset: "nano-banana", mode: "nano-banana-studio", localFirst: true },
        label: { en: "Run Vision Check", ar: "فحص الرؤية MCP", zh: "运行视觉检查", hi: "विज़न जांच चलाएं" },
        description: {
          en: "Verify Nano Banana AI Camera Studio & MCP vision bridge",
          ar: "التحقق من جاهزية استوديو Nano Banana وجسر الرؤية MCP",
          zh: "验证 Nano Banana AI 相机与 MCP 视觉网桥",
          hi: "Nano Banana AI कैमरा और MCP विज़न ब्रिज सत्यापित करें",
        },
      },
    ],
    modules: [
      {
        code: "NANO-BANANA-V0",
        provider: "vercel",
        metric: "v0 Cam Template",
        title: { en: "Nano Banana Cam v0 Blueprint", ar: "قالب Nano Banana Cam v0", zh: "Nano Banana Cam v0 模板", hi: "Nano Banana Cam v0 टेम्पलेट" },
        detail: {
          en: "Integrated v0 camera experience with local WebRTC fallback requiring zero Vercel sign-in.",
          ar: "تجربة كاميرا v0 مدمجة مع وضع محلي يعمل فوراً دون الحاجة لتسجيل الدخول.",
          zh: "集成 v0 相机模板，同时内置无需 Vercel 登录的实时本地 WebRTC 模式。",
          hi: "ज़ीरो-लॉगिन लाइव स्थानीय WebRTC मोड के साथ एकीकृत v0 कैमरा अनुभव।",
        },
      },
      {
        code: "WEBRTC-VISION",
        provider: "google",
        metric: "EN/AR/ZH/HI Guide",
        title: { en: "Smart Camera Permission Engine", ar: "محرك أذونات الكاميرا الذكي", zh: "智能相机权限引导引擎", hi: "स्मार्ट कैमरा अनुमति इंजन" },
        detail: {
          en: "Detects blocked/busy devices, applies Overconstrained fallback, and guides Chrome, Safari & Pi Browser.",
          ar: "يكتشف حظر أو انشغال الكاميرا ويوجه المستخدم خطوة بخطوة في Chrome وSafari ومتصفح Pi.",
          zh: "自动诊断权限拦截与设备占用，并提供 Chrome、Safari 与 Pi 浏览器引导。",
          hi: "ब्लॉक या व्यस्त कैमरा स्थिति पहचानता है और Chrome, Safari व Pi ब्राउज़र हेतु चरणबद्ध सहायता देता है।",
        },
      },
    ],
  },

  trading: {
    id: "trading",
    href: AI_TRADING_URL,
    isExternal: false,
    embeddable: true,
    primaryEcosystem: "vercel",
    secondaryEcosystem: "cloudflare",
    mcpServer: "mcp://bybit-official-trading-server/v5",
    mcpTool: "get_ticker",
    defaultEndpoint: "/api/trade/market?symbol=BTCUSDT&interval=60",
    defaultArgs: { symbol: "BTCUSDT", category: "spot", interval: "60" },
    locales: {
      en: {
        name: "AI Trading",
        windowTitle: "AI Trading — Live Bybit V5 Desk (/trade)",
        subtitle: "Live Bybit V5 Public Feed (fra1 EU) · Official Bybit MCP · Zero Mock Data",
        mcpSummary: "Real-time Bybit V5 spot/perp tickers, candlesticks, orderbook depth, and read-only official Bybit MCP bridge.",
      },
      ar: {
        name: "التداول الذكي",
        windowTitle: "التداول الذكي — منصة Bybit V5 الحية (/trade)",
        subtitle: "بيانات Bybit V5 حية عبر fra1 · خادم Bybit MCP الرسمي · بلا بيانات وهمية",
        mcpSummary: "أسعار وشموع ودفتر أوامر Bybit V5 لحظيًا مع جسر MCP الرسمي بوضع القراءة فقط.",
      },
      zh: {
        name: "AI 交易",
        windowTitle: "AI 交易 — Bybit V5 实时行情台 (/trade)",
        subtitle: "Bybit V5 实时行情 (fra1) · 官方 Bybit MCP · 零模拟数据",
        mcpSummary: "实时 Bybit V5 现货与永续行情、K 线、订单簿深度与只读官方 MCP 桥接。",
      },
      hi: {
        name: "AI ट्रेडिंग",
        windowTitle: "AI ट्रेडिंग — लाइव Bybit V5 डेस्क (/trade)",
        subtitle: "लाइव Bybit V5 फ़ीड (fra1) · आधिकारिक Bybit MCP · शून्य मॉक डेटा",
        mcpSummary: "लाइव Bybit V5 टिकर्स, कैंडलस्टिक, ऑर्डरबुक गहराई और रीड-ओनली आधिकारिक MCP ब्रिज।",
      },
    },
    actions: [
      {
        id: "bybit-market-probe",
        toolName: "get_ticker",
        endpoint: "/api/trade/market?symbol=BTCUSDT&interval=60",
        sampleArgs: { symbol: "BTCUSDT", category: "spot", interval: "60" },
        label: { en: "Fetch Live Bybit Ticker", ar: "جلب سعر Bybit الحي", zh: "获取 Bybit 实时行情", hi: "लाइव Bybit टिकर लाएं" },
        description: {
          en: "Query live Bybit V5 public market feed via /api/trade/market (fra1)",
          ar: "استعلام أسعار Bybit V5 الحية عبر المسار /api/trade/market (fra1)",
          zh: "通过 /api/trade/market (fra1) 查询 Bybit V5 实时公共行情",
          hi: "/api/trade/market (fra1) से लाइव Bybit V5 बाज़ार डेटा जांचें",
        },
      },
    ],
    modules: [
      {
        code: "BYBIT-V5",
        provider: "vercel",
        metric: "fra1 · Live",
        title: { en: "Bybit V5 Public REST Feed", ar: "بيانات Bybit V5 الحية", zh: "Bybit V5 公共 REST 行情", hi: "Bybit V5 पब्लिक REST फ़ीड" },
        detail: {
          en: "Pinned to Frankfurt (fra1) to avoid US geo-blocks. Zero API keys required for market data.",
          ar: "مثبتة في فرانكفورت (fra1) لتجنّب حجب IP الأمريكي. بلا مفاتيح API للبيانات العامة.",
          zh: "固定于法兰克福 (fra1) 节点规避地域封锁，公共行情无需密钥。",
          hi: "US जियो-ब्लॉक से बचने के लिए फ़्रैंकफ़र्ट (fra1) पर पिन किया गया।",
        },
      },
      {
        code: "BYBIT-MCP",
        provider: "cloudflare",
        metric: "Read-Only",
        title: { en: "Official Bybit MCP Server", ar: "خادم Bybit MCP الرسمي", zh: "官方 Bybit MCP 服务器", hi: "आधिकारिक Bybit MCP सर्वर" },
        detail: {
          en: "bybit-exchange/trading-mcp configured with BYBIT_TESTNET=true and BYBIT_TRADING_ENABLED=false.",
          ar: "إعداد bybit-exchange/trading-mcp بوضع Testnet وتعطيل التنفيذ افتراضيًا.",
          zh: "使用 bybit-exchange/trading-mcp，默认开启 Testnet 并禁用实盘交易。",
          hi: "BYBIT_TESTNET=true और BYBIT_TRADING_ENABLED=false के साथ सुरक्षित कॉन्फ़िग।",
        },
      },
    ],
  },

  agency: {
    id: "agency",
    href: AI_AGENCY_URL,
    isExternal: true,
    embeddable: true,
    primaryEcosystem: "vercel",
    secondaryEcosystem: "cloudflare",
    mcpServer: "mcp://pai-agency/live-orchestrator",
    mcpTool: "agency_blueprint_launch",
    defaultEndpoint: "/api/health",
    defaultArgs: { portal: "agency.axiomid.app", verifyDid: true },
    locales: {
      en: {
        name: "AI Agency",
        windowTitle: "AI Agency — Live Autonomous Orchestration Studio (agency.axiomid.app)",
        subtitle: "Direct Database Metrics, Live Health & Persisted AgentLog · Zero Mock Data",
        mcpSummary: "Live orchestration studio backed directly by /api/explorer, /api/health, /api/telemetry, and POST /api/agent/orchestrate.",
      },
      ar: {
        name: "الوكالة الذكية",
        windowTitle: "الوكالة الذكية — استوديو التنسيق الحي (agency.axiomid.app)",
        subtitle: "بيانات قاعدة البيانات الحية وفحص الصحة وسجل AgentLog · صفر بيانات وهمية",
        mcpSummary: "استوديو تنسيق حي متصل مباشرة بواجهات /api/explorer و /api/health و /api/telemetry و POST /api/agent/orchestrate.",
      },
      zh: {
        name: "AI 代理机构",
        windowTitle: "AI 代理机构 — 实时编排工作室 (agency.axiomid.app)",
        subtitle: "直连数据库指标、实时健康检查与持久化 AgentLog · 零模拟数据",
        mcpSummary: "直连 /api/explorer、/api/health、/api/telemetry 与 POST /api/agent/orchestrate 的实时编排控制台。",
      },
      hi: {
        name: "AI एजेंसी",
        windowTitle: "AI एजेंसी — लाइव ऑर्केस्ट्रेशन स्टूडियो (agency.axiomid.app)",
        subtitle: "लाइव डेटाबेस मेट्रिक्स, हेल्थ जांच और AgentLog · शून्य मॉक डेटा",
        mcpSummary: "/api/explorer, /api/health, /api/telemetry और POST /api/agent/orchestrate से जुड़ा लाइव कंसोल।",
      },
    },
    actions: [
      {
        id: "agency-blueprint-probe",
        toolName: "agency_blueprint_launch",
        endpoint: "/agent.json",
        sampleArgs: { portal: "agency.axiomid.app", verifyDid: true },
        label: { en: "Sync Agency Manifest", ar: "مزامنة بيان الوكالة", zh: "同步代理机构清单", hi: "एजेंसी मैनिफेस्ट सिंक करें" },
        description: {
          en: "Verify AxiomID A2A passport capabilities linked to agency.axiomid.app",
          ar: "التحقق من قدرات جواز AxiomID المرتبط ببوابة agency.axiomid.app",
          zh: "验证链接至 agency.axiomid.app 的 A2A 护照能力",
          hi: "agency.axiomid.app से जुड़ी A2A पासपोर्ट क्षमताएं सत्यापित करें",
        },
      },
    ],
    modules: [
      {
        code: "LIVE-API",
        provider: "vercel",
        metric: "agency.axiomid.app",
        title: { en: "Live Explorer & Health Feed", ar: "تغذية المستكشف والصحة الحية", zh: "实时浏览器与健康指标", hi: "लाइव एक्सप्लोरर और हेल्थ" },
        detail: {
          en: "Reads real registered users, agents, payments, XP, and service latencies with zero fallback mocks.",
          ar: "يعرض بيانات المستخدمين والوكلاء والمدفوعات والصحة الحقيقية بدون أي قيم وهمية.",
          zh: "直接读取真实注册用户、智能体、支付记录与服务延迟，无回退假数据。",
          hi: "बिना किसी मॉक फ़ॉलबैक के वास्तविक उपयोगकर्ता, एजेंट और सेवा विलंबता।",
        },
      },
      {
        code: "AGENT-LOG",
        provider: "cloudflare",
        metric: "Persisted Runs",
        title: { en: "Real AgentLog Orchestrator", ar: "منسق التشغيل الموثّق AgentLog", zh: "持久化 AgentLog 编排器", hi: "AgentLog ऑर्केस्ट्रेटर" },
        detail: {
          en: "Dispatches supervised, autonomous, or manual objectives directly to POST /api/agent/orchestrate.",
          ar: "يرسل المهام مباشرة عبر POST /api/agent/orchestrate ويسجلها في قاعدة البيانات.",
          zh: "通过 POST /api/agent/orchestrate 下发并持久化真实任务记录。",
          hi: "POST /api/agent/orchestrate के माध्यम से वास्तविक रन डेटाबेस में सहेजता है।",
        },
      },
    ],
  },
  stayx: {
    id: "stayx",
    href: ALPHA_TRAVEL_APP_URL,
    embeddable: true,
    primaryEcosystem: "google",
    secondaryEcosystem: "cloudflare",
    mcpServer: "mcp://alpha-travel/fli-v1",
    mcpTool: "search_flights",
    defaultEndpoint: "/api/alpha-travel/mcp?tool=search_flights&origin=KWI&destination=DXB",
    defaultArgs: { origin: "KWI", destination: "DXB", cabin_class: "ECONOMY" },
    locales: {
      en: {
        name: "Alpha Travel",
        windowTitle: "Alpha Travel — Live Google Flights (fli MCP), Hotels & AI Concierge",
        subtitle: "Live Google Flights (fli MCP), Xotelo hotel rates & WhatsApp concierge alerts (travel@axiomid.app)",
        mcpSummary: "Live Alpha Travel & StayX engine powered by Google Flights (Moeabdelaziz007/fli MCP), Xotelo/TripAdvisor, Postgres, D1 & Cloudflare Email.",
      },
      ar: {
        name: "ألفا ترافل",
        windowTitle: "ألفا ترافل — رحلات Google Flights (fli MCP) وفنادق بأسعار حية",
        subtitle: "أسعار Google Flights المباشرة عبر fli MCP وفنادق Xotelo مع إشعارات واتساب والبريد الفوري (travel@axiomid.app)",
        mcpSummary: "محرك حجوزات ألفا ترافل و StayX المتصل بـ Google Flights (fli MCP) و Xotelo وتنبيهات البريد الفورية.",
      },
      zh: {
        name: "Alpha 旅行",
        windowTitle: "Alpha 旅行 — Google Flights (fli MCP) 实时机票与酒店预订",
        subtitle: "Google Flights (fli MCP) 实时机票、Xotelo 酒店房价与 WhatsApp / 邮件通知",
        mcpSummary: "接入 Google Flights (fli MCP) 与 Xotelo/TripAdvisor 实时报价的旅行预订引擎。",
      },
      hi: {
        name: "अल्फ़ा ट्रैवल",
        windowTitle: "अल्फ़ा ट्रैवल — लाइव Google Flights (fli MCP), होटल और AI कंसियर्ज",
        subtitle: "लाइव Google Flights (fli MCP) टिकट, Xotelo होटल दरें और WhatsApp / ईमेल अलर्ट",
        mcpSummary: "Google Flights (fli MCP) और Xotelo/TripAdvisor लाइव दरों से संचालित ट्रैवल बुकिंग इंजन।",
      },
    },
    actions: [
      {
        id: "stayx-fli-search-flights",
        toolName: "search_flights",
        endpoint: "/api/alpha-travel/mcp?tool=search_flights&origin=KWI&destination=DXB",
        sampleArgs: { origin: "KWI", destination: "DXB", cabin_class: "ECONOMY", passengers: 1 },
        label: {
          en: "Search Google Flights (fli)",
          ar: "بحث رحلات Google Flights",
          zh: "查询 Google Flights 航班",
          hi: "Google Flights खोजें",
        },
        description: {
          en: "Run live Google Flights search_flights tool via fli MCP",
          ar: "تشغيل أداة search_flights الحية عبر خادم fli MCP",
          zh: "通过 fli MCP 调用实时 Google Flights 航班搜索",
          hi: "fli MCP के माध्यम से लाइव Google Flights खोज चलाएं",
        },
      },
      {
        id: "stayx-fli-search-dates",
        toolName: "search_dates",
        endpoint: "/api/alpha-travel/mcp?tool=search_dates&origin=KWI&destination=DXB",
        sampleArgs: { origin: "KWI", destination: "DXB", trip_duration: 3 },
        label: {
          en: "Cheapest Dates Calendar",
          ar: "تقويم أرخص تواريخ الطيران",
          zh: "最低票价日期日历",
          hi: "सबसे सस्ती तारीखें",
        },
        description: {
          en: "Find lowest Google Flights travel dates across a flexible window via fli MCP",
          ar: "استخراج أرخص أيام السفر في Google Flights عبر أداة search_dates",
          zh: "通过 search_dates 查找弹性日期区间内的最低票价",
          hi: "search_dates द्वारा सबसे कम किराए वाली तारीखें खोजें",
        },
      },
      {
        id: "stayx-fli-find-airports",
        toolName: "find_airports",
        endpoint: "/api/alpha-travel/mcp?tool=find_airports&query=Dubai",
        sampleArgs: { query: "Dubai", limit: 6 },
        label: {
          en: "Find Global Airports",
          ar: "بحث المطارات العالمية (+3000)",
          zh: "搜索全球 3000+ 机场",
          hi: "वैश्विक एयरपोर्ट खोजें",
        },
        description: {
          en: "Search 3,000+ global IATA airports & cities via fli find_airports",
          ar: "البحث الفوري في أكثر من 3,000 مطار ومدينة عالمية عبر أداة find_airports",
          zh: "通过 fli find_airports 检索全球 3,000+ IATA 机场与城市",
          hi: "fli find_airports से 3,000+ IATA एयरपोर्ट खोजें",
        },
      },
      {
        id: "stayx-list-bookings",
        toolName: "alpha_travel_list_bookings",
        endpoint: "/api/alpha-travel/bookings",
        sampleArgs: { limit: 10 },
        label: {
          en: "Inspect Recent Requests",
          ar: "عرض أحدث الطلبات",
          zh: "查看最近预订",
          hi: "हाल के अनुरोध देखें",
        },
        description: {
          en: "Query your session's live Alpha Travel booking requests",
          ar: "استعلام طلبات حجوزات ألفا ترافل المحفوظة في جلستك",
          zh: "查询当前会话中保存的 Alpha 旅行预订记录",
          hi: "अपने सत्र के लाइव अल्फ़ा ट्रैवल बुकिंग अनुरोध जांचें",
        },
      },
    ],
    modules: [
      {
        code: "FLI-GFLIGHTS",
        provider: "google",
        metric: "3,000+ IATA · Live",
        title: {
          en: "Google Flights fli MCP Engine",
          ar: "محرك Google Flights عبر fli MCP",
          zh: "Google Flights fli MCP 引擎",
          hi: "Google Flights fli MCP इंजन",
        },
        detail: {
          en: "Direct tfs protobuf access to live Google Flights fares, flight numbers, cheapest-dates calendar, and booking deep links.",
          ar: "اتصال مباشر ببيانات Google Flights الحية وأرقام الرحلات وتقويم أرخص التواريخ وروابط الحجز عبر Moeabdelaziz007/fli.",
          zh: "通过 Moeabdelaziz007/fli 直连 Google Flights 实时票价、航班号、低价日历与预订深链。",
          hi: "Moeabdelaziz007/fli द्वारा लाइव Google Flights किराए, फ़्लाइट नंबर और सस्ती तारीखों का सीधा एक्सेस।",
        },
      },
      {
        code: "CF-EMAIL",
        provider: "cloudflare",
        metric: "travel@axiomid.app",
        title: {
          en: "Cloudflare Email Service & Routing",
          ar: "خدمة توجيه وإرسال البريد Cloudflare",
          zh: "Cloudflare 邮件发送与路由",
          hi: "Cloudflare ईमेल सर्विस और रूटिंग",
        },
        detail: {
          en: "Dispatches hotel & flight booking alerts via hotels@ / flights@ / travel@axiomid.app to verified admin inbox.",
          ar: "يرسل تفاصيل حجوزات الفنادق والطيران فورياً عبر travel@axiomid.app والنطاقات الفرعية إلى البريد المعتمد.",
          zh: "通过 travel@axiomid.app 及子邮箱即时投递双语预订通知。",
          hi: "travel@axiomid.app और सब-ईमेल के माध्यम से द्विभाषी बुकिंग अलर्ट भेजता है।",
        },
      },
      {
        code: "AI-TRIP",
        provider: "pi-network",
        metric: "USD · KWD · PI",
        title: {
          en: "Multi-Currency & $0 BYOK Concierge",
          ar: "تسعير متعدد العملات ومساعد سفر مجاني",
          zh: "多币种结算与零成本 AI 旅行管家",
          hi: "बहु-मुद्रा मूल्य निर्धारण और $0 AI कंसियर्ज",
        },
        detail: {
          en: "Compare stays, flights, and packages in USD, KWD, or Pi with client-side BYOK AI itinerary planning.",
          ar: "مقارنة الفنادق وتذاكر الطيران بالدولار والدينار الكويتي وعملة Pi مع تخطيط الرحلات بالذكاء الاصطناعي.",
          zh: "支持 USD、KWD 与 Pi 价格展示及浏览器端免费 AI 行程规划。",
          hi: "USD, KWD और Pi में होटल व फ़्लाइट तुलना तथा मुफ़्त AI यात्रा योजना।",
        },
      },
    ],
  },
};

export function isDesktopAppId(value: string): value is DesktopAppId {
  return Object.prototype.hasOwnProperty.call(MCP_APPS_CATALOG, value);
}
