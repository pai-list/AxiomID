"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useWallet } from "@/app/context/wallet-context";
import { useLanguage } from "@/app/context/language-context";
import { pickLocale } from "@/i18n";
import { Shield, User, Zap, AtSign, Globe, Copy, Check, Share2 } from "lucide-react";
import { sharePassport } from "@/lib/pi-native-features";

/**
 * Settings tab — thin wrapper linking to existing /dashboard/settings page.
 * Shows user info, vanity URL, and quick links.
 */
export function SettingsTab() {
  const { user } = useWallet();
  const { language } = useLanguage();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const vanityUrl = user?.piUsername
    ? `https://${user.piUsername}.axiomid.app`
    : null;

  const handleCopy = async () => {
    if (!vanityUrl) return;
    if (!navigator.clipboard) {
      try {
        await navigator.share({ url: vanityUrl });
      } catch {
        // share cancelled or unavailable
      }
      return;
    }
    await navigator.clipboard.writeText(vanityUrl);
    setCopied(true);
  };

  const handleShare = async () => {
    if (!vanityUrl) return;
    await sharePassport({
      title: "AxiomID Vanity URL",
      text: `Check out my AxiomID profile at ${vanityUrl}`,
      url: vanityUrl,
    });
  };

  return (
    <div className="space-y-5">
      {/* Vanity URL */}
      {vanityUrl && (
        <div className="bento-card p-5">
          <h3 className="text-xs uppercase tracking-wider font-semibold text-faint mb-3">
            {pickLocale(language, {
              en: "Your Vanity URL",
              ar: "رابطك المخصص",
              zh: "专属域名链接",
              hi: "आपका कस्टम URL",
            })}
          </h3>
          <div className="flex items-center gap-3">
            <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
            <a
              href={vanityUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-mono text-emerald-400 hover:underline truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/50 rounded px-1"
            >
              {vanityUrl}
            </a>
            <div className="ms-auto flex items-center gap-1">
              <button
                type="button"
                onClick={handleShare}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-white/[0.05] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/50"
                aria-label={pickLocale(language, {
                  en: "Share vanity URL",
                  ar: "مشاركة الرابط المخصص",
                  zh: "分享专属链接",
                  hi: "कस्टम URL साझा करें",
                })}
              >
                <Share2 className="w-4 h-4 text-faint" />
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-white/[0.05] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/50"
                aria-label={
                  copied
                    ? pickLocale(language, { en: "Copied", ar: "تم النسخ", zh: "已复制", hi: "कॉपी हुआ" })
                    : pickLocale(language, { en: "Copy URL", ar: "نسخ الرابط", zh: "复制链接", hi: "URL कॉपी करें" })
                }
              >
                {copied ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4 text-faint" />
                )}
              </button>
            </div>
          </div>
          <p className="text-[11px] text-faint mt-2">
            {pickLocale(language, {
              en: "Share this URL to show your passport and trust score.",
              ar: "شارك هذا الرابط لعرض جوازك ونقاط ثقتك.",
              zh: "分享此链接以展示您的护照和信任分数。",
              hi: "अपना पासपोर्ट और विश्वास स्कोर दिखाने के लिए यह URL साझा करें।",
            })}
          </p>
        </div>
      )}

      {/* User info summary */}
      <div className="bento-card p-5">
        <h3 className="text-xs uppercase tracking-wider font-semibold text-faint mb-3">
          {pickLocale(language, { en: "Account", ar: "الحساب", zh: "账户", hi: "खाता" })}
        </h3>
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <User className="w-4 h-4 text-faint" />
            <span className="text-sm font-mono text-subtle">
              {user?.piUsername ||
                pickLocale(language, { en: "Not set", ar: "غير محدد", zh: "未设置", hi: "सेट नहीं" })}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <AtSign className="w-4 h-4 text-faint" />
            <span className="text-[11px] font-mono text-faint">
              {user?.walletAddress
                ? `${user.walletAddress.slice(0, 6)}...${user.walletAddress.slice(-4)}`
                : pickLocale(language, { en: "Not connected", ar: "غير متصل", zh: "未连接", hi: "कनेक्ट नहीं" })}
            </span>
          </div>
        </div>
      </div>

      {/* Quick links to full settings */}
      <div className="bento-card p-5">
        <h3 className="text-xs uppercase tracking-wider font-semibold text-faint mb-3">
          {pickLocale(language, { en: "Settings", ar: "الإعدادات", zh: "设置", hi: "सेटिंग्स" })}
        </h3>
        <div className="space-y-2">
          <Link
            href="/dashboard/settings"
            className="flex min-h-[44px] items-center gap-3 p-2.5 rounded-lg hover:bg-white/[0.03] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue"
          >
            <Shield className="w-4 h-4 text-faint" />
            <span className="text-xs font-mono text-subtle">
              {pickLocale(language, {
                en: "Full Settings →",
                ar: "الإعدادات الكاملة ←",
                zh: "完整设置 →",
                hi: "पूरी सेटिंग्स →",
              })}
            </span>
          </Link>
          <Link
            href="/dashboard/settings"
            className="flex min-h-[44px] items-center gap-3 p-2.5 rounded-lg hover:bg-white/[0.03] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue"
          >
            <Zap className="w-4 h-4 text-faint" />
            <span className="text-xs font-mono text-subtle">
              {pickLocale(language, {
                en: "XP Ledger →",
                ar: "سجل XP ←",
                zh: "XP 账本 →",
                hi: "XP लेज़र →",
              })}
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}
