import { motion } from "framer-motion";
import { Wallet, ChevronRight, Lock, CheckCircle2, Globe } from "lucide-react";
import type { User } from "@/app/context/wallet-context";
import type { ExternalAppContext } from "@/lib/pi-signin";

interface ConnectStepProps {
  t: (en: string, ar: string, zh: string, hi?: string) => string;
  walletConnected: boolean;
  user: User | null;
  handleConnect: () => void;
  isConnecting: boolean;
  isPiBrowser: boolean;
  connectError: string | null;
  onDemoConnect?: () => void;
  onPiSignIn?: () => void;
  onContinue?: () => void;
  externalApp?: ExternalAppContext | null;
}

export function ConnectStep({
  t,
  walletConnected,
  user,
  handleConnect,
  isConnecting,
  isPiBrowser,
  connectError,
  onDemoConnect,
  onPiSignIn,
  externalApp,
}: ConnectStepProps) {
  return (
    <div className="text-center">
      {externalApp && (
        <div
          data-testid="external-app-banner"
          className="mb-5 px-4 py-2.5 rounded-xl bg-cyan-500/10 border border-cyan-400/30 text-start flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <p className="text-[11px] font-mono font-bold text-cyan-300 uppercase tracking-wider">
              {t("External App KYA Delegation", "تفويض KYA لتطبيق خارجي", "外部应用 KYA 授权", "बाहरी ऐप KYA प्रतिनिधिमंडल")}
            </p>
            <p className="text-xs font-mono text-white/70 truncate">
              {externalApp.name} · <span className="text-white/40">{externalApp.origin}</span>
            </p>
          </div>
          <Globe className="w-4 h-4 text-cyan-300 shrink-0" />
        </div>
      )}
      <div className="w-16 h-16 sm:w-20 sm:h-20 mx-auto mb-5 sm:mb-6 rounded-2xl bg-electric-blue/10 border border-electric-blue/20 flex items-center justify-center">
        <Wallet className="w-8 h-8 sm:w-10 sm:h-10 text-electric-blue" />
      </div>
      <h2 className="text-xl sm:text-2xl font-sans font-bold mb-2">
        {t("Connect Wallet", "اتصل بالمحفظة", "连接钱包", "वॉलेट जोड़ें")}
      </h2>
      <p className="text-white/50 font-sans text-sm mb-6 sm:mb-8 max-w-sm mx-auto leading-relaxed">
        {t(
          "Link your Pi Network wallet to begin your decentralized identity journey",
          "اربط محفظة شبكة Pi لبدء رحلة هويتك اللامركزية",
          "连接您的 Pi 网络钱包，开始您的去中心化身份之旅",
          "अपनी विकेंद्रीकृत पहचान यात्रा शुरू करने के लिए अपना Pi Network वॉलेट जोड़ें"
        )}
      </p>

      {walletConnected || user?.walletAddress ? (
        <div className="bg-neon-green/10 border border-neon-green/25 rounded-2xl p-4 sm:p-5 mb-4">
          <div className="flex items-center justify-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-neon-green shrink-0" />
            <span className="font-mono text-sm font-semibold text-neon-green">
              {t("Connected", "متصل", "已连接", "कनेक्टेड")}
            </span>
          </div>
          {user?.piUsername && (
            <p className="text-white font-mono text-sm font-medium mt-2">
              @{user.piUsername}
            </p>
          )}
          <p className="text-white/50 font-mono text-xs mt-1 text-center break-all">
            {user?.walletAddress
              ? `${user.walletAddress.slice(0, 12)}...${user.walletAddress.slice(-6)}`
              : "Connected"}
          </p>
        </div>
      ) : (
        <motion.button
          whileHover={{ scale: 1.03, transition: { ease: [0.16, 1, 0.3, 1] as const } }}
          whileTap={{ scale: 0.97, transition: { ease: [0.16, 1, 0.3, 1] as const } }}
          onClick={handleConnect}
          disabled={isConnecting}
          className="min-h-[48px] w-full max-w-sm mx-auto bg-gradient-to-r from-electric-blue/85 to-blue-600/85 text-white font-sans font-semibold py-3.5 px-6 sm:px-8 rounded-xl backdrop-blur-md shadow-lg shadow-electric-blue/10 border border-glass-hover flex items-center justify-center gap-3 hover:shadow-lg hover:shadow-electric-blue/20 transition-shadow disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue"
        >
          {isConnecting ? (
            <>
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              {t("CONNECTING...", "جاري الاتصال...", "连接中...", "कनेक्ट हो रहा है...")}
            </>
          ) : (
            <>
              <Wallet className="w-5 h-5" />
              {t("CONNECT PI WALLET", "اتصل بمحفظة PI", "连接 PI 钱包", "PI वॉलेट जोड़ें")}
              <ChevronRight className="w-4 h-4" />
            </>
          )}
        </motion.button>
      )}

      {!isPiBrowser && !walletConnected && !user?.walletAddress && onPiSignIn && (
        <div className="mt-3">
          <button
            type="button"
            onClick={onPiSignIn}
            data-testid="pi-signin-external-btn"
            className="w-full max-w-sm mx-auto py-3.5 px-5 rounded-xl bg-gradient-to-r from-purple-600/30 to-cyan-500/20 border border-purple-400/40 text-white font-sans font-semibold text-sm hover:from-purple-600/40 hover:to-cyan-500/30 transition-all flex items-center justify-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
          >
            <Globe className="w-4 h-4 text-purple-300 shrink-0" />
            <span>
              {t(
                "Sign In with Pi (Any Browser)",
                "تسجيل الدخول عبر Pi (أي متصفح)",
                "使用 Pi 登录（任意浏览器）"
              )}
            </span>
          </button>
          <p className="mt-1.5 text-[10px] font-mono text-white/40">
            {t(
              "Pi Sign-In + PiVerify → issues did:axiom:pi:<uid> KYA for external apps",
              "Pi Sign-In + PiVerify ← إصدار شهادة did:axiom:pi:<uid> لتفويض وكلائك عبر أي تطبيق خارجي",
              "Pi Sign-In + PiVerify → 为外部应用签发 did:axiom:pi:<uid> KYA 凭证"
            )}
          </p>
        </div>
      )}

      {!isPiBrowser && !walletConnected && !user?.walletAddress && onDemoConnect && (
        <div className="mt-4">
          <button
            onClick={onDemoConnect}
            className="w-full max-w-sm mx-auto py-3 px-4 rounded-xl bg-glass border border-glass-hover text-subtle font-mono text-sm hover:bg-glass-hover transition-colors flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-green focus-visible:ring-offset-2 focus-visible:ring-offset-black"
          >
            <span className="w-3 h-3 rounded-full bg-neon-green/60 animate-pulse" />
            {t("Try Demo Mode", "تجربة وضع العرض التوضيحي", "试用演示模式")}
          </button>
        </div>
      )}

      {!isPiBrowser && !walletConnected && !user?.walletAddress && (
        <div className="mt-4 px-4 py-3 rounded-xl bg-yellow-500/5 border border-yellow-500/20">
          <p className="text-yellow-500 font-mono text-xs font-bold mb-1">
            {t("Pi Browser Required", "يتطلب Pi Browser", "需要 Pi 浏览器")}
          </p>
          <p className="text-white/40 font-mono text-[10px]">
            {t(
              "Open this app inside Pi Browser to connect your wallet and claim your identity.",
              "افتح هذا التطبيق داخل Pi Browser لربط محفظتك والحصول على هويتك.",
              "请在 Pi 浏览器中打开此应用以连接钱包并认领您的身份。"
            )}
          </p>
        </div>
      )}

      {connectError && (
        <div className="mt-4 px-4 py-3 rounded-xl bg-red-500/5 border border-red-500/20">
          <p className="text-red-400 font-mono text-xs">{connectError}</p>
        </div>
      )}

      <div className="mt-6 sm:mt-8 flex items-center justify-center gap-2 text-white/35">
        <Lock className="w-3.5 h-3.5 shrink-0" />
        <span className="font-mono text-xs">
          {t(
            "Non-custodial · Your keys, your identity",
            "غير وصائي · مفاتيحك، هويتك",
            "非托管 · 您的密钥，您的身份",
            "गैर-कस्टोडियल · आपकी कुंजियाँ, आपकी पहचान"
          )}
        </span>
      </div>
    </div>
  );
}
