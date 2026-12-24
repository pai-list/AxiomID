"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Globe,
  Play,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { useLanguage, type Language } from "@/app/context/language-context";
import { StatusBar } from "@/components/os/StatusBar";

interface ExplorerStats {
  registeredUsers: number;
  totalAgents: number;
  activeAgents: number;
  totalPayments: number;
  totalXpEarned: number;
}

interface ExplorerNode {
  id: string;
  piUsername: string | null;
  walletAddress: string;
  did: string | null;
  tier: string;
  xp: number;
  agent: {
    name: string;
    status: string;
  } | null;
}

interface ExplorerPayload {
  stats: ExplorerStats;
  activeNodes: ExplorerNode[];
  tierDistribution: Record<string, number>;
}

interface HealthService {
  name: string;
  status: "ONLINE" | "DEGRADED" | "OFFLINE";
  latencyMs: number;
}

interface HealthPayload {
  status: "healthy" | "degraded";
  services: HealthService[];
  timestamp: string;
}

interface TelemetrySkill {
  id: string;
  name?: string;
  layer?: string;
  status?: string;
  latency?: number;
  up?: boolean;
}

interface TelemetryPayload {
  globalWorkspace?: {
    attention?: number;
    consciousness?: string;
    activeAgents?: number;
    totalProbes?: number;
    degraded?: boolean;
  };
  skills?: TelemetrySkill[];
  timestamp?: string;
}

interface AgentManifestPayload {
  name?: string;
  protocol?: string;
  universal_entry_point?: string;
  discovery?: string[];
}

interface McpServerEntry {
  name?: string;
  url?: string;
  tools?: Array<{ name?: string }>;
}

interface McpManifestPayload {
  name?: string;
  version?: string;
  protocol?: string;
  servers?: McpServerEntry[];
}

interface OrchestrateStep {
  step: number;
  phase: string;
  status: string;
  detail: string;
}

interface OrchestrateRunResult {
  runId: string;
  status: string;
  agentName: string;
  mode: string;
  objective: string;
  steps: OrchestrateStep[];
  timestamp: string;
}

interface AgencyCopy {
  badge: string;
  title: string;
  subtitle: string;
  backToAura: string;
  refresh: string;
  refreshing: string;
  zeroMockPill: string;
  registeredUsers: string;
  totalAgents: string;
  activeSuffix: string;
  totalPayments: string;
  totalXp: string;
  explorerError: string;
  retry: string;
  activeNodesTitle: string;
  activeNodesEmpty: string;
  noAgentAttached: string;
  healthTitle: string;
  healthUnavailable: string;
  telemetryTitle: string;
  telemetryUnavailable: string;
  attentionLabel: string;
  stateLabel: string;
  probesLabel: string;
  manifestTitle: string;
  manifestUnavailable: string;
  protocolLabel: string;
  mcpVersionLabel: string;
  mcpToolsLabel: string;
  discoveryLabel: string;
  orchestrateTitle: string;
  orchestrateDesc: string;
  agentNameLabel: string;
  modeLabel: string;
  modeSupervised: string;
  modeAutonomous: string;
  modeManual: string;
  objectiveLabel: string;
  objectivePlaceholder: string;
  dispatchBtn: string;
  dispatching: string;
  objectiveRequired: string;
  runRecordedTitle: string;
  portalsTitle: string;
  portalsSubtitle: string;
  lastSynced: string;
}

