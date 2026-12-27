"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  Activity,
  Bell,
  Check,
  CheckCircle2,
  Copy,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage, type Language } from "@/app/context/language-context";
import { BUS_EVENTS, emit, on } from "./agent-bus";
import { useAuraWindowSummary } from "./AuraWindowProvider";

export type CyberTeamId = "red-team" | "blue-team" | "red-hat" | "black-hat";

export interface ProbeResult {
  id: string;
  team: CyberTeamId;
  endpoint: string;
  method: string;
  status: number;
  latencyMs: number;
  verdict: "PASS" | "BLOCKED" | "FAIL" | "EXPOSED" | "WARN";
  ok: boolean;
  detail: string;
  checkedAt: string;
}

export interface SecurityNotification {
  id: string;
  team: CyberTeamId | "system";
  severity: "info" | "success" | "warning" | "critical";
  title: string;
  message: string;
  at: string;
}

interface TeamMeta {
  id: CyberTeamId;
  badgeClass: string;
  buttonClass: string;
  accentText: string;
}

const PROBE_TIMEOUT_MS = 6500;

const TEAMS: readonly TeamMeta[] = [
  {
    id: "red-team",
    badgeClass: "border-rose-500/40 bg-rose-500/15 text-rose-300",
    buttonClass: "border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-200",
    accentText: "text-rose-400",
  },
  {
    id: "black-hat",
    badgeClass: "border-amber-500/40 bg-amber-500/15 text-amber-300",
    buttonClass: "border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200",
    accentText: "text-amber-400",
  },
  {
    id: "blue-team",
    badgeClass: "border-cyan-500/40 bg-cyan-500/15 text-cyan-300",
    buttonClass: "border-cyan-500/30 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-200",
    accentText: "text-cyan-400",
  },
  {
    id: "red-hat",
    badgeClass: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
    buttonClass: "border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-200",
    accentText: "text-emerald-400",
  },
];

const TEAM_META_BY_ID: Record<CyberTeamId, TeamMeta> = TEAMS.reduce(
  (acc, team) => {
    acc[team.id] = team;
    return acc;
  },
  {} as Record<CyberTeamId, TeamMeta>,
);

function yieldAfterPaint(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => {
        setTimeout(resolve, 0);
      });
    } else {
      setTimeout(resolve, 0);
    }
  });
}

