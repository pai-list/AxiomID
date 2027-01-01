"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Cpu, Play, Search, ShieldCheck, Sparkles, Terminal } from "lucide-react";
import type { Language } from "@/app/context/language-context";

type SkillCategory = "all" | "pi-network" | "security" | "engineering" | "datalab";
type McpClientTab = "antigravity" | "cursor" | "claude";

interface CuratedSkill {
  id: string;
  name: string;
  toolName: string;
  category: Exclude<SkillCategory, "all">;
  tier: "SOVEREIGN" | "VERIFIED";
  fuel: string;
  installCmd: string;
  endpoint: string;
  sampleArgs: Record<string, string | number | boolean>;
  title: Record<Language, string>;
  summary: Record<Language, string>;
}

const CURATED_SKILLS: readonly CuratedSkill[] = [
  {
    id: "pi-kyc-verify",
    name: "pi_kyc_verify",
    toolName: "pi_kyc_verify",
    category: "pi-network",
    tier: "SOVEREIGN",
    fuel: "0.01 PI",
    installCmd: "npx @pai/cli add pi-kyc-verify",
    endpoint: "/mcp.json",
    sampleArgs: { uid: "pioneer-710", provider: "pi_verify" },
    title: {
      en: "PiVerify KYC & DID Proof",
      ar: "التحقق عبر PiVerify وإثبات DID",
      zh: "PiVerify KYC 与 DID 验证",
      hi: "PiVerify KYC और DID प्रमाण",
    },
    summary: {
      en: "Verify Pi Network humans via Pi Sign-In & PiVerify and anchor canonical did:axiom:pi:<uid>.",
      ar: "التحقق من هوية البشر عبر Pi Sign-In وPiVerify وتثبيت المعرّف القياسي did:axiom:pi:<uid>.",
      zh: "通过 Pi Sign-In 与 PiVerify 验证人类身份并锚定标准 did:axiom:pi:<uid>。",
      hi: "Pi Sign-In और PiVerify से मानव पहचान सत्यापित करें और did:axiom:pi:<uid> एंकर करें।",
    },
  },
  {
    id: "piverify-kya-delegate",
    name: "piverify_kya_delegate",
    toolName: "piverify_kya_delegate",
    category: "security",
    tier: "SOVEREIGN",
    fuel: "0.01 PI",
    installCmd: "npx @pai/cli add piverify-kya-delegate",
    endpoint: "/mcp.json",
    sampleArgs: { agentName: "AuraCopilot", authChannel: "pi_signin" },
    title: {
      en: "External KYA Agent Delegation",
      ar: "تفويض الوكلاء بشهادة KYA",
      zh: "外部应用 KYA 代理授权",
      hi: "बाहरी ऐप KYA एजेंट डेलिगेशन",
    },
    summary: {
      en: "Issue Ed25519-signed KnowYourAgent passports from piverify.axiomid.app for external Web2/Web3 apps.",
      ar: "إصدار جوازات KYA موقّعة بـ Ed25519 من piverify.axiomid.app لتفويض وكلائك في أي تطبيق خارجي.",
      zh: "从 piverify.axiomid.app 签发 Ed25519 签名 KYA 护照，适用于任意外部应用。",
      hi: "बाहरी Web2/Web3 ऐप्स के लिए piverify.axiomid.app से Ed25519 KYA पासपोर्ट जारी करें।",
    },
  },
  {
    id: "pi-wallet-pay",
    name: "pi_wallet_pay",
    toolName: "pi_wallet_pay",
    category: "pi-network",
    tier: "SOVEREIGN",
    fuel: "0.10 PI",
    installCmd: "npx @pai/cli add pi-wallet-pay",
    endpoint: "/mcp.json",
    sampleArgs: { to: "did:axiom:pi:worker-1", amountPi: 0.5 },
    title: {
      en: "Pi Escrow & x402 Fuel Meter",
      ar: "ضمان Pi وقياس وقود x402",
      zh: "Pi 托管支付与 x402 燃料计量",
      hi: "Pi एस्क्रो और x402 फ़्यूल मीटर",
    },
    summary: {
      en: "Idempotent Pimatic settlement & Soroban Protocol 28 batch escrow with strict per-turn spend caps.",
      ar: "تسوية Pimatic آمنة وضمان Soroban Protocol 28 مجمّع مع حدود إنفاق صارمة لكل دورة.",
      zh: "幂等 Pimatic 支付握手与 Soroban P28 批量托管，内置每轮消费上限。",
      hi: "Pimatic सुरक्षित भुगतान और Soroban P28 बैच एस्क्रो प्रति-टर्न खर्च सीमा के साथ।",
    },
  },
  {
    id: "pi-agent-memory",
    name: "memory_recall",
    toolName: "memory_recall",
    category: "engineering",
    tier: "VERIFIED",
    fuel: "0.01 PI",
    installCmd: "npx @pai/cli add mem7-wikigraph",
    endpoint: "/mcp.json",
    sampleArgs: { query: "sovereign identity preferences", layers: 7 },
    title: {
      en: "mem7 7-Layer WikiGraph Memory",
      ar: "ذاكرة mem7 ذات السبع طبقات",
      zh: "mem7 七层知识图谱记忆",
      hi: "mem7 7-लेयर विकिग्राफ़ मेमोरी",
    },
    summary: {
      en: "Bitemporal vector + graph recall backed by Cloudflare D1 & Vectorize with Ebbinghaus decay.",
      ar: "استرجاع سياقي متجهي وبياني على Cloudflare D1 وVectorize مع منحنى التذكّر الذكي.",
      zh: "基于 Cloudflare D1 与 Vectorize 的双时态向量图谱记忆引擎。",
      hi: "Cloudflare D1 और Vectorize आधारित वेक्टर + ग्राफ़ मेमोरी रिकॉल।",
    },
  },
  {
    id: "agent-security-auditor",
    name: "sandbox_exec_preview",
    toolName: "sandbox_exec_preview",
    category: "security",
    tier: "VERIFIED",
    fuel: "FREE",
    installCmd: "npx @pai/cli add soul-security-auditor",
    endpoint: "/mcp.json",
    sampleArgs: { runtime: "vercel-sandbox", strictTypes: true },
    title: {
      en: "SOUL Zero-Trust Sandbox Audit",
      ar: "تدقيق أمان SOUL في بيئة معزولة",
      zh: "SOUL 零信任沙盒安全审计",
      hi: "SOUL ज़ीरो-ट्रस्ट सैंडबॉक्स ऑडिट",
    },
    summary: {
      en: "Validate MCP tool schemas, fail-closed auth gates, and SSRF boundaries inside ephemeral sandboxes.",
      ar: "فحص مخططات MCP وبوابات المصادقة وحماية SSRF داخل بيئات عزل آمنة.",
      zh: "在临时沙盒中验证 MCP 工具模式、认证边界与 SSRF 防护。",
      hi: "अस्थायी सैंडबॉक्स में MCP टूल स्कीमा और सुरक्षा सीमाओं का सत्यापन करें।",
    },
  },
  {
    id: "pi-datalab-eval",
    name: "pi_datalab_eval",
    toolName: "gwt_telemetry_sync",
    category: "datalab",
    tier: "VERIFIED",
    fuel: "FREE",
    installCmd: "npx @pai/cli add pi-datalab-evals",
    endpoint: "/api/evals",
    sampleArgs: { suite: "truth-check", channel: "earn.axiomid.app" },
    title: {
      en: "Pi DataLab Truth-Check Evals",
      ar: "تقييمات Pi DataLab ومكافآت Earn",
      zh: "Pi DataLab 真实性评测与赏金",
      hi: "Pi DataLab ट्रुथ-चेक मूल्यांकन",
    },
    summary: {
      en: "Route human-in-the-loop agent evals to KYA-verified Pioneers on earn.axiomid.app with PI rewards.",
      ar: "توجيه مهام تقييم الوكلاء إلى روّاد Pi الموثّقين بـ KYA على earn.axiomid.app بمكافآت PI.",
      zh: "将人工评估任务路由至 earn.axiomid.app 上通过 KYA 认证的先驱并结算 PI 奖励。",
      hi: "earn.axiomid.app पर KYA-सत्यापित पायनियर्स को एजेंट इवैल्यूएशन और PI रिवॉर्ड भेजें।",
    },
  },
];