const AGENCY_COPY: Record<Language, AgencyCopy> = {
  en: {
    badge: "LIVE · ZERO MOCK DATA",
    title: "AI Agency Studio",
    subtitle:
      "Real-time agent orchestration console backed directly by AxiomID database metrics, live service health, Gspace edge telemetry, and persisted AgentLog runs.",
    backToAura: "AuraOS Desktop",
    refresh: "Refresh Live Data",
    refreshing: "Refreshing…",
    zeroMockPill: "Direct APIs · No Demo Fallbacks",
    registeredUsers: "Registered Users",
    totalAgents: "Deployed Agents",
    activeSuffix: "active",
    totalPayments: "Pi Payments",
    totalXp: "Total XP Earned",
    explorerError: "Explorer database metrics are currently unreachable.",
    retry: "Retry",
    activeNodesTitle: "Live Network Nodes",
    activeNodesEmpty: "No active network nodes have been recorded in the database yet.",
    noAgentAttached: "No agent attached",
    healthTitle: "Live Service Health",
    healthUnavailable: "Service health endpoint (/api/health) is unreachable.",
    telemetryTitle: "Gspace Edge Telemetry",
    telemetryUnavailable: "Upstream telemetry (gspace.axiomid.app) is currently unavailable.",
    attentionLabel: "Attention",
    stateLabel: "State",
    probesLabel: "Healthy Probes",
    manifestTitle: "Verified Protocol & MCP Manifest",
    manifestUnavailable: "Protocol manifests (/agent.json, /mcp.json) could not be loaded.",
    protocolLabel: "Protocol",
    mcpVersionLabel: "MCP Version",
    mcpToolsLabel: "Exposed Tools",
    discoveryLabel: "Discovery",
    orchestrateTitle: "Dispatch Live Orchestration Run",
    orchestrateDesc:
      "Persists a real supervised, autonomous, or manual run directly into AgentLog via POST /api/agent/orchestrate.",
    agentNameLabel: "Agent Name",
    modeLabel: "Execution Mode",
    modeSupervised: "Supervised",
    modeAutonomous: "Autonomous",
    modeManual: "Manual",
    objectiveLabel: "Objective",
    objectivePlaceholder: "Describe the real task or verification objective for the agent run…",
    dispatchBtn: "Dispatch Run",
    dispatching: "Dispatching…",
    objectiveRequired: "Please enter an objective before dispatching.",
    runRecordedTitle: "Persisted Run Recorded",
    portalsTitle: "Connected Ecosystem Portals",
    portalsSubtitle: "Real live services linked to agency.axiomid.app (no fake store listings).",
    lastSynced: "Last sync",
  },
  ar: {
    badge: "مباشر · صفر بيانات وهمية",
    title: "استوديو الوكالة الذكية",
    subtitle:
      "لوحة تنسيق الوكلاء الحية المتصلة مباشرة بقاعدة بيانات AxiomID وفحص صحة الخدمات وقياس Gspace وسجل التشغيل الفعلي AgentLog.",
    backToAura: "سطح مكتب AuraOS",
    refresh: "تحديث البيانات الحية",
    refreshing: "جارٍ التحديث…",
    zeroMockPill: "واجهات API حقيقية · بلا بيانات تجريبية",
    registeredUsers: "المستخدمون المسجلون",
    totalAgents: "الوكلاء المسجلون",
    activeSuffix: "نشط",
    totalPayments: "مدفوعات Pi",
    totalXp: "إجمالي نقاط XP",
    explorerError: "تعذّر الوصول إلى إحصاءات قاعدة البيانات (/api/explorer) حالياً.",
    retry: "إعادة المحاولة",
    activeNodesTitle: "عُقد الشبكة الحية",
    activeNodesEmpty: "لا توجد عُقد نشطة مسجلة في قاعدة البيانات بعد.",
    noAgentAttached: "لا يوجد وكيل مرتبط",
    healthTitle: "صحة الخدمات الحية",
    healthUnavailable: "تعذّر الوصول إلى نقطة صحة الخدمات (/api/health).",
    telemetryTitle: "قياس حافة Gspace الحي",
    telemetryUnavailable: "قياس Gspace الخارجي (gspace.axiomid.app) غير متاح حالياً.",
    attentionLabel: "الانتباه",
    stateLabel: "الحالة",
    probesLabel: "الفحوصات السليمة",
    manifestTitle: "بيان البروتوكول و MCP الموثق",
    manifestUnavailable: "تعذّر تحميل ملفات البيان (/agent.json، /mcp.json).",
    protocolLabel: "البروتوكول",
    mcpVersionLabel: "إصدار MCP",
    mcpToolsLabel: "الأدوات المتاحة",
    discoveryLabel: "الاستكشاف",
    orchestrateTitle: "إرسال مهمة تنسيق حقيقية",
    orchestrateDesc:
      "يسجل مهمة تشغيل فعلية (بإشراف، ذاتية، أو يدوية) مباشرة داخل قاعدة البيانات عبر POST /api/agent/orchestrate.",
    agentNameLabel: "اسم الوكيل",
    modeLabel: "وضع التشغيل",
    modeSupervised: "بإشراف",
    modeAutonomous: "ذاتي",
    modeManual: "يدوي",
    objectiveLabel: "الهدف",
    objectivePlaceholder: "اكتب المهمة الحقيقية أو هدف التحقق لتشغيل الوكيل…",
    dispatchBtn: "إرسال المهمة",
    dispatching: "جارٍ الإرسال…",
    objectiveRequired: "يرجى كتابة هدف المهمة قبل الإرسال.",
    runRecordedTitle: "تم تسجيل التشغيل فعلياً",
    portalsTitle: "بوابات المنظومة المتصلة",
    portalsSubtitle: "خدمات حقيقية مرتبطة بـ agency.axiomid.app (بدون متاجر أو تراخيص وهمية).",
    lastSynced: "آخر مزامنة",
  },
  zh: {
    badge: "实时 · 零模拟数据",
    title: "AI 代理机构工作室",
    subtitle:
      "实时智能体编排控制台，直连 AxiomID 数据库指标、服务健康检查、Gspace 边缘遥测与 AgentLog 持久化任务。",
    backToAura: "AuraOS 桌面",
    refresh: "刷新实时数据",
    refreshing: "刷新中…",
    zeroMockPill: "直连 API · 无演示回退数据",
    registeredUsers: "注册用户",
    totalAgents: "已部署智能体",
    activeSuffix: "活跃",
    totalPayments: "Pi 支付数",
    totalXp: "累计 XP",
    explorerError: "当前无法访问浏览器数据库指标 (/api/explorer)。",
    retry: "重试",
    activeNodesTitle: "活跃网络节点",
    activeNodesEmpty: "数据库中暂无活跃网络节点记录。",
    noAgentAttached: "未绑定智能体",
    healthTitle: "实时服务健康",
    healthUnavailable: "无法访问服务健康接口 (/api/health)。",
    telemetryTitle: "Gspace 边缘遥测",
    telemetryUnavailable: "上游遥测 (gspace.axiomid.app) 当前不可用。",
    attentionLabel: "注意力",
    stateLabel: "状态",
    probesLabel: "正常探针",
    manifestTitle: "已验证协议与 MCP 清单",
    manifestUnavailable: "无法加载协议清单 (/agent.json, /mcp.json)。",
    protocolLabel: "协议",
    mcpVersionLabel: "MCP 版本",
    mcpToolsLabel: "公开工具数",
    discoveryLabel: "发现端点",
    orchestrateTitle: "下发实时编排任务",
    orchestrateDesc:
      "通过 POST /api/agent/orchestrate 将真实任务持久化记录至 AgentLog。",
    agentNameLabel: "智能体名称",
    modeLabel: "执行模式",
    modeSupervised: "监督模式",
    modeAutonomous: "自主模式",
    modeManual: "手动模式",
    objectiveLabel: "任务目标",
    objectivePlaceholder: "请输入真实的任务或验证目标…",
    dispatchBtn: "下发任务",
    dispatching: "提交中…",
    objectiveRequired: "请先输入任务目标。",
    runRecordedTitle: "任务已写入数据库",
    portalsTitle: "已连接的生态门户",
    portalsSubtitle: "与 agency.axiomid.app 关联的真实在线服务（无虚假商品列表）。",
    lastSynced: "最近同步",
  },
  hi: {
    badge: "लाइव · शून्य मॉक डेटा",
    title: "AI एजेंसी स्टूडियो",
    subtitle:
      "AxiomID डेटाबेस मेट्रिक्स, लाइव सेवा स्वास्थ्य, Gspace एज टेलीमेट्री और वास्तविक AgentLog रन से जुड़ा रीयल-टाइम ऑर्केस्ट्रेशन कंसोल।",
    backToAura: "AuraOS डेस्कटॉप",
    refresh: "लाइव डेटा रीफ़्रेश करें",
    refreshing: "रीफ़्रेश हो रहा है…",
    zeroMockPill: "सीधे API · कोई डेमो फ़ॉलबैक नहीं",
    registeredUsers: "पंजीकृत उपयोगकर्ता",
    totalAgents: "डिप्लॉय किए गए एजेंट",
    activeSuffix: "सक्रिय",
    totalPayments: "Pi भुगतान",
    totalXp: "कुल XP",
    explorerError: "डेटाबेस एक्सप्लोरर मेट्रिक्स (/api/explorer) अभी उपलब्ध नहीं हैं।",
    retry: "पुनः प्रयास करें",
    activeNodesTitle: "लाइव नेटवर्क नोड्स",
    activeNodesEmpty: "डेटाबेस में अभी तक कोई सक्रिय नेटवर्क नोड दर्ज नहीं है।",
    noAgentAttached: "कोई एजेंट संबद्ध नहीं",
    healthTitle: "लाइव सेवा स्वास्थ्य",
    healthUnavailable: "सेवा स्वास्थ्य एंडपॉइंट (/api/health) उपलब्ध नहीं है।",
    telemetryTitle: "Gspace एज टेलीमेट्री",
    telemetryUnavailable: "अपस्ट्रीम टेलीमेट्री (gspace.axiomid.app) अभी अनुपलब्ध है।",
    attentionLabel: "ध्यान",
    stateLabel: "स्थिति",
    probesLabel: "सक्रिय प्रोब्स",
    manifestTitle: "सत्यापित प्रोटोकॉल और MCP मैनिफेस्ट",
    manifestUnavailable: "प्रोटोकॉल मैनिफेस्ट (/agent.json, /mcp.json) लोड नहीं हो सके।",
    protocolLabel: "प्रोटोकॉल",
    mcpVersionLabel: "MCP संस्करण",
    mcpToolsLabel: "उपलब्ध टूल्स",
    discoveryLabel: "डिस्कवरी",
    orchestrateTitle: "लाइव ऑर्केस्ट्रेशन रन भेजें",
    orchestrateDesc:
      "POST /api/agent/orchestrate के माध्यम से वास्तविक रन सीधे AgentLog डेटाबेस में सहेजता है।",
    agentNameLabel: "एजेंट का नाम",
    modeLabel: "निष्पादन मोड",
    modeSupervised: "सुपरवाइज्ड",
    modeAutonomous: "स्वायत्त",
    modeManual: "मैनुअल",
    objectiveLabel: "उद्देश्य",
    objectivePlaceholder: "एजेंट रन के लिए वास्तविक कार्य या सत्यापन उद्देश्य लिखें…",
    dispatchBtn: "रन भेजें",
    dispatching: "भेजा जा रहा है…",
    objectiveRequired: "कृपया भेजने से पहले एक उद्देश्य दर्ज करें।",
    runRecordedTitle: "रन डेटाबेस में दर्ज हुआ",
    portalsTitle: "जुड़े हुए इकोसिस्टम पोर्टल",
    portalsSubtitle: "agency.axiomid.app से जुड़ी वास्तविक लाइव सेवाएँ।",
    lastSynced: "अंतिम सिंक",
  },
};