function yieldToMain(): Promise<void> {
  const maybeScheduler = (
    globalThis as typeof globalThis & {
      scheduler?: { yield?: () => Promise<void> };
    }
  ).scheduler;
  if (typeof maybeScheduler?.yield === "function") {
    return maybeScheduler.yield();
  }
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

interface SecurityCopy {
  pillLabel: string;
  panelTitle: string;
  panelSubtitle: string;
  runAll: string;
  running: string;
  matrixTitle: string;
  notificationsTitle: string;
  clear: string;
  copyReport: string;
  copiedReport: string;
  filterAll: string;
  filterAriaLabel: string;
  lastRunLabel: string;
  avgLatency: string;
  noProbes: string;
  noNotifications: string;
  shieldSealed: string;
  shieldAlert: string;
  shieldWarn: string;
  standby: string;
  teams: Record<CyberTeamId, { name: string; role: string }>;
}

const COPY: Record<Language, SecurityCopy> = {
  en: {
    pillLabel: "Cyber Ops",
    panelTitle: "AuraOS Live Cyber Ops & Defense Center",
    panelSubtitle: "Real HTTP probes, P0 auth checks, headers & live telemetry — zero mock data",
    runAll: "Run Live Security Audit (17 checks)",
    running: "Probing live endpoints...",
    matrixTitle: "Live Audit Results",
    notificationsTitle: "Desktop Alerts",
    clear: "Clear",
    copyReport: "Copy JSON",
    copiedReport: "Copied",
    filterAll: "All",
    filterAriaLabel: "Filter results by team",
    lastRunLabel: "Last run",
    avgLatency: "Avg",
    noProbes: "Run any team or the full live audit to execute real HTTP & storage checks.",
    noNotifications: "No security alerts yet.",
    shieldSealed: "SHIELD SEALED",
    shieldAlert: "ISSUES FOUND",
    shieldWarn: "DEGRADED",
    standby: "STANDBY",
    teams: {
      "red-team": { name: "Red Team", role: "Discovery, Telemetry & Market Feed" },
      "black-hat": { name: "Black Hat", role: "Live P0 Auth Boundary Probes (6)" },
      "blue-team": { name: "Blue Team", role: "Health API, Edge & Security Headers" },
      "red-hat": { name: "Red Hat", role: "Zero-Key Vault, i18n & Manifests" },
    },
  },
  ar: {
    pillLabel: "الدفاع السيبراني",
    panelTitle: "مركز Cyber Ops الحي والفحص الأمني",
    panelSubtitle: "فحوصات HTTP حقيقية وحدود الصلاحية P0 والترويسات والبيانات الحية — بلا بيانات وهمية",
    runAll: "تشغيل التدقيق الأمني الحي (17 فحصاً)",
    running: "جارٍ فحص نقاط النهاية الحية...",
    matrixTitle: "نتائج التدقيق الحي",
    notificationsTitle: "إشعارات سطح المكتب",
    clear: "مسح",
    copyReport: "نسخ JSON",
    copiedReport: "تم النسخ",
    filterAll: "الكل",
    filterAriaLabel: "تصفية النتائج حسب الفريق",
    lastRunLabel: "آخر فحص",
    avgLatency: "متوسط",
    noProbes: "شغّل أي فريق أو التدقيق الكامل لتنفيذ اختبارات HTTP وتخزين حقيقية مباشرة.",
    noNotifications: "لا توجد تنبيهات أمنية بعد.",
    shieldSealed: "الدرع محصّن",
    shieldAlert: "رُصدت أعطال",
    shieldWarn: "متدهور جزئياً",
    standby: "جاهز",
    teams: {
      "red-team": { name: "الفريق الأحمر (Red Team)", role: "الاستكشاف والقياس الحي وبيانات السوق" },
      "black-hat": { name: "القبعة السوداء (Black Hat)", role: "اختبار حدود المصادقة P0 (6 نقاط)" },
      "blue-team": { name: "الفريق الأزرق (Blue Team)", role: "فحص /api/health والترويسات الأمنية" },
      "red-hat": { name: "القبعة الحمراء (Red Hat)", role: "تدقيق عزل المفاتيح والملفات القياسية" },
    },
  },
  zh: {
    pillLabel: "安全演练",
    panelTitle: "AuraOS 实时 Cyber Ops 防御中心",
    panelSubtitle: "真实 HTTP 探测、P0 鉴权边界、安全头与实时遥测 — 零模拟数据",
    runAll: "运行实时安全审计 (17 项)",
    running: "正在探测实时端点...",
    matrixTitle: "实时审计结果",
    notificationsTitle: "桌面安全通知",
    clear: "清空",
    copyReport: "复制 JSON",
    copiedReport: "已复制",
    filterAll: "全部",
    filterAriaLabel: "按团队筛选结果",
    lastRunLabel: "上次运行",
    avgLatency: "平均",
    noProbes: "运行任意团队或完整审计以执行真实 HTTP 与存储检查。",
    noNotifications: "暂无安全警报。",
    shieldSealed: "护盾已锁定",
    shieldAlert: "发现风险",
    shieldWarn: "部分降级",
    standby: "待命",
    teams: {
      "red-team": { name: "红队 (Red Team)", role: "接口发现、遥测与行情数据" },
      "black-hat": { name: "黑帽 (Black Hat)", role: "P0 越权边界实时探测 (6)" },
      "blue-team": { name: "蓝队 (Blue Team)", role: "健康检查、边缘与安全响应头" },
      "red-hat": { name: "红帽 (Red Hat)", role: "零原始密钥、多语言与清单校验" },
    },
  },
  hi: {
    pillLabel: "साइबर सुरक्षा",
    panelTitle: "AuraOS लाइव Cyber Ops सुरक्षा केंद्र",
    panelSubtitle: "असली HTTP जांच, P0 ऑथ सीमाएं, हेडर और लाइव टेलीमेट्री — शून्य मॉक डेटा",
    runAll: "लाइव सुरक्षा ऑडिट चलाएं (17 जांच)",
    running: "लाइव जांच जारी...",
    matrixTitle: "लाइव ऑडिट परिणाम",
    notificationsTitle: "डेस्कटॉप अलर्ट",
    clear: "साफ़ करें",
    copyReport: "JSON कॉपी",
    copiedReport: "कॉपी हुआ",
    filterAll: "सभी",
    filterAriaLabel: "टीम के अनुसार परिणाम फ़िल्टर करें",
    lastRunLabel: "अंतिम जांच",
    avgLatency: "औसत",
    noProbes: "असली HTTP और स्टोरेज जांच चलाने के लिए कोई टीम या पूर्ण ऑडिट चुनें।",
    noNotifications: "अभी तक कोई सुरक्षा अलर्ट नहीं है।",
    shieldSealed: "शील्ड सुरक्षित",
    shieldAlert: "समस्याएं मिलीं",
    shieldWarn: "आंशिक गिरावट",
    standby: "तैयार",
    teams: {
      "red-team": { name: "रेड टीम (Red Team)", role: "डिस्कवरी, टेलीमेट्री और मार्केट फ़ीड" },
      "black-hat": { name: "ब्लैक हैट (Black Hat)", role: "लाइव P0 ऑथ बाउंड्री प्रोब (6)" },
      "blue-team": { name: "ब्लू टीम (Blue Team)", role: "हेल्थ API, एज और सुरक्षा हेडर" },
      "red-hat": { name: "रेड हैट (Red Hat)", role: "ज़ीरो-की वॉल्ट, भाषा और मैनिफेस्ट" },
    },
  },
};

function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}`;
}

async function timedFetch(
  input: string,
  init?: RequestInit,
): Promise<{
  ok: boolean;
  status: number;
  latencyMs: number;
  response: Response | null;
  error?: string;
}> {
  const start = nowMs();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    const response = await fetch(input, {
      cache: "no-store",
      ...init,
      signal: controller.signal,
    });
    return {
      ok: response.ok,
      status: response.status,
      latencyMs: Math.max(1, Math.round(nowMs() - start)),
      response,
    };
  } catch (err: unknown) {
    const aborted = err instanceof Error && err.name === "AbortError";
    return {
      ok: false,
      status: 0,
      latencyMs: Math.max(1, Math.round(nowMs() - start)),
      response: null,
      error: aborted ? `Timed out after ${PROBE_TIMEOUT_MS}ms` : err instanceof Error ? err.message : "Network error",
    };
  } finally {
    clearTimeout(timer);
  }
}

interface TelemetrySkill {
  readonly id?: string;
  readonly status?: string;
  readonly up?: boolean;
}

interface TelemetryPayload {
  readonly fallback?: boolean;
  readonly degraded?: boolean;
  readonly error?: string;
  readonly globalWorkspace?: {
    readonly attention?: number;
    readonly consciousness?: string;
    readonly activeAgents?: number;
    readonly degraded?: boolean;
  };
  readonly skills?: readonly TelemetrySkill[];
}

interface HealthService {
  readonly name: string;
  readonly status: "ONLINE" | "DEGRADED" | "OFFLINE";
  readonly latencyMs: number;
}

async function executeTeamChecks(team: CyberTeamId, allConfigsCount: number): Promise<ProbeResult[]> {
  const checkedAt = new Date().toISOString();

  if (team === "red-team") {
    const [llmsRes, agenticRes, telemetryRes, marketRes] = await Promise.all([
      timedFetch("/llms.txt", { method: "GET" }),
      timedFetch("/agentic.txt", { method: "GET" }),
      timedFetch("/api/telemetry", { method: "GET" }),
      timedFetch("/api/trade/market?symbol=BTCUSDT&interval=60", { method: "GET" }),
    ]);

    const llmsText = llmsRes.response && llmsRes.ok ? await llmsRes.response.text().catch(() => "") : "";
    const agenticText = agenticRes.response && agenticRes.ok ? await agenticRes.response.text().catch(() => "") : "";

    let telOk = false;
    let telVerdict: ProbeResult["verdict"] = "FAIL";
    let telDetail = telemetryRes.error ?? `HTTP ${telemetryRes.status}`;
    if (telemetryRes.response && telemetryRes.ok) {
      const payload = (await telemetryRes.response.json().catch(() => null)) as TelemetryPayload | null;
      if (payload?.globalWorkspace) {
        const skills = Array.isArray(payload.skills) ? payload.skills : [];
        const downSkills = skills.filter((s) => s.up === false || s.status === "DOWN").map((s) => s.id ?? "unknown");
        const upCount = skills.length - downSkills.length;
        if (payload.fallback === true) {
          telVerdict = "WARN";
          telDetail = "Fallback payload returned (upstream unreachable)";
        } else if (downSkills.length > 0) {
          telOk = true;
          telVerdict = "WARN";
          telDetail = `Live gspace: ${upCount}/${skills.length} skills up (DOWN: ${downSkills.join(", ")}) · attention ${payload.globalWorkspace.attention ?? "?"}`;
        } else {
          telOk = true;
          telVerdict = "PASS";
          telDetail = skills.length
            ? `Live gspace: ${upCount}/${skills.length} skills ALIVE · ${payload.globalWorkspace.activeAgents ?? "?"} agents · attention ${payload.globalWorkspace.attention ?? "?"}`
            : `Live gspace: ${payload.globalWorkspace.consciousness ?? "ACTIVE"} · attention ${payload.globalWorkspace.attention ?? "?"}`;
        }
      } else {
        telDetail = payload?.error ?? "Missing globalWorkspace in response";
      }
    }

    let marketOk = false;
    let marketVerdict: ProbeResult["verdict"] = "FAIL";
    let marketDetail = marketRes.error ?? `HTTP ${marketRes.status}`;
    if (marketRes.response && marketRes.ok) {
      const data = (await marketRes.response.json().catch(() => null)) as {
        readonly tickers?: ReadonlyArray<{ readonly symbol?: string; readonly lastPrice?: string }>;
        readonly warnings?: readonly string[];
        readonly piSpot?: { readonly price?: string; readonly source?: string };
      } | null;
      const btc = data?.tickers?.find((t) => t.symbol === "BTCUSDT");
      const count = data?.tickers?.length ?? 0;
      const warnings = data?.warnings ?? [];
      if (count > 0) {
        marketOk = true;
        marketVerdict = warnings.length > 0 ? "WARN" : "PASS";
        const btcLabel = btc?.lastPrice ? `BTC $${Number(btc.lastPrice).toLocaleString("en-US", { maximumFractionDigits: 2 })}` : `${count} tickers`;
        const piLabel = data?.piSpot?.price ? ` · PI $${data.piSpot.price} (${data.piSpot.source ?? "live"})` : "";
        marketDetail = warnings.length > 0 ? `${btcLabel}${piLabel} · warnings: ${warnings.length}` : `Live Bybit V5: ${btcLabel}${piLabel}`;
      } else {
        marketDetail = "Empty ticker payload from /api/trade/market";
      }
    }

    return [
      {
        id: "red-team-0-/llms.txt",
        team,
        endpoint: "/llms.txt",
        method: "GET",
        status: llmsRes.status,
        latencyMs: llmsRes.latencyMs,
        verdict: llmsRes.ok ? "PASS" : "FAIL",
        ok: llmsRes.ok,
        detail: llmsRes.ok ? `Reachable (${llmsText.length} bytes)` : llmsRes.error ?? `HTTP ${llmsRes.status}`,
        checkedAt,
      },
      {
        id: "red-team-1-/agentic.txt",
        team,
        endpoint: "/agentic.txt",
        method: "GET",
        status: agenticRes.status,
        latencyMs: agenticRes.latencyMs,
        verdict: agenticRes.ok ? "PASS" : "FAIL",
        ok: agenticRes.ok,
        detail: agenticRes.ok ? `Reachable (${agenticText.length} bytes)` : agenticRes.error ?? `HTTP ${agenticRes.status}`,
        checkedAt,
      },
      {
        id: "red-team-2-/api/telemetry",
        team,
        endpoint: "/api/telemetry",
        method: "GET",
        status: telemetryRes.status,
        latencyMs: telemetryRes.latencyMs,
        verdict: telVerdict,
        ok: telOk,
        detail: telDetail,
        checkedAt,
      },
      {
        id: "red-team-3-/api/trade/market",
        team,
        endpoint: "/api/trade/market",
        method: "GET",
        status: marketRes.status,
        latencyMs: marketRes.latencyMs,
        verdict: marketVerdict,
        ok: marketOk,
        detail: marketDetail,
        checkedAt,
      },
    ];
  }

  if (team === "black-hat") {
    const attackVectors: Array<{
      endpoint: string;
      method: "POST" | "GET";
      init: RequestInit;
      allow503?: boolean;
    }> = [
      {
        endpoint: "/api/agent/activate",
        method: "POST",
        init: {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ agentId: "cyberops_probe" }),
        },
      },
      {
        endpoint: "/api/sync",
        method: "POST",
        init: {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ source: "all", dryRun: true }),
        },
      },
      {
        endpoint: "/api/daily-review",
        method: "GET",
        init: {
          method: "GET",
          headers: { Authorization: "Bearer cyberops_forged_token" },
        },
        allow503: true,
      },
      {
        endpoint: "/api/agent/sign",
        method: "POST",
        init: {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: "cyberops_unauth_probe" }),
        },
      },
      {
        endpoint: "/api/plans/checkout",
        method: "POST",
        init: {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ plan: "sovereign" }),
        },
      },
      {
        endpoint: "/api/sandbox/run",
        method: "POST",
        init: {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: "1+1" }),
        },
      },
    ];

    return Promise.all(
      attackVectors.map(async (vec, idx) => {
        const res = await timedFetch(vec.endpoint, vec.init);
        const defended =
          res.status === 401 ||
          res.status === 403 ||
          (Boolean(vec.allow503) && res.status === 503);
        return {
          id: `black-hat-${idx}-${vec.endpoint}`,
          team,
          endpoint: vec.endpoint,
          method: vec.method,
          status: res.status,
          latencyMs: res.latencyMs,
          verdict: defended ? "BLOCKED" : "EXPOSED",
          ok: defended,
          detail: defended
            ? `Unauthenticated request blocked cleanly (HTTP ${res.status})`
            : res.error ?? `SECURITY RISK: returned HTTP ${res.status} without valid auth`,
          checkedAt,
        };
      }),
    );
  }

  if (team === "blue-team") {
    const [healthRes, edgeRes, headersRes] = await Promise.all([
      timedFetch("/api/health", { method: "GET" }),
      timedFetch("/api/healthz", { method: "GET" }),
      timedFetch("/", { method: "HEAD" }),
    ]);

    let healthOk = false;
    let healthVerdict: ProbeResult["verdict"] = "FAIL";
    let healthDetail = healthRes.error ?? `HTTP ${healthRes.status}`;
    if (healthRes.response && healthRes.ok) {
      const payload = (await healthRes.response.json().catch(() => null)) as {
        readonly status?: string;
        readonly services?: readonly HealthService[];
      } | null;
      const services = payload?.services ?? [];
      if (services.length > 0) {
        const offline = services.filter((s) => s.status === "OFFLINE");
        const degraded = services.filter((s) => s.status === "DEGRADED");
        const summary = services
          .map((s) => `${s.name}: ${s.status}${s.latencyMs ? ` (${s.latencyMs}ms)` : ""}`)
          .join(" · ");
        if (offline.length > 0) {
          healthOk = false;
          healthVerdict = "FAIL";
        } else if (degraded.length > 0) {
          healthOk = true;
          healthVerdict = "WARN";
        } else {
          healthOk = true;
          healthVerdict = "PASS";
        }
        healthDetail = summary;
      } else {
        healthDetail = "Missing services array in /api/health";
      }
    }

    let edgeOk = false;
    let edgeDetail = edgeRes.error ?? `HTTP ${edgeRes.status}`;
    if (edgeRes.response && edgeRes.ok) {
      const edgeJson = (await edgeRes.response.json().catch(() => null)) as {
        readonly status?: string;
        readonly timestamp?: string;
      } | null;
      edgeOk = edgeJson?.status === "ok";
      edgeDetail = edgeOk
        ? `Edge runtime ok (${edgeJson?.timestamp ?? "live"})`
        : "Unexpected /api/healthz payload";
    }

    let headersOk = false;
    let headersVerdict: ProbeResult["verdict"] = "FAIL";
    let headersDetail = headersRes.error ?? `HTTP ${headersRes.status}`;
    if (headersRes.response) {
      const h = headersRes.response.headers;
      const required = [
        { key: "strict-transport-security", label: "HSTS" },
        { key: "x-content-type-options", label: "nosniff" },
        { key: "content-security-policy", label: "CSP" },
        { key: "referrer-policy", label: "Referrer-Policy" },
      ];
      const present = required.filter((r) => Boolean(h.get(r.key))).map((r) => r.label);
      const missing = required.filter((r) => !h.get(r.key)).map((r) => r.label);
      headersOk = missing.length === 0;
      headersVerdict = headersOk ? "PASS" : present.length >= 2 ? "WARN" : "FAIL";
      headersDetail = headersOk
        ? `Enforced: ${present.join(", ")}`
        : `Present: ${present.join(", ") || "none"} · Missing: ${missing.join(", ")}`;
    }

    return [
      {
        id: "blue-team-health",
        team,
        endpoint: "/api/health",
        method: "GET",
        status: healthRes.status,
        latencyMs: healthRes.latencyMs,
        verdict: healthVerdict,
        ok: healthOk,
        detail: healthDetail,
        checkedAt,
      },
      {
        id: "blue-team-edge",
        team,
        endpoint: "/api/healthz",
        method: "GET",
        status: edgeRes.status,
        latencyMs: edgeRes.latencyMs,
        verdict: edgeOk ? "PASS" : "FAIL",
        ok: edgeOk,
        detail: edgeDetail,
        checkedAt,
      },
      {
        id: "blue-team-headers",
        team,
        endpoint: "/",
        method: "HEAD",
        status: headersRes.status,
        latencyMs: headersRes.latencyMs,
        verdict: headersVerdict,
        ok: headersOk,
        detail: headersDetail,
        checkedAt,
      },
    ];
  }

  // Red Hat — Sovereign zero-key vault scan, i18n parity, and live discovery manifests
  const start = nowMs();
  let exposedKeyCount = 0;
  let exposedValueCount = 0;
  const secretKeyPattern = /(private_key|secret_key|raw_api_key)/i;
  const secretValPattern = /(sk-[a-zA-Z0-9_-]{16,}|AIza[0-9A-Za-z_-]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY)/;
  try {
    const keys = Object.keys(window.localStorage);
    let sliceStart = nowMs();
    for (let i = 0; i < keys.length; i += 1) {
      const key = keys[i];
      if (secretKeyPattern.test(key)) exposedKeyCount += 1;
      const val = window.localStorage.getItem(key);
      if (val && secretValPattern.test(val)) exposedValueCount += 1;
      if ((i + 1) % 12 === 0 || nowMs() - sliceStart >= 8) {
        await yieldToMain();
        sliceStart = nowMs();
      }
    }
  } catch {
    // Restricted storage keeps zero exposed secrets
  }
  const totalLeaks = exposedKeyCount + exposedValueCount;
  const keyClean = totalLeaks === 0;
  const keyAuditLatency = Math.max(1, Math.round(nowMs() - start));

  const langOk = allConfigsCount >= 4;
  const [agentRes, mcpRes] = await Promise.all([
    timedFetch("/agent.json", { method: "GET" }),
    timedFetch("/mcp.json", { method: "GET" }),
  ]);

  let validAgent = false;
  let agentDetail = agentRes.error ?? `HTTP ${agentRes.status}`;
  if (agentRes.response && agentRes.ok) {
    const manifest = (await agentRes.response.json().catch(() => null)) as {
      readonly name?: string;
      readonly discovery?: readonly string[];
    } | null;
    validAgent = Boolean(
      manifest &&
        typeof manifest === "object" &&
        !Array.isArray(manifest) &&
        (typeof manifest.name === "string" || Array.isArray(manifest.discovery)),
    );
    if (validAgent) {
      agentDetail = `Manifest "${manifest?.name ?? "axiomid"}" valid (${manifest?.discovery?.length ?? 0} discovery links)`;
    } else {
      agentDetail = "Invalid or empty manifest in /agent.json";
    }
  }

  let validMcp = false;
  let mcpDetail = mcpRes.error ?? `HTTP ${mcpRes.status}`;
  if (mcpRes.response && mcpRes.ok) {
    const mcp = (await mcpRes.response.json().catch(() => null)) as {
      readonly name?: string;
      readonly servers?: unknown;
      readonly mcpServers?: Record<string, unknown>;
      readonly tools?: readonly unknown[];
    } | null;
    const hasMcpShape = Boolean(
      mcp &&
        typeof mcp === "object" &&
        !Array.isArray(mcp) &&
        (Boolean(mcp.mcpServers && typeof mcp.mcpServers === "object") ||
          Array.isArray(mcp.servers) ||
          Array.isArray(mcp.tools)),
    );
    validMcp = hasMcpShape;
    if (validMcp) {
      const serverCount = mcp?.mcpServers
        ? Object.keys(mcp.mcpServers).length
        : Array.isArray(mcp?.servers)
          ? mcp.servers.length
          : 0;
      const toolCount = Array.isArray(mcp?.tools) ? mcp.tools.length : 0;
      mcpDetail = `MCP "${mcp?.name ?? "hub"}" valid (${serverCount} servers, ${toolCount} tools)`;
    } else {
      mcpDetail = "Invalid or incomplete MCP manifest in /mcp.json";
    }
  }

  return [
    {
      id: "red-hat-zero-keys",
      team,
      endpoint: "localStorage://zero-raw-keys",
      method: "AUDIT",
      status: keyClean ? 200 : 500,
      latencyMs: keyAuditLatency,
      verdict: keyClean ? "PASS" : "FAIL",
      ok: keyClean,
      detail: keyClean
        ? "Zero raw keys or secret tokens detected in localStorage"
        : `${totalLeaks} forbidden secret indicator(s) found (${exposedKeyCount} keys, ${exposedValueCount} values)`,
      checkedAt,
    },
    {
      id: "red-hat-quad-lingual",
      team,
      endpoint: "runtime://i18n/quad-lingual",
      method: "AUDIT",
      status: langOk ? 200 : 500,
      latencyMs: 1,
      verdict: langOk ? "PASS" : "FAIL",
      ok: langOk,
      detail: langOk ? `${allConfigsCount} locales active (EN/AR/ZH/HI)` : "Incomplete locale coverage",
      checkedAt,
    },
    {
      id: "red-hat-agent-manifest",
      team,
      endpoint: "/agent.json",
      method: "GET",
      status: agentRes.status,
      latencyMs: agentRes.latencyMs,
      verdict: validAgent ? "PASS" : "FAIL",
      ok: validAgent,
      detail: agentDetail,
      checkedAt,
    },
    {
      id: "red-hat-mcp-manifest",
      team,
      endpoint: "/mcp.json",
      method: "GET",
      status: mcpRes.status,
      latencyMs: mcpRes.latencyMs,
      verdict: validMcp ? "PASS" : "FAIL",
      ok: validMcp,
      detail: mcpDetail,
      checkedAt,
    },
  ];
}

function normalizeBusNotification(payload: unknown): SecurityNotification {
  if (payload && typeof payload === "object" && "message" in payload && "title" in payload) {
    return payload as SecurityNotification;
  }
  return {
    id: makeId("bus"),
    team: "system",
    severity: "warning",
    title: "AuraOS Shield Alert",
    message: typeof payload === "string" ? payload : JSON.stringify(payload),
    at: new Date().toISOString(),
  };
}

const TeamButtonsGrid = memo(function TeamButtonsGrid({
  isRunning,
  teamsCopy,
  onRunTeam,
}: {
  isRunning: boolean;
  teamsCopy: SecurityCopy["teams"];
  onRunTeam: (team: CyberTeamId) => void;
}) {
  return (
    <div className="mb-3 grid grid-cols-1 min-[420px]:grid-cols-2 gap-2">
      {TEAMS.map((team) => (
        <button
          key={team.id}
          type="button"
          data-testid={`run-${team.id}`}
          disabled={isRunning}
          onClick={() => onRunTeam(team.id)}
          className={`flex flex-col items-start rounded-xl border p-2.5 text-start transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${team.buttonClass}`}
        >
          <span className={`text-xs font-mono font-bold ${team.accentText}`}>
            {teamsCopy[team.id].name}
          </span>
          <span className="mt-0.5 text-[10px] leading-snug text-white/75">
            {teamsCopy[team.id].role}
          </span>
        </button>
      ))}
    </div>
  );
});

const ProbeResultRow = memo(function ProbeResultRow({ probe }: { probe: ProbeResult }) {
  const meta = TEAM_META_BY_ID[probe.team];
  const badgeStyle = !probe.ok
    ? "bg-rose-500/20 text-rose-300"
    : probe.verdict === "WARN"
      ? "bg-amber-500/20 text-amber-300"
      : "bg-emerald-500/20 text-emerald-300";
  return (
    <li className="flex items-start justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-[11px] [content-visibility:auto] [contain:layout_style_paint]">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={`rounded border px-1.5 py-0.2 font-mono text-[9px] ${meta?.badgeClass ?? ""}`}>
            {probe.method}
          </span>
          <span className="break-all font-mono text-white/90">{probe.endpoint}</span>
        </div>
        <div className="mt-1 break-words text-[10px] leading-relaxed text-slate-300">
          {probe.detail}
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 font-mono">
        <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${badgeStyle}`}>
          {probe.verdict} {probe.status}
        </span>
        <span className="text-[10px] text-slate-400">{probe.latencyMs}ms</span>
      </div>
    </li>
  );
});