const UNIFIED_MCP_CONFIG: Record<McpClientTab, { label: string; pathHint: string; json: string }> = {
  antigravity: {
    label: "Antigravity",
    pathHint: ".agents/plugins/pi-developers/mcp_config.json",
    json: `{
  "mcpServers": {
    "pi-developers": {
      "url": "https://developers.minepi.com/mcp"
    },
    "pai-mcp": {
      "url": "https://mcp.axiomid.app/mcp"
    }
  }
}`,
  },
  cursor: {
    label: "Cursor",
    pathHint: ".cursor/mcp.json",
    json: `{
  "mcpServers": {
    "pi-developers": {
      "url": "https://developers.minepi.com/mcp"
    },
    "pai-mcp": {
      "url": "https://mcp.axiomid.app/mcp"
    }
  }
}`,
  },
  claude: {
    label: "Claude Code",
    pathHint: ".mcp.json",
    json: `{
  "mcpServers": {
    "pi-developers": {
      "type": "http",
      "url": "https://developers.minepi.com/mcp"
    },
    "pai-mcp": {
      "type": "http",
      "url": "https://mcp.axiomid.app/mcp"
    }
  }
}`,
  },
};

const STUDIO_COPY: Record<
  Language,
  {
    skillsTitle: string;
    skillsSubtitle: string;
    searchPlaceholder: string;
    categories: Record<SkillCategory, string>;
    copyCli: string;
    copied: string;
    runTool: string;
    emptySearch: string;
    mcpBadge: string;
    mcpTitle: string;
    mcpSubtitle: string;
    configHeading: string;
    copyConfig: string;
    quickDispatch: string;
  }