const ECOSYSTEM_PORTALS: ReadonlyArray<{
  id: string;
  host: string;
  href: string;
  labels: Record<Language, string>;
}> = [
  {
    id: "pai",
    host: "pai.axiomid.app",
    href: "https://pai.axiomid.app",
    labels: { en: "PAI Agent", ar: "وكيل باي", zh: "PAI 智能体", hi: "PAI एजेंट" },
  },
  {
    id: "gspace",
    host: "gspace.axiomid.app",
    href: "https://gspace.axiomid.app",
    labels: { en: "PAI Gspace", ar: "مساحة باي", zh: "PAI 工作区", hi: "PAI जीस्पेस" },
  },
  {
    id: "mcp",
    host: "mcp.axiomid.app",
    href: "https://mcp.axiomid.app",
    labels: { en: "MCP Gateway", ar: "بوابة MCP", zh: "MCP 网关", hi: "MCP गेटवे" },
  },
  {
    id: "skills",
    host: "skills.axiomid.app",
    href: "https://skills.axiomid.app",
    labels: { en: "PAI Skills", ar: "مهارات باي", zh: "PAI 技能", hi: "PAI स्किल्स" },
  },
  {
    id: "claim",
    host: "axiomid.app/claim",
    href: "https://www.axiomid.app/claim",
    labels: { en: "Claim Sovereign DID", ar: "إصدار هوية DID", zh: "申领主权 DID", hi: "DID प्राप्त करें" },
  },
  {
    id: "desktop",
    host: "www.axiomid.app",
    href: "https://www.axiomid.app",
    labels: { en: "AuraOS Desktop", ar: "سطح مكتب AuraOS", zh: "AuraOS 桌面", hi: "AuraOS डेस्कटॉप" },
  },
];

