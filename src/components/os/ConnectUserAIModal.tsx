"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Key,
  Loader2,
  Sparkles,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { useLanguage, type Language } from "@/app/context/language-context";
import { startOpenRouterOAuth } from "@/lib/ai/openrouter-oauth";
import {
  AURA_USER_AI_CHANGE_EVENT,
  USER_AI_PROVIDERS,
  clearUserAIConfig,
  getUserAIConfig,
  saveUserAIConfig,
  testUserAIConnection,
  type UserAIConfig,
  type UserAIProvider,
} from "@/lib/ai/user-ai-store";

interface ConnectCopy {
  title: string;
  subtitle: string;
  zeroCostBadge: string;
  openrouterTab: string;
  geminiTab: string;
  groqTab: string;
  openrouterCta: string;
  openrouterHint: string;
  orPasteKey: string;
  getFreeKey: string;
  apiKeyLabel: string;
  modelLabel: string;
  saveBtn: string;
  testBtn: string;
  testingBtn: string;
  wipeBtn: string;
  connectedStatus: string;
  closeLabel: string;
}

const COPY: Record<Language, ConnectCopy> = {
  en: {
    title: "Connect Your Free AI",
    subtitle: "User-Pays BYOK: Eve runs directly from your browser using your own free quota ($0 server cost).",
    zeroCostBadge: "LOCAL-ONLY · $0 SERVER COST",
    openrouterTab: "OpenRouter (1-Click)",
    geminiTab: "Google Gemini (Free Key)",
    groqTab: "Groq (Fast Free Key)",
    openrouterCta: "Sign in with OpenRouter (Free Models)",
    openrouterHint: "Zero key copy-pasting. Uses OAuth PKCE and saves your key only in browser localStorage.",
    orPasteKey: "Or paste an API key manually:",
    getFreeKey: "Get free key ↗",
    apiKeyLabel: "API Key (stored only in your browser)",
    modelLabel: "Free Model",
    saveBtn: "Save Local Key",
    testBtn: "Test Connection",
    testingBtn: "Testing...",
    wipeBtn: "Disconnect & Wipe Key",
    connectedStatus: "Connected locally",
    closeLabel: "Close AI connection modal",
  },
  ar: {
    title: "اربط ذكاءك المجاني",
    subtitle: "اتصال BYOK محلي: تعمل إيف مباشرة من متصفحك بحصتك المجانية (بتكلفة $0 على الخادم).",
    zeroCostBadge: "محلي فقط · $0 تكلفة خادم",
    openrouterTab: "OpenRouter (نقرة واحدة)",
    geminiTab: "Google Gemini (مفتاح مجاني)",
    groqTab: "Groq (سريع ومجاني)",
    openrouterCta: "تسجيل الدخول عبر OpenRouter (نماذج مجانية)",
    openrouterHint: "بدون نسخ مفتاح. يستخدم OAuth PKCE ويحفظ المفتاح في localStorage فقط.",
    orPasteKey: "أو الصق مفتاح API يدوياً:",
    getFreeKey: "احصل على مفتاح مجاني ↗",
    apiKeyLabel: "مفتاح API (محفوظ في متصفحك فقط)",
    modelLabel: "النموذج المجاني",
    saveBtn: "حفظ محلياً",
    testBtn: "اختبار الاتصال",
    testingBtn: "جاري الاختبار...",
    wipeBtn: "فصل وحذف المفتاح",
    connectedStatus: "متصل محلياً",
    closeLabel: "إغلاق نافذة ربط الذكاء الاصطناعي",
  },
  zh: {
    title: "连接你的免费 AI",
    subtitle: "用户自带密钥 (BYOK)：Eve 直接在浏览器中使用你的免费额度运行（服务端 $0 成本）。",
    zeroCostBadge: "仅本地存储 · $0 服务端成本",
    openrouterTab: "OpenRouter (一键登录)",
    geminiTab: "Google Gemini (免费密钥)",
    groqTab: "Groq (极速免费密钥)",
    openrouterCta: "使用 OpenRouter 登录（免费模型）",
    openrouterHint: "无需复制粘贴密钥。通过 OAuth PKCE 仅保存在浏览器 localStorage。",
    orPasteKey: "或手动粘贴 API 密钥：",
    getFreeKey: "获取免费密钥 ↗",
    apiKeyLabel: "API 密钥（仅保存在本地浏览器）",
    modelLabel: "免费模型",
    saveBtn: "保存到本地",
    testBtn: "测试连接",
    testingBtn: "测试中...",
    wipeBtn: "断开并清除密钥",
    connectedStatus: "已在本地连接",
    closeLabel: "关闭 AI 连接弹窗",
  },
  hi: {
    title: "अपना मुफ़्त AI कनेक्ट करें",
    subtitle: "User-Pays BYOK: Eve सीधे आपके ब्राउज़र से आपके मुफ़्त कोटे पर चलता है ($0 सर्वर लागत)।",
    zeroCostBadge: "केवल लोकल · $0 सर्वर लागत",
    openrouterTab: "OpenRouter (1-क्लिक)",
    geminiTab: "Google Gemini (मुफ़्त कुंजी)",
    groqTab: "Groq (तेज़ मुफ़्त कुंजी)",
    openrouterCta: "OpenRouter से साइन इन करें (मुफ़्त मॉडल)",
    openrouterHint: "कोई कॉपी-पेस्ट नहीं। OAuth PKCE का उपयोग करता है और कुंजी केवल localStorage में सहेजता है।",
    orPasteKey: "या मैन्युअल रूप से API कुंजी पेस्ट करें:",
    getFreeKey: "मुफ़्त कुंजी प्राप्त करें ↗",
    apiKeyLabel: "API कुंजी (केवल आपके ब्राउज़र में संग्रहीत)",
    modelLabel: "मुफ़्त मॉडल",
    saveBtn: "लोकल सहेजें",
    testBtn: "कनेक्शन जांचें",
    testingBtn: "जांच हो रही है...",
    wipeBtn: "डिस्कनेक्ट करें और कुंजी मिटाएं",
    connectedStatus: "लोकल रूप से कनेक्टेड",
    closeLabel: "AI कनेक्शन विंडो बंद करें",
  },
};