> = {
  en: {
    skillsTitle: "PAI Skills Registry · Interactive Studio",
    skillsSubtitle: "Discover, copy, and live-test x402-metered SKILL.md capabilities right inside AuraOS.",
    searchPlaceholder: "Filter skills by name, protocol, or capability...",
    categories: {
      all: "All (6)",
      "pi-network": "Pi Network",
      security: "KYA & Security",
      engineering: "Memory & Core",
      datalab: "DataLab & Earn",
    },
    copyCli: "Copy CLI",
    copied: "Copied ✓",
    runTool: "Run MCP",
    emptySearch: "No matching skills found — try another keyword.",
    mcpBadge: "π OFFICIAL PI DEVELOPERS MCP COMPATIBLE",
    mcpTitle: "Federated MCP Hub (PAI MCP × Pi Developers MCP)",
    mcpSubtitle:
      "Connect Antigravity, Cursor, or Claude Code to both mcp.axiomid.app and https://developers.minepi.com/mcp (OAuth 2.1 PKCE S256) to manage *.axiomid.app in natural language.",
    configHeading: "One-Click Federated mcp_config.json",
    copyConfig: "Copy Config",
    quickDispatch: "Live JSON-RPC 2.0 Quick Probes",
  },
  ar: {
    skillsTitle: "متجر مهارات باي · الاستوديو التفاعلي",
    skillsSubtitle: "اكتشف وانسخ وجرّب مهارات SKILL.md المدعومة بوقود Pi x402 مباشرة داخل AuraOS.",
    searchPlaceholder: "ابحث في المهارات بالاسم أو البروتوكول...",
    categories: {
      all: "الكل (6)",
      "pi-network": "شبكة Pi",
      security: "KYA والأمان",
      engineering: "الذاكرة والنواة",
      datalab: "DataLab والأرباح",
    },
    copyCli: "نسخ الأمر",
    copied: "تم النسخ ✓",
    runTool: "تشغيل MCP",
    emptySearch: "لا توجد مهارات مطابقة — جرّب كلمة بحث أخرى.",
    mcpBadge: "π متوافق رسمياً مع خادم Pi Developers MCP",
    mcpTitle: "مركز MCP الموحّد (PAI MCP × Pi Developers MCP)",
    mcpSubtitle:
      "اربط Antigravity أو Cursor أو Claude Code مع mcp.axiomid.app وhttps://developers.minepi.com/mcp (مصادقة OAuth 2.1 PKCE) لإدارة تطبيقات *.axiomid.app باللغة الطبيعية.",
    configHeading: "إعداد mcp_config.json الموحّد بنقرة واحدة",
    copyConfig: "نسخ الإعداد",
    quickDispatch: "اختبارات JSON-RPC 2.0 الفورية",
  },
  zh: {
    skillsTitle: "PAI 技能库 · 交互式工作室",
    skillsSubtitle: "在 AuraOS 内直接搜索、复制并实时测试支持 Pi x402 计费的 SKILL.md 能力。",
    searchPlaceholder: "按名称、协议或能力筛选技能...",
    categories: {
      all: "全部 (6)",
      "pi-network": "Pi 网络",
      security: "KYA 与安全",
      engineering: "记忆与核心",
      datalab: "DataLab 与收益",
    },
    copyCli: "复制命令",
    copied: "已复制 ✓",
    runTool: "运行 MCP",
    emptySearch: "未找到匹配技能 — 请尝试其他关键词。",
    mcpBadge: "π 官方 Pi Developers MCP 兼容",
    mcpTitle: "联合 MCP 枢纽 (PAI MCP × Pi Developers MCP)",
    mcpSubtitle:
      "在 Antigravity、Cursor 或 Claude Code 中同时连接 mcp.axiomid.app 与 https://developers.minepi.com/mcp (OAuth 2.1 PKCE)，用自然语言管理 *.axiomid.app。",
    configHeading: "一键复制联合 mcp_config.json",
    copyConfig: "复制配置",
    quickDispatch: "实时 JSON-RPC 2.0 快速探测",
  },
  hi: {
    skillsTitle: "PAI स्किल्स रजिस्ट्री · इंटरैक्टिव स्टूडियो",
    skillsSubtitle: "AuraOS के भीतर ही Pi x402 SKILL.md क्षमताएं खोजें, कॉपी करें और लाइव टेस्ट करें।",
    searchPlaceholder: "नाम, प्रोटोकॉल या क्षमता से स्किल खोजें...",
    categories: {
      all: "सभी (6)",
      "pi-network": "Pi नेटवर्क",
      security: "KYA और सुरक्षा",
      engineering: "मेमोरी और कोर",
      datalab: "DataLab और अर्न",
    },
    copyCli: "CLI कॉपी करें",
    copied: "कॉपी किया ✓",
    runTool: "MCP चलाएं",
    emptySearch: "कोई मिलान स्किल नहीं मिला — दूसरा शब्द आज़माएं।",
    mcpBadge: "π आधिकारिक Pi Developers MCP संगत",
    mcpTitle: "एकीकृत MCP हब (PAI MCP × Pi Developers MCP)",
    mcpSubtitle:
      "*.axiomid.app को प्राकृतिक भाषा में प्रबंधित करने के लिए Antigravity, Cursor या Claude Code को mcp.axiomid.app और https://developers.minepi.com/mcp से जोड़ें।",
    configHeading: "एक-क्लिक एकीकृत mcp_config.json",
    copyConfig: "कॉन्फ़िग कॉपी करें",
    quickDispatch: "लाइव JSON-RPC 2.0 त्वरित परीक्षण",
  },
};