function isSupportedLanguage(value: string | null | undefined): value is Language {
  return value === "en" || value === "ar" || value === "zh" || value === "hi";
}

function isTrustedOrigin(origin: string): boolean {
  if (typeof window !== "undefined" && origin === window.location.origin) return true;
  try {
    const parsed = new URL(origin);
    return parsed.hostname === "axiomid.app" || parsed.hostname.endsWith(".axiomid.app");
  } catch {
    return false;
  }
}

function formatShortWallet(addr: string): string {
  if (addr.length <= 14) return addr;
  return `${addr.slice(0, 8)}…${addr.slice(-4)}`;
}

function statusPillClass(status: string): string {
  const upper = status.toUpperCase();
  if (upper === "ONLINE" || upper === "ACTIVE" || upper === "HEALTHY") {
    return "border-emerald-400/35 bg-emerald-500/15 text-emerald-300";
  }
  if (upper === "DEGRADED" || upper === "INACTIVE") {
    return "border-amber-400/35 bg-amber-500/15 text-amber-300";
  }
  return "border-rose-400/35 bg-rose-500/15 text-rose-300";
}

function subscribeNoop() {
  return () => {};
}

function getEmbedSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).has("embed");
}

function getServerEmbedSnapshot(): boolean {
  return false;
}

