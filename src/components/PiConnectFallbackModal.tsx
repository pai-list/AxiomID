"use client";

import React, { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, RefreshCw, ShieldCheck, Smartphone, Sparkles, X } from "lucide-react";
import { useLanguage, type Language } from "@/app/context/language-context";
import { buildPiBrowserUrls } from "@/lib/pi-sdk";
import { getPiOAuthClientId } from "@/lib/pi-signin";

interface PiConnectFallbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExploreDemo?: () => void;
  onRetryDirectAuth?: () => void;
  piNetUrl?: string;
  targetPath?: string;
}

const MODAL_COPY: Record<
  Language,
  {
    title: string;
    subtitle: string;
    bodyPrefix: string;
    bodyHighlight: string;
    bodySuffix: string;
    openPiApp: string;
    openPiNet: string;
    copyLink: string;
    copied: string;
    retryDirect: string;
    oauthSignIn: string;
    exploreDemo: string;
    close: string;
  }
> = {
  en: {
    title: "Open in Pi Browser",
    subtitle: "Launch Pi Browser for instant login & KYC verification",
    bodyPrefix: "Live Pi Network authentication, KYC verification, and Pi Payments run inside ",
    bodyHighlight: "Pi Browser",
    bodySuffix: ". Tap below to open directly in the Pi Browser app or via PiNet.",
    openPiApp: "Open Pi Browser App",
    openPiNet: "Open via PiNet Web",
    copyLink: "Copy URL for Pi Browser",
    copied: "Copied!",
    retryDirect: "Already in Pi Browser? Connect Now",
    oauthSignIn: "Sign in with Pi (Web OAuth)",
    exploreDemo: "EXPLORE DEMO MODE",
    close: "Close modal",
  },
  ar: {
    title: "افتح في متصفح Pi Browser",
    subtitle: "افتح متصفح Pi لتسجيل الدخول والتحقق بسلاسة",
    bodyPrefix: "تسجيل الدخول الحقيقي بشبكة Pi والتحقق من الهوية (KYC) والمدفوعات تعمل داخل ",
    bodyHighlight: "Pi Browser",
    bodySuffix: ". اضغط أدناه لفتح التطبيق مباشرةً في Pi Browser أو عبر PiNet.",
    openPiApp: "فتح تطبيق Pi Browser مباشرة",
    openPiNet: "فتح عبر PiNet Web",
    copyLink: "نسخ الرابط لمتصفح Pi",
    copied: "تم النسخ!",
    retryDirect: "أنت بالفعل داخل Pi Browser؟ اتصل الآن",
    oauthSignIn: "تسجيل الدخول عبر Pi (متصفح عادي)",
    exploreDemo: "استكشاف الوضع التجريبي",
    close: "إغلاق النافذة",
  },
  zh: {
    title: "在 Pi Browser 中打开",
    subtitle: "一键启动 Pi Browser 完成登录与身份验证",
    bodyPrefix: "实时 Pi Network 钱包登录、KYC 验证与支付运行于 ",
    bodyHighlight: "Pi Browser",
    bodySuffix: "。点击下方即可直接在 Pi Browser 或 PiNet 中打开。",
    openPiApp: "直接打开 Pi Browser 应用",
    openPiNet: "通过 PiNet 网页打开",
    copyLink: "复制 Pi Browser 链接",
    copied: "已复制！",
    retryDirect: "已在 Pi Browser 中？立即连接",
    oauthSignIn: "使用 Pi 账号登录 (OAuth)",
    exploreDemo: "体验演示模式",
    close: "关闭窗口",
  },
  hi: {
    title: "Pi Browser में खोलें",
    subtitle: "आसान लॉगिन और KYC सत्यापन के लिए Pi Browser खोलें",
    bodyPrefix: "लाइव Pi Network लॉगिन, KYC सत्यापन और भुगतान ",
    bodyHighlight: "Pi Browser",
    bodySuffix: " में चलते हैं। सीधे Pi Browser ऐप या PiNet में खोलने के लिए नीचे टैप करें।",
    openPiApp: "Pi Browser ऐप खोलें",
    openPiNet: "PiNet वेब के माध्यम से खोलें",
    copyLink: "Pi Browser के लिए लिंक कॉपी करें",
    copied: "कॉपी हो गया!",
    retryDirect: "पहले से Pi Browser में हैं? अभी कनेक्ट करें",
    oauthSignIn: "Pi के साथ साइन इन करें (OAuth)",
    exploreDemo: "डेमो मोड देखें",
    close: "बंद करें",
  },
};

