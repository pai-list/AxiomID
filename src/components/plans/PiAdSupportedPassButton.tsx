"use client";

import { useState } from "react";
import { Loader2, Play, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useLanguage, type Language } from "@/app/context/language-context";
import { showRewardedAd } from "@/lib/pi-sdk";

const AD_PASS_COPY: Record<
  Language,
  {
    badge: string;
    title: string;
    desc: string;
    cta: string;
    watching: string;
    unlocked: string;
  }
> = {
  en: {
    badge: "PI AD NETWORK · FREE PASS",
    title: "Unlock AuraOS Free via Pi Ads",
    desc: "Not subscribed? Watch a short Pi Ad Network rewarded ad to earn XP and unlock today's free AuraOS AI pass.",
    cta: "Watch Ad & Unlock (+XP)",
    watching: "Verifying Pi Ad reward…",
    unlocked: "Free AuraOS Pass Unlocked",
  },
  ar: {
    badge: "شبكة إعلانات Pi · وصول مجاني",
    title: "فعّل AuraOS مجانًا عبر إعلانات Pi",
    desc: "غير مشترك؟ شاهد إعلانًا قصيرًا من شبكة Pi Ad Network لكسب نقاط XP وفتح الوصول المجاني لـ AuraOS اليوم.",
    cta: "شاهد الإعلان وافتح الوصول (+XP)",
    watching: "جارٍ التحقق من مكافأة الإعلان…",
    unlocked: "تم تفعيل الوصول المجاني لـ AuraOS",
  },
  zh: {
    badge: "Pi 广告网络 · 免费通行",
    title: "通过 Pi 广告免费解锁 AuraOS",
    desc: "未订阅用户可观看 Pi Ad Network 激励广告获取 XP，立即解锁今日 AuraOS 免费使用权限。",
    cta: "观看广告解锁 (+XP)",
    watching: "正在验证 Pi 广告奖励…",
    unlocked: "已解锁 AuraOS 免费通行证",
  },
  hi: {
    badge: "Pi विज्ञापन नेटवर्क · मुफ़्त पास",
    title: "Pi विज्ञापनों से AuraOS मुफ़्त अनलॉक करें",
    desc: "सदस्यता नहीं है? XP कमाने और आज का मुफ़्त AuraOS पास अनलॉक करने के लिए एक छोटा Pi Ad देखें।",
    cta: "विज्ञापन देखें और अनलॉक करें (+XP)",
    watching: "Pi विज्ञापन पुरस्कार सत्यापित हो रहा है…",
    unlocked: "AuraOS मुफ़्त पास अनलॉक हो गया",
  },
};

export function PiAdSupportedPassButton() {
  const { language } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const lang: Language = language in AD_PASS_COPY ? language : "en";
  const copy = AD_PASS_COPY[lang];

  const handleWatchAd = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const adResult = await showRewardedAd();
      if (!adResult.success || !adResult.adId) {
        toast.info(copy.cta);
        return;
      }

      const token =
        typeof window !== "undefined" ? localStorage.getItem("pi_access_token") : null;
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch("/api/pi/ads/verify", {
        method: "POST",
        headers,
        body: JSON.stringify({ adId: adResult.adId }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || "Failed to verify Pi Ad reward");
        return;
      }

      setUnlocked(true);
      toast.success(copy.unlocked);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Pi Ad Network unavailable");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      data-testid="pi-ad-supported-pass"
      className="mt-4 rounded-xl border border-emerald-400/25 bg-emerald-500/[0.06] p-3.5 text-start"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[9px] font-semibold uppercase tracking-wider text-emerald-300">
          {copy.badge}
        </span>
        <Sparkles className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
      </div>
      <p className="mt-1 font-sans text-xs font-semibold text-white">{copy.title}</p>
      <p className="mt-0.5 font-sans text-[11px] leading-snug text-slate-400">{copy.desc}</p>
      <button
        type="button"
        data-testid="pi-ad-unlock-btn"
        disabled={loading}
        onClick={() => void handleWatchAd()}
        className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/20 px-3 py-2 font-sans text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/30 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
      >
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Play className="h-3.5 w-3.5" />
        )}
        <span>{loading ? copy.watching : unlocked ? copy.unlocked : copy.cta}</span>
      </button>
    </div>
  );
}