export function AgencyStudio({ embeddedOverride }: { embeddedOverride?: boolean }) {
  const { language, setLanguage } = useLanguage();
  const lang: Language = isSupportedLanguage(language) ? language : "en";
  const copy = AGENCY_COPY[lang];
  const isAr = lang === "ar";
  const setLanguageRef = useRef(setLanguage);

  useEffect(() => {
    setLanguageRef.current = setLanguage;
  }, [setLanguage]);

  const detectedEmbed = useSyncExternalStore(
    subscribeNoop,
    getEmbedSnapshot,
    getServerEmbedSnapshot,
  );
  const isEmbedded = embeddedOverride ?? detectedEmbed;
  const [loading, setLoading] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const [explorer, setExplorer] = useState<ExplorerPayload | null>(null);
  const [explorerError, setExplorerError] = useState<string | null>(null);

  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);

  const [telemetry, setTelemetry] = useState<TelemetryPayload | null>(null);
  const [telemetryError, setTelemetryError] = useState<string | null>(null);

  const [agentManifest, setAgentManifest] = useState<AgentManifestPayload | null>(null);
  const [mcpManifest, setMcpManifest] = useState<McpManifestPayload | null>(null);
  const [manifestError, setManifestError] = useState<string | null>(null);

  // Orchestration form state
  const [agentName, setAgentName] = useState("Axiom Fleet");
  const [mode, setMode] = useState<"supervised" | "autonomous" | "manual">("supervised");
  const [objective, setObjective] = useState("");
  const [dispatching, setDispatching] = useState(false);
  const [dispatchError, setDispatchError] = useState<string | null>(null);
  const [runResult, setRunResult] = useState<OrchestrateRunResult | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const qpLang = params.get("lang");
    if (isSupportedLanguage(qpLang)) {
      setLanguageRef.current(qpLang);
    }

    const onMessage = (event: MessageEvent) => {
      if (!isTrustedOrigin(event.origin)) return;
      const data = event.data as { type?: string; language?: string } | null;
      if (data?.type === "AURA_LANG_CHANGE" && isSupportedLanguage(data.language)) {
        setLanguageRef.current(data.language);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const fetchAllLive = useCallback(async () => {
    setLoading(true);

    const [explorerRes, healthRes, telemetryRes, agentRes, mcpRes] = await Promise.allSettled([
      fetch("/api/explorer", { cache: "no-store" }),
      fetch("/api/health", { cache: "no-store" }),
      fetch("/api/telemetry", { cache: "no-store" }),
      fetch("/agent.json", { cache: "no-store" }),
      fetch("/mcp.json", { cache: "no-store" }),
    ]);

    if (explorerRes.status === "fulfilled" && explorerRes.value.ok) {
      const json = (await explorerRes.value.json().catch(() => null)) as ExplorerPayload | null;
      if (json && json.stats) {
        setExplorer(json);
        setExplorerError(null);
      } else {
        setExplorer(null);
        setExplorerError("Malformed response");
      }
    } else {
      setExplorer(null);
      setExplorerError(
        explorerRes.status === "fulfilled" ? `HTTP ${explorerRes.value.status}` : "Network error",
      );
    }

    if (healthRes.status === "fulfilled" && healthRes.value.ok) {
      const json = (await healthRes.value.json().catch(() => null)) as HealthPayload | null;
      if (json && Array.isArray(json.services)) {
        setHealth(json);
        setHealthError(null);
      } else {
        setHealth(null);
        setHealthError("Malformed response");
      }
    } else {
      setHealth(null);
      setHealthError(
        healthRes.status === "fulfilled" ? `HTTP ${healthRes.value.status}` : "Network error",
      );
    }

    if (telemetryRes.status === "fulfilled" && telemetryRes.value.ok) {
      const json = (await telemetryRes.value.json().catch(() => null)) as TelemetryPayload | null;
      if (json && json.globalWorkspace) {
        setTelemetry(json);
        setTelemetryError(null);
      } else {
        setTelemetry(null);
        setTelemetryError("Malformed response");
      }
    } else {
      setTelemetry(null);
      setTelemetryError(
        telemetryRes.status === "fulfilled" ? `HTTP ${telemetryRes.value.status}` : "Network error",
      );
    }

    let gotAgent = false;
    let gotMcp = false;
    if (agentRes.status === "fulfilled" && agentRes.value.ok) {
      const json = (await agentRes.value.json().catch(() => null)) as AgentManifestPayload | null;
      if (json) {
        setAgentManifest(json);
        gotAgent = true;
      }
    } else {
      setAgentManifest(null);
    }

    if (mcpRes.status === "fulfilled" && mcpRes.value.ok) {
      const json = (await mcpRes.value.json().catch(() => null)) as McpManifestPayload | null;
      if (json) {
        setMcpManifest(json);
        gotMcp = true;
      }
    } else {
      setMcpManifest(null);
    }

    setManifestError(gotAgent || gotMcp ? null : "Unavailable");
    setLastSyncedAt(new Date().toISOString());
    setLoading(false);
  }, []);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void fetchAllLive();
    });
    return () => cancelAnimationFrame(id);
  }, [fetchAllLive]);

  const handleDispatch = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      const trimmedObjective = objective.trim();
      const trimmedName = agentName.trim() || "Axiom Fleet";
      if (!trimmedObjective) {
        setDispatchError(copy.objectiveRequired);
        return;
      }
      setDispatching(true);
      setDispatchError(null);
      setRunResult(null);

      try {
        const res = await fetch("/api/agent/orchestrate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            agentName: trimmedName,
            mode,
            objective: trimmedObjective,
          }),
        });
        const payload = (await res.json().catch(() => null)) as
          | (OrchestrateRunResult & { error?: { message?: string } | string })
          | null;

        if (!res.ok) {
          const msg =
            typeof payload?.error === "string"
              ? payload.error
              : payload?.error?.message || `HTTP ${res.status}`;
          setDispatchError(msg);
          return;
        }

        if (payload?.runId) {
          setRunResult(payload);
          setObjective("");
        } else {
          setDispatchError("Unexpected empty response from server.");
        }
      } catch (err) {
        setDispatchError(err instanceof Error ? err.message : "Network error");
      } finally {
        setDispatching(false);
      }
    },
    [agentName, copy.objectiveRequired, mode, objective],
  );

  const totalMcpTools = Array.isArray(mcpManifest?.servers)
    ? mcpManifest.servers.reduce(
        (sum, srv) => sum + (Array.isArray(srv.tools) ? srv.tools.length : 0),
        0,
      )
    : null;

  const healthyProbesCount = Array.isArray(telemetry?.skills)
    ? telemetry.skills.filter((s) => s.up ?? s.status === "ALIVE").length
    : null;

  const totalProbesCount = Array.isArray(telemetry?.skills) ? telemetry.skills.length : null;

  const syncTimeLabel = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : null;

  return (
    <div
      dir={isAr ? "rtl" : "ltr"}
      className={`mx-auto w-full max-w-6xl min-w-0 space-y-5 sm:space-y-6 ${
        isEmbedded ? "px-3 py-3 sm:px-4 sm:py-4" : ""
      }`}
    >
      {/* Hero Header */}
      <section className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-indigo-400/25 bg-[#0c1120]/85 p-4 sm:p-7 backdrop-blur-2xl shadow-[0_18px_56px_rgba(0,0,0,0.45)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-56 w-56 rounded-full bg-indigo-500/18 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-56 w-56 rounded-full bg-pink-500/12 blur-3xl"
        />
        <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-emerald-300 uppercase">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                {copy.badge}
              </span>
              <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 font-mono text-[10px] text-white/70">
                agency.axiomid.app
              </span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-white">
              {copy.title}
            </h1>
            <p className="max-w-2xl text-sm sm:text-base leading-relaxed text-slate-300">
              {copy.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void fetchAllLive()}
              disabled={loading}
              data-testid="agency-refresh-btn"
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-2 font-mono text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/25 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
              {loading ? copy.refreshing : copy.refresh}
            </button>
            {syncTimeLabel && (
              <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                {copy.lastSynced}: {syncTimeLabel}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Explorer Error Banner (Honest, Zero Mock Fallback) */}
      {explorerError && (
        <div
          role="alert"
          data-testid="agency-explorer-error"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-400/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
            <span>
              {copy.explorerError} ({explorerError})
            </span>
          </div>
          <button
            type="button"
            onClick={() => void fetchAllLive()}
            className="rounded-lg border border-rose-300/40 bg-rose-500/20 px-3 py-1.5 font-mono text-[11px] font-semibold text-white hover:bg-rose-500/30"
          >
            {copy.retry}
          </button>
        </div>
      )}

      {/* Real Database KPI Grid */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 sm:gap-4" aria-label="Live metrics">
        <div className="rounded-2xl border border-white/10 bg-[#0d1323]/80 p-3.5 sm:p-5 backdrop-blur-xl min-w-0">
          <div className="flex items-center gap-2 text-slate-400">
            <Users className="h-4 w-4 shrink-0 text-cyan-300" aria-hidden="true" />
            <span className="truncate font-mono text-[11px]">{copy.registeredUsers}</span>
          </div>
          <div
            data-testid="agency-stat-users"
            className="mt-2 text-2xl sm:text-3xl font-bold text-white tabular-nums"
          >
            {explorer ? explorer.stats.registeredUsers.toLocaleString() : "—"}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0d1323]/80 p-3.5 sm:p-5 backdrop-blur-xl min-w-0">
          <div className="flex items-center gap-2 text-slate-400">
            <Cpu className="h-4 w-4 shrink-0 text-indigo-300" aria-hidden="true" />
            <span className="truncate font-mono text-[11px]">{copy.totalAgents}</span>
          </div>
          <div className="mt-2 flex flex-wrap items-baseline gap-2">
            <span
              data-testid="agency-stat-agents"
              className="text-2xl sm:text-3xl font-bold text-white tabular-nums"
            >
              {explorer ? explorer.stats.totalAgents.toLocaleString() : "—"}
            </span>
            {explorer && (
              <span className="font-mono text-[11px] text-emerald-300 tabular-nums">
                {explorer.stats.activeAgents} {copy.activeSuffix}
              </span>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0d1323]/80 p-3.5 sm:p-5 backdrop-blur-xl min-w-0">
          <div className="flex items-center gap-2 text-slate-400">
            <Wallet className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
            <span className="truncate font-mono text-[11px]">{copy.totalPayments}</span>
          </div>
          <div
            data-testid="agency-stat-payments"
            className="mt-2 text-2xl sm:text-3xl font-bold text-white tabular-nums"
          >
            {explorer ? explorer.stats.totalPayments.toLocaleString() : "—"}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#0d1323]/80 p-3.5 sm:p-5 backdrop-blur-xl min-w-0">
          <div className="flex items-center gap-2 text-slate-400">
            <Sparkles className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
            <span className="truncate font-mono text-[11px]">{copy.totalXp}</span>
          </div>
          <div
            data-testid="agency-stat-xp"
            className="mt-2 text-2xl sm:text-3xl font-bold text-white tabular-nums"
          >
            {explorer ? explorer.stats.totalXpEarned.toLocaleString() : "—"}
          </div>
        </div>
      </section>

      {/* Main Split: Live Nodes + Live Health & Gspace Telemetry */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2 sm:gap-5">
        {/* Live Network Nodes */}
        <div className="rounded-2xl border border-white/10 bg-[#0d1323]/80 p-4 sm:p-5 backdrop-blur-xl min-w-0">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold text-white">
              <Users className="h-4 w-4 text-cyan-300" aria-hidden="true" />
              <span>{copy.activeNodesTitle}</span>
            </h2>
            {explorer && (
              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 font-mono text-[10px] text-slate-300 tabular-nums">
                {explorer.activeNodes.length}
              </span>
            )}
          </div>

          {!explorer ? (
            <p className="rounded-xl border border-white/10 bg-black/30 p-3.5 font-mono text-xs text-slate-400">
              {loading ? copy.refreshing : copy.explorerError}
            </p>
          ) : explorer.activeNodes.length === 0 ? (
            <p className="rounded-xl border border-white/10 bg-black/30 p-3.5 font-mono text-xs text-slate-400">
              {copy.activeNodesEmpty}
            </p>
          ) : (
            <ul className="space-y-2.5" data-testid="agency-nodes-list">
              {explorer.activeNodes.map((node) => (
                <li
                  key={node.id}
                  className="flex flex-col gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 min-[420px]:flex-row min-[420px]:items-center min-[420px]:justify-between"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-white">
                      {node.piUsername ? `@${node.piUsername}` : formatShortWallet(node.walletAddress)}
                    </div>
                    <div className="truncate font-mono text-[11px] text-slate-400">
                      {node.did ?? formatShortWallet(node.walletAddress)}
                    </div>
                    <div className="mt-1 font-mono text-[10px] text-cyan-300/90">
                      {node.agent ? node.agent.name : copy.noAgentAttached} · {node.tier}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-slate-200 tabular-nums">
                      {node.xp.toLocaleString()} XP
                    </span>
                    {node.agent && (
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${statusPillClass(
                          node.agent.status,
                        )}`}
                      >
                        {node.agent.status}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Service Health + Upstream Gspace Telemetry */}
        <div className="space-y-4 min-w-0">
          <div className="rounded-2xl border border-white/10 bg-[#0d1323]/80 p-4 sm:p-5 backdrop-blur-xl">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-semibold text-white">
                <Server className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                <span>{copy.healthTitle}</span>
              </h2>
              {health && (
                <span
                  className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${statusPillClass(
                    health.status,
                  )}`}
                >
                  {health.status}
                </span>
              )}
            </div>

            {healthError || !health ? (
              <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 font-mono text-xs text-amber-200">
                {copy.healthUnavailable} {healthError ? `(${healthError})` : ""}
              </p>
            ) : (
              <ul className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2" data-testid="agency-health-list">
                {health.services.map((svc) => (
                  <li
                    key={svc.name}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-white">{svc.name}</div>
                      <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                        {svc.latencyMs}ms
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${statusPillClass(
                        svc.status,
                      )}`}
                    >
                      {svc.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0d1323]/80 p-4 sm:p-5 backdrop-blur-xl">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-semibold text-white">
                <Activity className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                <span>{copy.telemetryTitle}</span>
              </h2>
              <a
                href="https://gspace.axiomid.app"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-mono text-[10px] text-cyan-300 hover:text-cyan-200"
              >
                gspace.axiomid.app
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>

            {telemetryError || !telemetry?.globalWorkspace ? (
              <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 font-mono text-xs text-amber-200">
                {copy.telemetryUnavailable} {telemetryError ? `(${telemetryError})` : ""}
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:gap-3" data-testid="agency-telemetry-grid">
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5 sm:p-3 text-center">
                  <div className="font-mono text-[10px] text-slate-400">{copy.attentionLabel}</div>
                  <div className="mt-1 text-base sm:text-xl font-bold text-cyan-300 tabular-nums">
                    {typeof telemetry.globalWorkspace.attention === "number"
                      ? `${telemetry.globalWorkspace.attention}%`
                      : "—"}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5 sm:p-3 text-center">
                  <div className="font-mono text-[10px] text-slate-400">{copy.stateLabel}</div>
                  <div className="mt-1 text-xs sm:text-base font-bold text-emerald-300 truncate">
                    {telemetry.globalWorkspace.consciousness ?? "—"}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5 sm:p-3 text-center">
                  <div className="font-mono text-[10px] text-slate-400">{copy.probesLabel}</div>
                  <div className="mt-1 text-base sm:text-xl font-bold text-white tabular-nums">
                    {healthyProbesCount !== null && totalProbesCount !== null
                      ? `${healthyProbesCount}/${totalProbesCount}`
                      : typeof telemetry.globalWorkspace.activeAgents === "number"
                        ? telemetry.globalWorkspace.activeAgents
                        : "—"}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Orchestration Dispatch Form + Verified Manifests */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3 sm:gap-5">
        <div className="rounded-2xl border border-indigo-400/25 bg-[#0d1323]/85 p-4 sm:p-6 backdrop-blur-xl lg:col-span-2 min-w-0">
          <h2 className="flex items-center gap-2 text-base sm:text-lg font-semibold text-white">
            <Play className="h-4 w-4 text-indigo-300" aria-hidden="true" />
            <span>{copy.orchestrateTitle}</span>
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">{copy.orchestrateDesc}</p>

          <form onSubmit={(e) => void handleDispatch(e)} className="mt-4 space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="font-mono text-[11px] text-slate-300">{copy.agentNameLabel}</span>
                <input
                  type="text"
                  value={agentName}
                  onChange={(e) => setAgentName(e.target.value)}
                  maxLength={80}
                  data-testid="agency-agent-name-input"
                  className="w-full min-h-[44px] rounded-xl border border-white/15 bg-black/40 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="font-mono text-[11px] text-slate-300">{copy.modeLabel}</span>
                <select
                  value={mode}
                  onChange={(e) =>
                    setMode(e.target.value as "supervised" | "autonomous" | "manual")
                  }
                  data-testid="agency-mode-select"
                  className="w-full min-h-[44px] rounded-xl border border-white/15 bg-black/40 px-3.5 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
                >
                  <option value="supervised">{copy.modeSupervised}</option>
                  <option value="autonomous">{copy.modeAutonomous}</option>
                  <option value="manual">{copy.modeManual}</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="font-mono text-[11px] text-slate-300">{copy.objectiveLabel}</span>
              <textarea
                rows={3}
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                maxLength={1000}
                placeholder={copy.objectivePlaceholder}
                data-testid="agency-objective-input"
                className="w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400"
              />
            </label>

            {dispatchError && (
              <div
                role="alert"
                data-testid="agency-dispatch-error"
                className="flex items-center gap-2 rounded-xl border border-rose-400/35 bg-rose-500/12 px-3 py-2.5 text-xs text-rose-200"
              >
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{dispatchError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={dispatching}
              data-testid="agency-dispatch-btn"
              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-indigo-300/40 bg-gradient-to-r from-indigo-500/80 to-pink-500/75 px-5 py-2.5 font-mono text-xs font-semibold text-white shadow-[0_8px_24px_rgba(99,102,241,0.3)] transition-all hover:brightness-110 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              {dispatching ? copy.dispatching : copy.dispatchBtn}
            </button>
          </form>

          {runResult && (
            <div
              data-testid="agency-run-result"
              className="mt-4 space-y-2.5 rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-4 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-emerald-200">
                <span className="flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                  {copy.runRecordedTitle}
                </span>
                <span className="font-mono text-[10px] text-emerald-100/80 break-all">
                  {runResult.runId}
                </span>
              </div>
              <p className="font-mono text-[11px] text-white/85 break-words">
                [{runResult.agentName}] ({runResult.mode}) — {runResult.objective}
              </p>
              <ul className="space-y-1 font-mono text-[10px] text-emerald-100/85">
                {runResult.steps.map((step) => (
                  <li key={step.step} className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-emerald-400/20 px-1.5 py-0.5 text-emerald-200">
                      #{step.step}
                    </span>
                    <span>{step.phase}</span>
                    <span className="text-slate-300">— {step.detail}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Protocol & MCP Discovery Summary */}
        <div className="rounded-2xl border border-white/10 bg-[#0d1323]/80 p-4 sm:p-5 backdrop-blur-xl min-w-0">
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-white">
            <ShieldCheck className="h-4 w-4 text-cyan-300" aria-hidden="true" />
            <span>{copy.manifestTitle}</span>
          </h2>

          {manifestError ? (
            <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 font-mono text-xs text-amber-200">
              {copy.manifestUnavailable}
            </p>
          ) : (
            <dl className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2 border-b border-white/5 pb-2">
                <dt className="text-slate-400">{copy.protocolLabel}</dt>
                <dd className="font-mono font-semibold text-cyan-200">
                  {agentManifest?.protocol ?? mcpManifest?.protocol ?? "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-b border-white/5 pb-2">
                <dt className="text-slate-400">{copy.mcpVersionLabel}</dt>
                <dd className="font-mono font-semibold text-white tabular-nums">
                  {mcpManifest?.version ?? "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-b border-white/5 pb-2">
                <dt className="text-slate-400">{copy.mcpToolsLabel}</dt>
                <dd className="font-mono font-semibold text-emerald-300 tabular-nums">
                  {totalMcpTools !== null ? totalMcpTools : "—"}
                </dd>
              </div>
              {Array.isArray(agentManifest?.discovery) && agentManifest.discovery.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <dt className="text-slate-400">{copy.discoveryLabel}</dt>
                  <dd className="flex flex-wrap gap-1.5">
                    {agentManifest.discovery.map((path) => (
                      <a
                        key={path}
                        href={path}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg border border-white/15 bg-white/5 px-2 py-1 font-mono text-[10px] text-cyan-200 hover:bg-white/10"
                      >
                        {path}
                      </a>
                    ))}
                  </dd>
                </div>
              )}
            </dl>
          )}
        </div>
      </section>

      {/* Connected Real Ecosystem Portals */}
      <section className="rounded-2xl border border-white/10 bg-[#0d1323]/75 p-4 sm:p-5 backdrop-blur-xl">
        <div className="mb-3 space-y-0.5">
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <Globe className="h-4 w-4 text-cyan-300" aria-hidden="true" />
            <span>{copy.portalsTitle}</span>
          </h2>
          <p className="text-xs text-slate-400">{copy.portalsSubtitle}</p>
        </div>
        <div className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2 lg:grid-cols-3">
          {ECOSYSTEM_PORTALS.map((portal) => (
            <a
              key={portal.id}
              href={portal.href}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex min-h-[48px] items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 transition-colors hover:border-cyan-400/40 hover:bg-cyan-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-white group-hover:text-cyan-200">
                  {portal.labels[lang]}
                </div>
                <div className="truncate font-mono text-[10px] text-slate-400">{portal.host}</div>
              </div>
              <ExternalLink
                className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-cyan-300"
                aria-hidden="true"
              />
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}

export function AgencyPageShell() {
  const { language } = useLanguage();
  const lang: Language = isSupportedLanguage(language) ? language : "en";
  const copy = AGENCY_COPY[lang];
  const isEmbedded = useSyncExternalStore(
    subscribeNoop,
    getEmbedSnapshot,
    getServerEmbedSnapshot,
  );

  if (isEmbedded) {
    return (
      <main
        id="main-content"
        role="main"
        className="relative min-h-dvh overflow-x-hidden bg-[#060913] pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        <AgencyStudio embeddedOverride />
      </main>
    );
  }

  return (
    <main
      id="main-content"
      role="main"
      className="relative min-h-dvh overflow-x-hidden bg-[#060913] px-3 pt-14 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-16 sm:pb-12"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.14),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(236,72,153,0.09),transparent_55%)]"
      />
      <StatusBar />
      <div className="mx-auto mb-3 max-w-6xl">
        <a
          href="https://www.axiomid.app"
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1 font-mono text-[11px] text-white/80 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {copy.backToAura}
        </a>
      </div>
      <AgencyStudio embeddedOverride={false} />
    </main>
  );
}