export function PiConnectFallbackModal({
  isOpen,
  onClose,
  onExploreDemo,
  onRetryDirectAuth,
  piNetUrl,
  targetPath = "/dashboard/settings",
}: PiConnectFallbackModalProps) {
  const { language } = useLanguage();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const lang: Language = language in MODAL_COPY ? language : "en";
  const copy = MODAL_COPY[lang];
  const urls = buildPiBrowserUrls(targetPath);
  const resolvedPiNetUrl = piNetUrl || urls.piNetUrl;
  const hasOAuthClient = Boolean(getPiOAuthClientId());

  const handleCopyUrl = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(urls.directHttpsUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // Ignore clipboard permission denials
    }
  };

  return (
    <div
      dir={lang === "ar" ? "rtl" : "ltr"}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pi-connect-fallback-title"
      data-testid="pi-connect-fallback-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0f1320]/95 p-5 sm:p-6 text-zinc-100 shadow-2xl ring-1 ring-inset ring-white/[0.08]">
        <button
          type="button"
          onClick={onClose}
          aria-label={copy.close}
          className="absolute end-3 top-3 flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/15 text-amber-300">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0 pe-6">
            <h2
              id="pi-connect-fallback-title"
              className="font-sans text-base font-semibold tracking-tight text-white"
            >
              {copy.title}
            </h2>
            <p className="font-sans text-xs text-zinc-400">
              {copy.subtitle}
            </p>
          </div>
        </div>

        <p className="mb-5 font-sans text-sm leading-relaxed text-zinc-300">
          {copy.bodyPrefix}
          <span className="font-semibold text-amber-300">{copy.bodyHighlight}</span>
          {copy.bodySuffix}
        </p>

        <div className="flex flex-col gap-2.5">
          {/* Primary: Direct Pi Browser Mobile App Deep Link (pi://) */}
          <a
            href={urls.piBrowserDeepLink}
            target="_top"
            rel="noopener noreferrer"
            data-testid="open-pi-browser-deeplink"
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 font-sans text-sm font-semibold text-zinc-950 hover:bg-amber-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <Smartphone className="h-4 w-4" />
            <span>{copy.openPiApp}</span>
            <ExternalLink className="h-4 w-4" />
          </a>

          {/* Secondary: Registered PiNet URL (axiomid8992.pinet.com) */}
          <a
            href={resolvedPiNetUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="open-pinet-link"
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-2.5 font-sans text-sm font-medium text-amber-200 hover:bg-amber-500/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <span>{copy.openPiNet}</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>

          {/* Direct Retry / OAuth escape hatch (for Pi Browser custom UAs or Web OAuth) */}
          {onRetryDirectAuth && (
            <button
              type="button"
              data-testid="retry-direct-pi-auth-btn"
              onClick={() => {
                onClose();
                onRetryDirectAuth();
              }}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-4 py-2.5 font-sans text-sm font-medium text-emerald-200 hover:bg-emerald-500/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{hasOAuthClient ? copy.oauthSignIn : copy.retryDirect}</span>
            </button>
          )}

          {/* Copy direct HTTPS link for pasting in Pi Browser address bar */}
          <button
            type="button"
            data-testid="copy-pi-browser-url-btn"
            onClick={() => void handleCopyUrl()}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-4 py-2 font-sans text-xs font-medium text-zinc-300 hover:bg-white/[0.1] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span className="truncate">{copied ? copy.copied : `${copy.copyLink} (${urls.directHttpsUrl.replace("https://", "")})`}</span>
          </button>

          {onExploreDemo && (
            <button
              type="button"
              onClick={() => {
                onExploreDemo();
                onClose();
              }}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-2.5 font-sans text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <Sparkles className="h-4 w-4" />
              <span>{copy.exploreDemo}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