const ProbeResultsSection = memo(function ProbeResultsSection({
  probes,
  visibleProbes,
  filterTeam,
  onFilterTeam,
  copy,
}: {
  probes: readonly ProbeResult[];
  visibleProbes: readonly ProbeResult[];
  filterTeam: CyberTeamId | "all";
  onFilterTeam: (team: CyberTeamId | "all") => void;
  copy: SecurityCopy;
}) {
  return (
    <div className="mb-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-400">
          {copy.matrixTitle} ({visibleProbes.length})
        </span>
        {probes.length > 0 && (
          <div className="flex flex-wrap gap-1" role="group" aria-label={copy.filterAriaLabel}>
            <button
              type="button"
              onClick={() => onFilterTeam("all")}
              className={`min-h-[32px] rounded-md px-2.5 py-1 font-mono text-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                filterTeam === "all"
                  ? "bg-cyan-500/25 text-cyan-200 border border-cyan-400/40"
                  : "bg-white/5 text-slate-300 border border-white/10 hover:text-white"
              }`}
            >
              {copy.filterAll}
            </button>
            {TEAMS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onFilterTeam(t.id)}
                className={`min-h-[32px] rounded-md px-2.5 py-1 font-mono text-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  filterTeam === t.id
                    ? `${t.badgeClass} border`
                    : "bg-white/5 text-slate-300 border border-white/10 hover:text-white"
                }`}
              >
                {copy.teams[t.id].name}
              </button>
            ))}
          </div>
        )}
      </div>

      {visibleProbes.length === 0 ? (
        <p className="rounded-xl border border-white/10 bg-white/5 p-2.5 text-[11px] text-slate-400">
          {copy.noProbes}
        </p>
      ) : (
        <ul className="space-y-1.5">
          {visibleProbes.map((probe) => (
            <ProbeResultRow key={probe.id} probe={probe} />
          ))}
        </ul>
      )}
    </div>
  );
});