export interface ConnectUserAIModalProps {
  open?: boolean;
  inline?: boolean;
  onClose?: () => void;
  onConnected?: (config: UserAIConfig | null) => void;
}

export function ConnectUserAIModal({
  open = true,
  inline = false,
  onClose,
  onConnected,
}: ConnectUserAIModalProps) {
  const { language } = useLanguage();
  const lang: Language = language in COPY ? language : "en";
  const copy = COPY[lang];
  const dir = lang === "ar" ? "rtl" : "ltr";

  const [savedConfig, setSavedConfig] = useState<UserAIConfig | null>(() => getUserAIConfig());
  const [provider, setProvider] = useState<UserAIProvider>(
    () => getUserAIConfig()?.provider ?? "openrouter",
  );
  const [apiKeyInput, setApiKeyInput] = useState<string>(
    () => getUserAIConfig()?.apiKey ?? "",
  );
  const [modelInput, setModelInput] = useState<string>(
    () => getUserAIConfig()?.model ?? USER_AI_PROVIDERS.openrouter.defaultModel,
  );
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const sync = () => {
      const next = getUserAIConfig();
      setSavedConfig(next);
      if (next) {
        setProvider(next.provider);
        setApiKeyInput(next.apiKey);
        setModelInput(next.model);
      }
    };
    window.addEventListener(AURA_USER_AI_CHANGE_EVENT, sync);
    return () => window.removeEventListener(AURA_USER_AI_CHANGE_EVENT, sync);
  }, []);

  if (!inline && !open) return null;

  const meta = USER_AI_PROVIDERS[provider];

  const handleSelectProvider = (nextProvider: UserAIProvider) => {
    setProvider(nextProvider);
    setStatusMsg(null);
    if (savedConfig?.provider === nextProvider) {
      setApiKeyInput(savedConfig.apiKey);
      setModelInput(savedConfig.model);
    } else {
      setApiKeyInput("");
      setModelInput(USER_AI_PROVIDERS[nextProvider].defaultModel);
    }
  };

  const handleSave = () => {
    const trimmed = apiKeyInput.trim();
    if (!trimmed) {
      setStatusMsg({ ok: false, text: "Please enter a valid API key first." });
      return;
    }
    const saved = saveUserAIConfig({
      provider,
      apiKey: trimmed,
      model: modelInput.trim() || meta.defaultModel,
      connectedAt: new Date().toISOString(),
    });
    setSavedConfig(saved);
    setStatusMsg({ ok: true, text: `${meta.name} (${saved.model}) saved locally.` });
    onConnected?.(saved);
  };

  const handleTest = async () => {
    const trimmed = apiKeyInput.trim();
    if (!trimmed) {
      setStatusMsg({ ok: false, text: "Enter or sign in with an API key to test." });
      return;
    }
    setTesting(true);
    setStatusMsg(null);
    try {
      const res = await testUserAIConnection({
        provider,
        apiKey: trimmed,
        model: modelInput.trim() || meta.defaultModel,
        connectedAt: new Date().toISOString(),
      });
      setStatusMsg({ ok: res.ok, text: res.message });
    } finally {
      setTesting(false);
    }
  };

  const handleWipe = () => {
    clearUserAIConfig();
    setSavedConfig(null);
    setApiKeyInput("");
    setStatusMsg({ ok: true, text: "Local API key wiped from browser storage." });
    onConnected?.(null);
  };

  const card = (
    <div
      dir={dir}
      data-testid="connect-user-ai-panel"
      className={`w-full rounded-2xl border border-cyan-400/35 bg-[#0b0e18]/95 p-5 text-white shadow-[0_24px_70px_rgba(0,0,0,0.85)] backdrop-blur-2xl space-y-4 ${
        inline ? "" : "max-w-xl"
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="h-4 w-4 text-cyan-400" />
            <h2 className="font-mono text-sm font-bold text-white">{copy.title}</h2>
            <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 font-mono text-[9px] font-semibold text-emerald-300">
              {copy.zeroCostBadge}
            </span>
          </div>
          <p className="font-mono text-[11px] text-white/70 leading-relaxed">{copy.subtitle}</p>
        </div>
        {!inline && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeLabel}
            className="rounded-lg border border-white/10 p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Active connection pill */}
      {savedConfig && (
        <div
          data-testid="user-ai-connected-badge"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 font-mono text-[11px]"
        >
          <div className="flex items-center gap-2 text-emerald-200">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>
              {copy.connectedStatus}: <strong>{USER_AI_PROVIDERS[savedConfig.provider].name}</strong> ·{" "}
              {savedConfig.model}
            </span>
          </div>
          <button
            type="button"
            data-testid="wipe-user-ai-btn"
            onClick={handleWipe}
            className="inline-flex items-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/15 px-2.5 py-1 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/25"
          >
            <Trash2 className="h-3 w-3" />
            {copy.wipeBtn}
          </button>
        </div>
      )}

      {/* Provider Tabs */}
      <div
        role="tablist"
        aria-label="Free AI providers"
        className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 rounded-xl border border-white/10 bg-black/50 p-1"
      >
        {(
          [
            { id: "openrouter", label: copy.openrouterTab },
            { id: "gemini", label: copy.geminiTab },
            { id: "groq", label: copy.groqTab },
          ] as const
        ).map((tab) => {
          const active = provider === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`ai-provider-tab-${tab.id}`}
              onClick={() => handleSelectProvider(tab.id)}
              className={`rounded-lg px-2.5 py-2 font-mono text-[11px] font-semibold transition-colors ${
                active
                  ? "bg-cyan-500/25 text-cyan-200 ring-1 ring-inset ring-cyan-400/45"
                  : "text-white/65 hover:bg-white/10 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Primary 1-Click OpenRouter OAuth PKCE */}
      {provider === "openrouter" && (
        <div className="rounded-xl border border-cyan-400/30 bg-gradient-to-br from-cyan-500/15 via-black/40 to-indigo-500/15 p-3.5 space-y-2.5">
          <button
            type="button"
            data-testid="openrouter-oauth-btn"
            onClick={() => void startOpenRouterOAuth()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-300/45 bg-gradient-to-r from-cyan-500 to-indigo-500 px-4 py-2.5 font-mono text-xs font-bold text-white shadow-[0_0_24px_rgba(34,211,238,0.28)] transition-transform hover:scale-[1.01]"
          >
            <Zap className="h-4 w-4" />
            {copy.openrouterCta}
          </button>
          <p className="font-mono text-[10px] text-white/70">{copy.openrouterHint}</p>
          <div className="border-t border-white/10 pt-2 font-mono text-[10px] text-white/55">
            {copy.orPasteKey}
          </div>
        </div>
      )}

      {/* Manual Key & Model Form */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="user-ai-key-input"
            className="font-mono text-[11px] font-semibold text-white/85"
          >
            {copy.apiKeyLabel}
          </label>
          <a
            href={meta.keyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-mono text-[10px] text-cyan-300 hover:underline"
          >
            {copy.getFreeKey}
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        <div className="relative flex items-center">
          <Key className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-white/40" />
          <input
            id="user-ai-key-input"
            data-testid="user-ai-key-input"
            type={showKey ? "text" : "password"}
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
            placeholder={meta.keyPlaceholder}
            autoComplete="off"
            className="w-full rounded-xl border border-white/15 bg-black/70 py-2 pl-9 pr-10 font-mono text-xs text-white placeholder:text-white/35 focus:border-cyan-400/60 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setShowKey((prev) => !prev)}
            aria-label={showKey ? "Hide API key" : "Show API key"}
            className="absolute right-2.5 rounded p-1 text-white/50 hover:text-white"
          >
            {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </button>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="user-ai-model-select"
            className="block font-mono text-[11px] font-semibold text-white/85"
          >
            {copy.modelLabel}
          </label>
          <select
            id="user-ai-model-select"
            data-testid="user-ai-model-select"
            value={modelInput}
            onChange={(e) => setModelInput(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-black/70 px-3 py-2 font-mono text-xs text-white focus:border-cyan-400/60 focus:outline-none"
          >
            {meta.freeModels.map((m) => (
              <option key={m} value={m} className="bg-[#0b0e18] text-white">
                {m}
              </option>
            ))}
          </select>
        </div>

        {statusMsg && (
          <div
            data-testid="user-ai-status-msg"
            className={`rounded-xl border px-3 py-2 font-mono text-[11px] ${
              statusMsg.ok
                ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                : "border-rose-400/35 bg-rose-500/15 text-rose-200"
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            data-testid="save-user-ai-btn"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/20 px-3.5 py-2 font-mono text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30"
          >
            {copy.saveBtn}
          </button>
          <button
            type="button"
            data-testid="test-user-ai-btn"
            disabled={testing}
            onClick={() => void handleTest()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2 font-mono text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
          >
            {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" />}
            {testing ? copy.testingBtn : copy.testBtn}
          </button>
        </div>
      </div>
    </div>
  );

  if (inline) return card;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
    >
      {card}
    </div>
  );
}