export interface SkillsMcpStudioPanelProps {
  mode: "skills" | "mcp";
  lang: Language;
  calling: boolean;
  onInvokeTool: (
    toolName: string,
    endpoint: string,
    sampleArgs: Record<string, string | number | boolean>,
  ) => void;
}

export const SkillsMcpStudioPanel = memo(function SkillsMcpStudioPanel({
  mode,
  lang,
  calling,
  onInvokeTool,
}: SkillsMcpStudioPanelProps) {
  const copy = STUDIO_COPY[lang] ?? STUDIO_COPY.en;
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<SkillCategory>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [clientTab, setClientTab] = useState<McpClientTab>("antigravity");
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  const filteredSkills = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CURATED_SKILLS.filter((skill) => {
      if (category !== "all" && skill.category !== category) return false;
      if (!q) return true;
      return (
        skill.name.toLowerCase().includes(q) ||
        skill.title[lang].toLowerCase().includes(q) ||
        skill.summary[lang].toLowerCase().includes(q) ||
        skill.category.toLowerCase().includes(q)
      );
    });
  }, [category, lang, query]);

  const handleCopy = async (id: string, text: string) => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(text);
      }
      setCopiedId(id);
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        copyTimerRef.current = null;
        setCopiedId((curr) => (curr === id ? null : curr));
      }, 1800);
    } catch {
      // Ignore restricted clipboard contexts
    }
  };

  if (mode === "skills") {
    return (
      <div data-testid="skills-interactive-studio" className="space-y-3.5 [contain:layout_style]">
        <div className="rounded-2xl border border-emerald-400/25 bg-gradient-to-br from-emerald-500/12 via-cyan-500/8 to-transparent p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-300" />
              <h3 className="font-sans text-xs sm:text-sm font-bold text-white">
                {copy.skillsTitle}
              </h3>
            </div>
            <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-200">
              SKILL.md · x402
            </span>
          </div>
          <p className="font-sans text-xs text-white/65 leading-relaxed">
            {copy.skillsSubtitle}
          </p>

          {/* Search & Category Filter */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute start-3 top-2.5 h-3.5 w-3.5 text-white/55" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                data-testid="skills-studio-search"
                placeholder={copy.searchPlaceholder}
                className="w-full rounded-xl border border-white/12 bg-black/45 py-2 ps-8 pe-3 font-sans text-xs text-white placeholder:text-white/45 focus:border-emerald-400/45 focus:outline-none focus:ring-2 focus:ring-emerald-400/30"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Skill categories">
            {(["all", "pi-network", "security", "engineering", "datalab"] as const).map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  data-testid={`skills-cat-${cat}`}
                  aria-pressed={active}
                  onClick={() => setCategory(cat)}
                  className={`rounded-full border px-2.5 py-1 font-mono text-[10px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                    active
                      ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                      : "border-white/10 bg-white/[0.04] text-white/60 hover:bg-white/[0.09] hover:text-white"
                  }`}
                >
                  {copy.categories[cat]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Curated Skill Cards */}
        {filteredSkills.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-black/40 p-6 text-center font-sans text-xs text-white/50">
            {copy.emptySearch}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {filteredSkills.map((skill) => (
              <div
                key={skill.id}
                data-testid={`skill-card-${skill.id}`}
                className="group flex flex-col justify-between gap-2.5 rounded-xl border border-white/10 bg-[#0b101d]/80 p-3.5 transition-colors hover:border-emerald-400/35 hover:bg-[#0e1526] [content-visibility:auto] [contain:layout_style_paint]"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md border border-emerald-400/30 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-200">
                      {skill.tier}
                    </span>
                    <span className="font-mono text-[10px] text-amber-300">
                      {skill.fuel}
                    </span>
                  </div>
                  <div className="font-sans text-xs font-semibold text-white">
                    {skill.title[lang]}
                  </div>
                  <p className="font-sans text-[11px] leading-snug text-white/60">
                    {skill.summary[lang]}
                  </p>
                  <div className="flex items-center gap-1.5 rounded-lg bg-black/55 px-2 py-1 font-mono text-[10px] text-cyan-200/90 truncate">
                    <Terminal className="h-3 w-3 shrink-0 text-white/40" />
                    <span className="truncate">{skill.installCmd}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-white/[0.08] pt-2">
                  <button
                    type="button"
                    data-testid={`skill-copy-${skill.id}`}
                    onClick={() => void handleCopy(skill.id, skill.installCmd)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/[0.05] px-2.5 py-1 font-mono text-[10px] text-white/75 transition-colors hover:bg-white/[0.12] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    {copiedId === skill.id ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-300" />
                        {copy.copied}
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        {copy.copyCli}
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={calling}
                    data-testid={`skill-run-${skill.id}`}
                    onClick={() => onInvokeTool(skill.toolName, skill.endpoint, skill.sampleArgs)}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-1 font-mono text-[10px] font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/30 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                  >
                    <Play className="h-3 w-3" />
                    {copy.runTool}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Dedicated MCP Federation Studio (`mode === "mcp"`)
  const activeClient = UNIFIED_MCP_CONFIG[clientTab];
  return (
    <div data-testid="mcp-federation-studio" className="space-y-3.5 [contain:layout_style]">
      {/* Official Pi Developers MCP Compatibility Hero */}
      <div className="rounded-2xl border border-purple-400/35 bg-gradient-to-br from-purple-500/15 via-indigo-500/10 to-cyan-500/10 p-4 space-y-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full border border-purple-400/45 bg-purple-500/20 px-2.5 py-0.5 font-mono text-[10px] font-bold text-purple-200">
            <Cpu className="h-3 w-3" />
            {copy.mcpBadge}
          </span>
          <span className="rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] text-cyan-200">
            OAuth 2.1 · PKCE S256
          </span>
          <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-200">
            Streamable HTTP
          </span>
        </div>
        <h3 className="font-sans text-xs sm:text-sm font-bold text-white">
          {copy.mcpTitle}
        </h3>
        <p className="font-sans text-xs text-white/70 leading-relaxed">
          {copy.mcpSubtitle}
        </p>

        {/* Live Federated Endpoint Chips */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
          {[
            { label: "Pi Developers MCP", host: "developers.minepi.com/mcp", tone: "text-purple-200 border-purple-400/30 bg-purple-500/10" },
            { label: "PAI MCP Gateway", host: "mcp.axiomid.app/mcp", tone: "text-cyan-200 border-cyan-400/30 bg-cyan-500/10" },
            { label: "PiVerify KYA", host: "piverify.axiomid.app", tone: "text-emerald-200 border-emerald-400/30 bg-emerald-500/10" },
          ].map((node) => (
            <div
              key={node.host}
              className={`rounded-xl border px-3 py-2 font-mono ${node.tone}`}
            >
              <div className="flex items-center gap-1.5 text-[10px] font-bold">
                <ShieldCheck className="h-3 w-3 shrink-0" />
                <span className="truncate">{node.label}</span>
              </div>
              <div className="mt-0.5 truncate text-[10px] opacity-80">{node.host}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Unified Client Configuration Copy Panel */}
      <div className="rounded-2xl border border-white/12 bg-[#0b101d]/85 p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-bold text-white">
            {copy.configHeading}
          </span>
          <div className="flex items-center gap-1" role="tablist" aria-label="MCP client config">
            {(["antigravity", "cursor", "claude"] as const).map((tab) => {
              const selected = clientTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  data-testid={`mcp-client-tab-${tab}`}
                  onClick={() => setClientTab(tab)}
                  className={`rounded-lg border px-2 py-0.5 font-mono text-[10px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                    selected
                      ? "border-cyan-400/50 bg-cyan-500/20 text-cyan-200"
                      : "border-white/10 bg-white/[0.04] text-white/60 hover:text-white"
                  }`}
                >
                  {UNIFIED_MCP_CONFIG[tab].label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-white/50">
          <span className="truncate">{activeClient.pathHint}</span>
          <button
            type="button"
            data-testid="mcp-copy-unified-config"
            onClick={() => void handleCopy(`cfg-${clientTab}`, activeClient.json)}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-1 text-cyan-200 hover:bg-cyan-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            {copiedId === `cfg-${clientTab}` ? (
              <>
                <Check className="h-3 w-3 text-emerald-300" />
                {copy.copied}
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                {copy.copyConfig}
              </>
            )}
          </button>
        </div>

        <pre className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#050811] p-3 font-mono text-[11px] leading-relaxed text-cyan-200">
          {activeClient.json}
        </pre>
      </div>

      {/* Live Quick Probes */}
      <div className="space-y-2">
        <div className="font-mono text-[10px] uppercase tracking-wider text-purple-300/80">
          {copy.quickDispatch}
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "probe-pi-mcp", label: "pi_developers_mcp_status", endpoint: "/mcp.json", args: { server: "pi-developers", url: "https://developers.minepi.com/mcp" } },
              { id: "probe-tools", label: "tools/list", endpoint: "/mcp.json", args: { jsonrpc: "2.0", method: "tools/list" } },
              { id: "probe-piverify", label: "piverify_kya_delegate", endpoint: "/mcp.json", args: { authChannel: "pi_signin", didFormat: "did:axiom:pi:<uid>" } },
              { id: "probe-agent", label: "agent.json", endpoint: "/agent.json", args: { includeSubdomains: true } },
            ] as Array<{ id: string; label: string; endpoint: string; args: Record<string, string | number | boolean> }>
          ).map((probe) => (
            <button
              key={probe.id}
              type="button"
              disabled={calling}
              data-testid={`mcp-quick-${probe.id}`}
              onClick={() => onInvokeTool(probe.label, probe.endpoint, probe.args)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-purple-400/35 bg-purple-500/15 px-3 py-1.5 font-mono text-[10px] font-semibold text-purple-200 transition-colors hover:bg-purple-500/25 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
            >
              <Play className="h-3 w-3" />
              {probe.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
});