const NotificationsSection = memo(function NotificationsSection({
  notifications,
  copy,
  onClear,
}: {
  notifications: readonly SecurityNotification[];
  copy: SecurityCopy;
  onClear: () => void;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-400">
          {copy.notificationsTitle} ({notifications.length})
        </span>
        <button
          type="button"
          data-testid="clear-notifications-btn"
          onClick={onClear}
          className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-mono text-slate-400 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <Trash2 className="h-3 w-3" aria-hidden="true" />
          <span>{copy.clear}</span>
        </button>
      </div>
      {notifications.length === 0 ? (
        <p className="rounded-xl border border-white/10 bg-white/5 p-2.5 text-[11px] text-slate-400">
          {copy.noNotifications}
        </p>
      ) : (
        <ul className="space-y-1.5">
          {notifications.map((note) => (
            <li
              key={note.id}
              className="flex items-start gap-2 rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-[11px] [content-visibility:auto] [contain:layout_style_paint]"
            >
              {note.severity === "success" ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
              ) : (
                <ShieldAlert
                  className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                    note.severity === "warning" ? "text-amber-400" : "text-rose-400"
                  }`}
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="font-mono font-semibold text-white">{note.title}</div>
                <div className="break-words text-[10px] text-slate-300">{note.message}</div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});

export const SecurityCenter = memo(function SecurityCenter() {
  const { language, allConfigs } = useLanguage();
  const pathname = usePathname();
  const { hasVisibleWindow } = useAuraWindowSummary();
  const isStandaloneFullBleed =
    pathname === "/camera" ||
    pathname?.startsWith("/camera/") ||
    pathname === "/harness" ||
    pathname?.startsWith("/harness/") ||
    pathname === "/memory" ||
    pathname?.startsWith("/memory/");
  const lang: Language = language in COPY ? language : "en";
  const copy = COPY[lang];
  const dir = lang === "ar" ? "rtl" : "ltr";

  const [open, setOpen] = useState(false);
  const [runningTeam, setRunningTeam] = useState<CyberTeamId | "all" | null>(null);
  const [filterTeam, setFilterTeam] = useState<CyberTeamId | "all">("all");
  const [probes, setProbes] = useState<ProbeResult[]>([]);
  const [lastRunAt, setLastRunAt] = useState<string | null>(null);
  const [copiedReport, setCopiedReport] = useState(false);
  const [notifications, setNotifications] = useState<SecurityNotification[]>([]);
  const isMountedRef = useRef(true);
  const didBroadcastOpenRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!open && !didBroadcastOpenRef.current) return;
    didBroadcastOpenRef.current = true;
    window.dispatchEvent(
      new CustomEvent("aura:surface-active", {
        detail: { id: "security-center", active: open },
      }),
    );
    return () => {
      if (open) {
        window.dispatchEvent(
          new CustomEvent("aura:surface-active", {
            detail: { id: "security-center", active: false },
          }),
        );
      }
    };
  }, [open]);

  useEffect(() => {
    return on<unknown>(BUS_EVENTS.shieldAlert, (payload) => {
      const nextNote = normalizeBusNotification(payload);
      setNotifications((prev) => [nextNote, ...prev].slice(0, 30));
    });
  }, []);

  const allConfigsCount = useMemo(() => {
    return allConfigs ? Object.keys(allConfigs).length : 4;
  }, [allConfigs]);

  const anyFailure = useMemo(() => probes.some((p) => !p.ok), [probes]);
  const anyWarn = useMemo(() => probes.some((p) => p.verdict === "WARN"), [probes]);

  const summary = useMemo(() => {
    const passCount = probes.filter((p) => p.verdict === "PASS").length;
    const blockedCount = probes.filter((p) => p.verdict === "BLOCKED").length;
    const warnCount = probes.filter((p) => p.verdict === "WARN").length;
    const failCount = probes.filter((p) => !p.ok).length;
    const avgMs =
      probes.length > 0
        ? Math.round(probes.reduce((acc, p) => acc + p.latencyMs, 0) / probes.length)
        : 0;
    return { passCount, blockedCount, warnCount, failCount, avgMs };
  }, [probes]);

  const formattedLastRun = useMemo(() => {
    if (!lastRunAt) return null;
    const locale =
      lang === "ar" ? "ar-EG" : lang === "zh" ? "zh-CN" : lang === "hi" ? "hi-IN" : "en-US";
    return new Date(lastRunAt).toLocaleTimeString(locale, {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  }, [lastRunAt, lang]);

  const visibleProbes = useMemo(
    () => (filterTeam === "all" ? probes : probes.filter((p) => p.team === filterTeam)),
    [filterTeam, probes],
  );

  const runTeam = useCallback(
    async (team: CyberTeamId) => {
      setRunningTeam(team);
      try {
        await yieldAfterPaint();
        if (!isMountedRef.current) return;

        const teamResults = await executeTeamChecks(team, allConfigsCount);
        if (!isMountedRef.current) return;

        await yieldToMain();
        if (!isMountedRef.current) return;

        setProbes((prev) => {
          const rest = prev.filter((item) => item.team !== team);
          return [...teamResults, ...rest];
        });
        setLastRunAt(new Date().toISOString());
        setRunningTeam(null);

        const passed = teamResults.filter((r) => r.ok).length;
        const total = teamResults.length;
        const allOk = passed === total;
        const hasWarn = teamResults.some((r) => r.verdict === "WARN");
        const label = copy.teams[team].name;
        const note: SecurityNotification = {
          id: makeId(team),
          team,
          severity: !allOk ? "critical" : hasWarn ? "warning" : "success",
          title: label,
          message: `${passed}/${total} live checks passed (${teamResults.map((r) => `${r.endpoint}:${r.status}`).join(", ")})`,
          at: new Date().toISOString(),
        };

        await yieldToMain();
        if (!isMountedRef.current) return;

        emit(BUS_EVENTS.shieldAlert, note);
        if (allOk) {
          toast.success(`${label}: ${passed}/${total}`);
        } else {
          toast.error(`${label}: ${total - passed} failed / exposed`);
        }
      } finally {
        if (isMountedRef.current) {
          setRunningTeam(null);
        }
      }
    },
    [allConfigsCount, copy.teams],
  );

  const handleRunTeam = useCallback(
    (team: CyberTeamId) => {
      void runTeam(team);
    },
    [runTeam],
  );

  const runAllTeams = useCallback(async () => {
    setRunningTeam("all");
    try {
      await yieldAfterPaint();
      if (!isMountedRef.current) return;

      const wave1Promise = Promise.all([
        executeTeamChecks("blue-team", allConfigsCount),
        executeTeamChecks("red-hat", allConfigsCount),
      ]);
      await yieldToMain();
      if (!isMountedRef.current) return;

      const wave2Promise = Promise.all([
        executeTeamChecks("red-team", allConfigsCount),
        executeTeamChecks("black-hat", allConfigsCount),
      ]);

      const [[blueResults, redHatResults], [redResults, blackResults]] = await Promise.all([
        wave1Promise,
        wave2Promise,
      ]);
      if (!isMountedRef.current) return;

      const flat = [...redResults, ...blackResults, ...blueResults, ...redHatResults];

      await yieldToMain();
      if (!isMountedRef.current) return;

      setProbes(flat);
      setLastRunAt(new Date().toISOString());
      setRunningTeam(null);

      const passed = flat.filter((r) => r.ok).length;
      const allOk = passed === flat.length;
      const hasWarn = flat.some((r) => r.verdict === "WARN");
      const note: SecurityNotification = {
        id: makeId("all-teams"),
        team: "blue-team",
        severity: !allOk ? "critical" : hasWarn ? "warning" : "success",
        title: copy.runAll,
        message: `${passed}/${flat.length} live checks held across Red/Black/Blue/RedHat`,
        at: new Date().toISOString(),
      };

      await yieldToMain();
      if (!isMountedRef.current) return;

      emit(BUS_EVENTS.shieldAlert, note);
      if (allOk) {
        toast.success(`${hasWarn ? copy.shieldWarn : copy.shieldSealed} (${passed}/${flat.length})`);
      } else {
        toast.error(`${copy.shieldAlert} (${flat.length - passed} failed)`);
      }
    } finally {
      if (isMountedRef.current) {
        setRunningTeam(null);
      }
    }
  }, [allConfigsCount, copy.runAll, copy.shieldAlert, copy.shieldSealed, copy.shieldWarn]);

  const handleClearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  const handleCopyReport = useCallback(() => {
    if (probes.length === 0) return;
    const report = JSON.stringify(
      {
        generatedAt: lastRunAt ?? new Date().toISOString(),
        origin: typeof window !== "undefined" ? window.location.origin : "",
        summary,
        results: probes,
      },
      null,
      2,
    );
    void navigator.clipboard
      ?.writeText(report)
      .then(() => {
        setCopiedReport(true);
        setTimeout(() => setCopiedReport(false), 1800);
      })
      .catch(() => {
        toast.error("Clipboard unavailable");
      });
  }, [lastRunAt, probes, summary]);

  const statusText =
    probes.length === 0
      ? copy.standby
      : anyFailure
        ? copy.shieldAlert
        : anyWarn
          ? copy.shieldWarn
          : copy.shieldSealed;

  return (
    <aside
      suppressHydrationWarning
      dir={dir}
      aria-label={copy.panelTitle}
      className={`ph-no-capture fixed end-2.5 top-11 sm:end-4 sm:top-12 z-50 flex flex-col items-end gap-2 [contain:layout_style] ${
        (hasVisibleWindow || isStandaloneFullBleed) && !open ? "max-md:hidden" : ""
      }`}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="AuraOS Cyber Defense & Notifications"
        aria-expanded={open}
        className="flex min-h-[36px] sm:min-h-[40px] items-center gap-1.5 sm:gap-2 rounded-full border border-cyan-400/30 bg-[#0d0d16]/96 px-3 py-1.5 text-[11px] sm:text-xs font-mono text-white shadow-lg transition-colors hover:border-cyan-400/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        {anyFailure ? (
          <ShieldAlert className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
        ) : probes.length > 0 && anyWarn ? (
          <Activity className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
        ) : probes.length > 0 ? (
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
        ) : (
          <Shield className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
        )}
        <span className="text-cyan-300">{copy.pillLabel}</span>
        <span
          className={`hidden sm:inline rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
            probes.length === 0
              ? "bg-white/10 text-slate-300"
              : anyFailure
                ? "bg-rose-500/20 text-rose-300"
                : anyWarn
                  ? "bg-amber-500/20 text-amber-300"
                  : "bg-emerald-500/20 text-emerald-300"
          }`}
        >
          {statusText}
        </span>
        <span className="flex items-center gap-1 text-white/70">
          <Bell className="h-3.5 w-3.5" aria-hidden="true" />
          <span
            data-testid="security-notification-count"
            className="rounded-full bg-cyan-400/20 px-1.5 py-0.5 text-[9px] text-cyan-200"
          >
            {notifications.length}
          </span>
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="AuraOS Cyber Defense Center"
          className="ph-no-capture w-[calc(100vw-1.25rem)] sm:w-[min(94vw,34rem)] max-h-[75dvh] sm:max-h-[80vh] overflow-y-auto rounded-2xl border border-cyan-400/30 bg-[#0b0e18]/98 p-3.5 sm:p-4 text-white shadow-2xl [contain:layout_style_paint]"
        >
          <div className="mb-3 flex items-start justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <Terminal className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                <span>{copy.panelTitle}</span>
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-400">{copy.panelSubtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Cyber Defense Center"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            data-testid="run-all-teams-btn"
            disabled={runningTeam !== null}
            onClick={() => void runAllTeams()}
            className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 py-2.5 text-xs font-mono font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/25 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Activity className={`h-4 w-4 ${runningTeam !== null ? "opacity-75" : ""}`} aria-hidden="true" />
            <span>{runningTeam === "all" ? copy.running : copy.runAll}</span>
          </button>

          <TeamButtonsGrid
            isRunning={runningTeam !== null}
            teamsCopy={copy.teams}
            onRunTeam={handleRunTeam}
          />

          {probes.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 font-mono text-[10px]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-emerald-300">PASS {summary.passCount}</span>
                <span className="text-cyan-300">BLOCKED {summary.blockedCount}</span>
                {summary.warnCount > 0 && (
                  <span className="text-amber-300">WARN {summary.warnCount}</span>
                )}
                <span className={summary.failCount > 0 ? "text-rose-300 font-semibold" : "text-slate-400"}>
                  FAIL {summary.failCount}
                </span>
                <span className="text-slate-400">
                  {copy.avgLatency} {summary.avgMs}ms
                </span>
              </div>
              <div className="flex items-center gap-2">
                {formattedLastRun && (
                  <span className="text-slate-400">
                    {copy.lastRunLabel}: {formattedLastRun}
                  </span>
                )}
                <button
                  type="button"
                  data-testid="cyberops-copy-report-btn"
                  onClick={handleCopyReport}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] text-white/85 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  {copiedReport ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  <span>{copiedReport ? copy.copiedReport : copy.copyReport}</span>
                </button>
              </div>
            </div>
          )}

          <ProbeResultsSection
            probes={probes}
            visibleProbes={visibleProbes}
            filterTeam={filterTeam}
            onFilterTeam={setFilterTeam}
            copy={copy}
          />

          <NotificationsSection
            notifications={notifications}
            copy={copy}
            onClear={handleClearNotifications}
          />
        </div>
      )}
    </aside>
  );
});
