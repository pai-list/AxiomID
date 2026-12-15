"use client";

import { useState, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { toast } from "sonner";
import { useWallet } from "../../context/wallet-context";
import { useLanguage } from "../../context/language-context";
import { getLevelProgress, getNextLevelXP, TIERS, Tier } from "@/lib/tiers";
import { createUserDid } from "@/lib/did";
import { Shield, User, Zap, CheckCircle, AtSign, MessageCircle, Key, Download, AlertTriangle, ArrowLeft, Sparkles, ExternalLink, Loader2, ShieldCheck } from "lucide-react";
import { ConnectUserAIModal } from "@/components/os/ConnectUserAIModal";
import { PiConnectFallbackModal } from "@/components/PiConnectFallbackModal";
import { buildPiBrowserUrls, checkPiBrowser } from "@/lib/pi-sdk";
import { getPiOAuthClientId } from "@/lib/pi-signin";

interface LedgerEntry {
  id: string;
  amount: number;
  reason: string;
  createdAt: string;
}

interface StatusDetails {
  recentLedger: LedgerEntry[];
  stats: {
    totalActions: number;
    totalXP: number;
  };
}

type SidebarTab = "profile" | "accounts" | "ledger" | "ai" | "settings";

const SIDEBAR_TABS: { id: SidebarTab; icon: typeof User; labelKey: string; fallbackLabel?: string }[] = [
  { id: "profile", icon: User, labelKey: "settings_sidebar_profile" },
  { id: "accounts", icon: AtSign, labelKey: "settings_sidebar_accounts" },
  { id: "ledger", icon: Zap, labelKey: "settings_sidebar_ledger" },
  { id: "ai", icon: Sparkles, labelKey: "settings_sidebar_ai", fallbackLabel: "Free AI (BYOK)" },
  { id: "settings", icon: Shield, labelKey: "settings_sidebar_settings" },
];

export default function SettingsPage() {
  const { user, isConnecting, error: walletError, isPiBrowser, piAccessToken, connectWallet, connectDemo, claimAction, refreshUser } = useWallet();
  const { t, language } = useLanguage();
  const [activeTab, setActiveTab] = useState<SidebarTab>("profile");
  const [showPiFallback, setShowPiFallback] = useState(false);
  const [verifyingPiKyc, setVerifyingPiKyc] = useState(false);
  const [kycFeedback, setKycFeedback] = useState<{ kind: "success" | "pending" | "error"; text: string } | null>(null);

  // Modal states
  const [activePlatform, setActivePlatform] = useState<"connect_wallet" | "security_circle" | "complete_kyc" | null>(null);
  const [handleInput, setHandleInput] = useState("");
  const [submittingClaim, setSubmittingClaim] = useState(false);
  const [activeVc, setActiveVc] = useState<unknown>(null);
  const [copied, setCopied] = useState(false);

  // Disconnect confirmation
  const [disconnectPlatform, setDisconnectPlatform] = useState<"connect_wallet" | "security_circle" | "complete_kyc" | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);
  const disconnectDialogRef = useRef<HTMLDialogElement>(null);

  // Refs for dialogs
  const connectDialogRef = useRef<HTMLDialogElement>(null);
  const vcDialogRef = useRef<HTMLDialogElement>(null);

  const { data: statusDetails, isLoading: detailsLoading, refetch: refetchStatus } = useQuery<StatusDetails>({
    queryKey: ["user-status"],
    queryFn: async () => {
      const storedToken = typeof window !== "undefined" ? localStorage.getItem("pi_access_token") : null;
      const headers: Record<string, string> = {};
      if (storedToken) {
        headers["Authorization"] = `Bearer ${storedToken}`;
      }
      const res = await fetch("/api/user/status", { headers });
      if (!res.ok) throw new Error("Failed to fetch status");
      const data = await res.json();
      return {
        recentLedger: data.recentLedger || [],
        stats: data.stats || { totalActions: 0, totalXP: 0 },
      };
    },
    enabled: !!user,
  });

  const handleDialogBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    const dialog = e.currentTarget;
    const rect = dialog.getBoundingClientRect();
    const isInContent =
      rect.top <= e.clientY &&
      e.clientY <= rect.top + rect.height &&
      rect.left <= e.clientX &&
      e.clientX <= rect.left + rect.width;
    if (!isInContent) {
      dialog.close();
    }
  };

  const openConnectModal = (platform: "connect_wallet" | "security_circle" | "complete_kyc") => {
    setActivePlatform(platform);
    setHandleInput("");
    connectDialogRef.current?.showModal();
  };

  const handleVerifyPiKyc = async () => {
    if (verifyingPiKyc) return;
    setVerifyingPiKyc(true);
    setKycFeedback(null);
    const isAr = language === "ar";
    try {
      let token =
        piAccessToken ||
        (typeof window !== "undefined" ? localStorage.getItem("pi_access_token") : null);

      if (!token) {
        const connected = await connectWallet();
        if (!connected) {
          setKycFeedback({
            kind: "error",
            text: isAr
              ? "يرجى تسجيل الدخول عبر Pi Browser أولاً لإتمام التحقق."
              : "Please sign in via Pi Browser first to verify your identity.",
          });
          return;
        }
        token = typeof window !== "undefined" ? localStorage.getItem("pi_access_token") : null;
      }

      if (!token) {
        setKycFeedback({
          kind: "error",
          text: isAr
            ? "لم يتم العثور على رمز وصول Pi نشط. أعد تسجيل الدخول من Pi Browser."
            : "No active Pi access token found. Please reconnect in Pi Browser.",
        });
        return;
      }

      const res = await fetch("/api/pi/kya/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ accessToken: token }),
      });

      const payload = await res.json().catch(() => ({}));
      const data = payload.data ?? payload;

      if (!res.ok) {
        const errMsg =
          payload.error ||
          (isAr ? "تعذّر التحقق من هوية Pi حاليًا. حاول مرة أخرى." : "Pi KYC verification failed. Please try again.");
        setKycFeedback({ kind: "error", text: errMsg });
        toast.error(errMsg);
        return;
      }

      await Promise.all([refreshUser(), refetchStatus()]);

      if (data.kycStatus === "VERIFIED") {
        const okMsg = isAr
          ? "تم التحقق من هويتك عبر Pi Network بنجاح!"
          : "Your Pi Network identity (KYC / PiVerify) is now verified!";
        setKycFeedback({ kind: "success", text: okMsg });
        toast.success(okMsg);
      } else {
        const pendingMsg = isAr
          ? "حسابك متصل ولكن حالة KYC لا تزال قيد الانتظار على Pi Network. يمكنك إكمال مسار التوثيق في /claim."
          : "Connected, but Pi KYC is still pending on Pi Network. You can complete full verification on /claim.";
        setKycFeedback({ kind: "pending", text: pendingMsg });
        toast.info(pendingMsg);
      }
    } catch {
      const errMsg = isAr
        ? "حدث خطأ في الاتصال أثناء التحقق من Pi KYC."
        : "Network error while verifying Pi KYC.";
      setKycFeedback({ kind: "error", text: errMsg });
      toast.error(errMsg);
    } finally {
      setVerifyingPiKyc(false);
    }
  };

  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handleInput.trim() || !activePlatform) return;

    setSubmittingClaim(true);
    const actionType = activePlatform;
    const success = await claimAction(actionType, { handle: handleInput.trim() });
    setSubmittingClaim(false);

    if (success) {
      connectDialogRef.current?.close();
      await refetchStatus();
    }
  };

  const openVcModal = (actionType: string) => {
    const stamp = user?.stamps?.find((s) => s.type === actionType);
    if (!stamp) return;
    try {
      const raw = stamp.metadata;
      if (!raw || typeof raw !== "string" || raw.trim() === "" || raw.trim() === "{}") {
        setActiveVc({ error: t("vc_no_data") });
        vcDialogRef.current?.showModal();
        return;
      }
      const parsedVc = JSON.parse(raw);
      if (!parsedVc || typeof parsedVc !== "object" || Object.keys(parsedVc).length === 0) {
        setActiveVc({ error: t("vc_empty_metadata") });
      } else {
        setActiveVc(parsedVc);
      }
    } catch {
      setActiveVc({ error: t("vc_parse_error") });
    }
    vcDialogRef.current?.showModal();
  };

  const copyVcPayload = () => {
    if (!activeVc) return;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(JSON.stringify(activeVc, null, 2));
    }
    setCopied(true);
    toast.success(t('settings_vc_copied'));
    setTimeout(() => setCopied(false), 2000);
  };

  const isPlatformConnected = (platform: "connect_wallet" | "security_circle" | "complete_kyc") => {
    return !!user?.stamps?.some((s) => s.type === platform);
  };

  const openDisconnectModal = (platform: "connect_wallet" | "security_circle" | "complete_kyc") => {
    setDisconnectPlatform(platform);
    disconnectDialogRef.current?.showModal();
  };

  const handleDisconnect = async () => {
    if (!disconnectPlatform) return;
    setDisconnecting(true);
    try {
      const storedToken = localStorage.getItem("pi_access_token");
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (storedToken) {
        headers["Authorization"] = `Bearer ${storedToken}`;
      }
      const res = await fetch("/api/social/disconnect", {
        method: "POST",
        headers,
        body: JSON.stringify({ platform: disconnectPlatform }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || t('settings_disconnect_failed'));
        return;
      }

      disconnectDialogRef.current?.close();
      setDisconnectPlatform(null);
      await Promise.all([refetchStatus(), refreshUser()]);
    } catch {
      toast.error(t('settings_disconnect_failed'));
    } finally {
      setDisconnecting(false);
    }
  };

  const handleExportData = () => {
    if (!user) return;
    const exportPayload = {
      exportedAt: new Date().toISOString(),
      protocol: "AxiomID",
      passport: {
        piUsername: user.piUsername,
        walletAddress: user.walletAddress,
        did: user.did || createUserDid(user.id),
        tier: user.tier,
        xp: user.xp,
        trustScore: user.trustScore,
        kycStatus: user.kycStatus,
        agentId: user.agent?.id,
        createdAt: user.createdAt,
      },
      stamps: user.stamps || [],
      xpLedger: statusDetails?.recentLedger || [],
      stats: statusDetails?.stats || { totalActions: 0, totalXP: 0 },
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `axiomid-passport-${user.piUsername || "export"}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Passport data exported");
  };

  const PLATFORMS: { id: "connect_wallet" | "security_circle" | "complete_kyc"; icon: React.ReactNode; label: string; xp: number }[] = [
    { id: "connect_wallet", icon: <AtSign className="w-4 h-4" />, label: "Wallet Connection", xp: 100 },
    { id: "security_circle", icon: <MessageCircle className="w-4 h-4" />, label: "Security Circle", xp: 150 },
    { id: "complete_kyc", icon: <Key className="w-4 h-4" />, label: "KYC Verification", xp: 200 },
  ];

  // XP Progress Calculation
  const xp = user?.xp || 0;
  const tier = user?.tier || "Visitor";
  const range = {
    min: TIERS[tier as Tier] ?? 0,
    max: getNextLevelXP(tier as Tier) ?? 2500,
  };
  const progressPercent = getLevelProgress(xp, tier as Tier);

  // User initials for avatar
  const userInitials = user?.piUsername
    ? user.piUsername.slice(0, 2).toUpperCase()
    : user?.did
      ? user.did.slice(-2).toUpperCase()
      : "??";

  if (!user) {
    const detectedPiEnv =
      isPiBrowser || (typeof window !== "undefined" && checkPiBrowser());
    const hasPiOAuth = Boolean(getPiOAuthClientId());
    const piUrls = buildPiBrowserUrls("/dashboard/settings");
    const isAr = language === "ar";

    const handleSettingsConnect = () => {
      if (typeof window !== "undefined" && !detectedPiEnv && !hasPiOAuth) {
        setShowPiFallback(true);
        return;
      }
      void connectWallet();
    };
    return (
      <>
        <div
          dir={isAr ? "rtl" : "ltr"}
          className="bento-card max-w-md w-full mx-auto p-7 sm:p-8 text-center backdrop-blur-md"
          style={{ border: '1px solid var(--card-border)' }}
        >
          <div className="mb-3 flex justify-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-500/15">
              <Shield className="w-6 h-6 text-emerald-400" />
            </span>
          </div>
          <div className="mb-3 flex justify-center">
            <span
              data-testid="settings-pi-env-badge"
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-sans text-[11px] font-medium ${
                detectedPiEnv
                  ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-300"
                  : "border-amber-400/30 bg-amber-500/10 text-amber-300"
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${detectedPiEnv ? "bg-emerald-400" : "bg-amber-400"}`}
              />
              {detectedPiEnv
                ? isAr
                  ? "Pi Browser جاهز للاتصال"
                  : "Pi Browser Ready"
                : isAr
                  ? "يتطلب فتح Pi Browser لتسجيل الدخول الحقيقي"
                  : "Open in Pi Browser for Live Login"}
            </span>
          </div>
          <h2 className="text-2xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>{t('settings_sovereign_title')}</h2>
          <p className="mb-5 text-sm" style={{ color: 'var(--text-secondary)' }}>{t('settings_wallet_prompt')}</p>

          {walletError && (
            <div
              role="alert"
              data-testid="settings-wallet-error"
              className="mb-4 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-start font-sans text-xs text-rose-200"
            >
              {walletError}
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              data-testid="settings-connect-pi-btn"
              disabled={isConnecting}
              onClick={handleSettingsConnect}
              className="btn-primary w-full py-3 text-white flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {isConnecting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {isConnecting
                  ? isAr
                    ? "جارٍ الاتصال بـ Pi Browser..."
                    : "Connecting to Pi Browser..."
                  : t('connect_wallet')}
              </span>
            </button>

            {!detectedPiEnv && (
              <a
                href={piUrls.piBrowserDeepLink}
                target="_top"
                rel="noopener noreferrer"
                data-testid="settings-open-pi-browser-link"
                className="w-full py-2.5 rounded-xl border border-amber-400/35 bg-amber-500/15 font-sans text-xs font-semibold text-amber-200 hover:bg-amber-500/25 transition-colors flex items-center justify-center gap-2"
              >
                <span>{isAr ? "فتح في Pi Browser مباشرة" : "Open in Pi Browser"}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}

            <button
              type="button"
              onClick={() => {
                void connectDemo();
              }}
              className="w-full py-2.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 text-xs font-mono font-semibold text-cyan-200 hover:bg-cyan-500/25 transition-colors flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>EXPLORE DEMO MODE ⚡</span>
            </button>
          </div>
          <div className="mt-6 text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
            <Link href="/" className="hover:text-neon-green transition-colors">{t('settings_back_landing')}</Link>
          </div>
        </div>
        <PiConnectFallbackModal
          isOpen={showPiFallback}
          onClose={() => setShowPiFallback(false)}
          targetPath="/dashboard/settings"
          onRetryDirectAuth={() => {
            void connectWallet();
          }}
          onExploreDemo={() => {
            void connectDemo();
          }}
        />
      </>
    );
  }

  return (
    <>
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Back link */}
        <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-xs font-mono text-white/40 hover:text-white/70 transition-colors mb-6">
          <ArrowLeft className="w-3 h-3" />
          {t('settings_dashboard_link')}
        </Link>

        <div className="flex flex-col lg:flex-row gap-6">
          {/* Sidebar */}
          <aside className="lg:w-56 shrink-0">
            <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-x-visible pb-2 lg:pb-0">
              {/* Avatar */}
              <div className="hidden lg:flex flex-col items-center mb-4 pb-4 border-b border-glass w-full">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-electric-blue to-neon-green flex items-center justify-center text-black font-mono font-bold text-lg mb-3">
                  {userInitials}
                </div>
                <p className="font-mono text-xs text-white/60 text-center truncate max-w-full">{user.piUsername || "Pioneer"}</p>
                <p className="font-mono text-[10px] text-white/30 mt-0.5">{tier.toUpperCase()} TIER</p>
              </div>

              {SIDEBAR_TABS.map((tab) => {
                const TabIcon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl font-mono text-xs whitespace-nowrap transition-all ${
                      isActive
                        ? "bg-white/[0.08] text-white border border-glass-hover"
                        : "text-white/40 hover:text-white/70 hover:bg-white/[0.03] border border-transparent"
                    }`}
                  >
                    <TabIcon className={`w-4 h-4 ${isActive ? "text-neon-green" : ""}`} />
                    {t(tab.labelKey) !== tab.labelKey ? t(tab.labelKey) : (tab.fallbackLabel ?? t(tab.labelKey))}
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Content */}
          <main className="flex-1 min-w-0">
            {/* Profile Tab */}
            {activeTab === "profile" && (
              <section className="bento-card p-6 backdrop-blur-md" style={{ border: '1px solid var(--card-border)', background: 'var(--bg-card)' }}>
                <h2 className="text-lg font-bold mb-1 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                  <span className="text-neon-green"><User className="w-5 h-5" /></span> {t('settings_profile_title')}
                </h2>
                <p className="text-xs mb-4 font-mono" style={{ color: 'var(--text-muted)' }}>{t('settings_profile_helper')}</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm font-mono">
                  <div className="space-y-1">
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('settings_pi_network_id')}</span>
                    <p className="text-base" style={{ color: 'var(--text-primary)' }}>{user.piUsername || t('authenticated_pioneer')}</p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('settings_stellar_wallet')}</span>
                    <p className="text-xs truncate max-w-full text-ellipsis" style={{ color: 'var(--text-primary)' }} title={user.walletAddress}>
                      {user.walletAddress}
                    </p>
                  </div>
                  <div className="space-y-1 md:col-span-2">
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('settings_sovereign_did')}</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={user.did || createUserDid(user.id)}
                        className="rounded px-2 py-1 text-xs text-neon-green flex-1 font-mono outline-none"
                        style={{ background: 'var(--bg-card)', border: '1px solid var(--card-border)' }}
                      />
                      <button
                        onClick={() => {
                          if (navigator.clipboard) {
                            navigator.clipboard.writeText(user.did || createUserDid(user.id));
                          }
                        }}
                        className="btn-ghost text-xs px-2 py-1"
                      >
                        {t('settings_copy')}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <span className="text-xs" style={{ color: 'var(--text-muted)' }}>{t('settings_identity_status')}</span>
                    <div className="flex flex-wrap items-center gap-2.5">
                      {user.kycStatus === "VERIFIED" ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-neon-green/10 text-neon-green border border-neon-green/20">
                          <span className="w-1.5 h-1.5 rounded-full bg-neon-green" /> {t('settings_verified_human')}
                        </span>
                      ) : (
                        <>
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">
                            <span className="w-1.5 h-1.5 rounded-full bg-yellow-400" /> {t('settings_pending_kyc')}
                          </span>
                          <button
                            type="button"
                            data-testid="settings-verify-pi-btn"
                            disabled={verifyingPiKyc}
                            onClick={() => void handleVerifyPiKyc()}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 font-sans text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25 disabled:opacity-60"
                          >
                            {verifyingPiKyc ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <ShieldCheck className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {verifyingPiKyc
                                ? language === "ar"
                                  ? "جارٍ التحقق عبر Pi..."
                                  : "Verifying with Pi..."
                                : language === "ar"
                                  ? "تحقق الآن عبر Pi Network"
                                  : "Verify with Pi Network"}
                            </span>
                          </button>
                          <Link
                            href="/claim"
                            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-sans text-xs text-white/75 hover:bg-white/10 hover:text-white transition-colors"
                          >
                            <span>{language === "ar" ? "مسار التوثيق الكامل" : "Full Verification"}</span>
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        </>
                      )}
                    </div>
                    {kycFeedback && (
                      <p
                        role="status"
                        data-testid="settings-kyc-feedback"
                        className={`font-sans text-xs ${
                          kycFeedback.kind === "success"
                            ? "text-emerald-300"
                            : kycFeedback.kind === "pending"
                              ? "text-amber-300"
                              : "text-rose-300"
                        }`}
                      >
                        {kycFeedback.text}
                      </p>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* XP & Tiers + Progress (always visible under Profile) */}
            {activeTab === "profile" && (
              <section className="bento-card p-6 backdrop-blur-md mt-6" style={{ border: '1px solid var(--card-border)', background: 'var(--bg-card)' }}>
                <div className="flex items-center justify-between mb-1">
                  <h2 className="text-lg font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                    <span className="text-electric-blue"><Zap className="w-5 h-5" /></span> {t('settings_progression_title')}
                  </h2>
                  <span className="text-electric-blue font-mono text-sm">{xp} {t('total_xp')}</span>
                </div>
                <p className="text-xs mb-4 font-mono" style={{ color: 'var(--text-muted)' }}>{t('settings_progression_helper')}</p>
                <div className="flex flex-col sm:flex-row items-center gap-6">
                  <div className="relative w-28 h-28 flex items-center justify-center flex-shrink-0">
                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                      <circle cx="50" cy="50" r="40" stroke="rgba(255,255,255,0.03)" strokeWidth="8" fill="none" />
                      <circle
                        cx="50" cy="50" r="40"
                        stroke="url(#progress-grad-settings)"
                        strokeWidth="8" fill="none"
                        strokeDasharray={`${2 * Math.PI * 40}`}
                        strokeDashoffset={`${2 * Math.PI * 40 * (1 - progressPercent / 100)}`}
                        strokeLinecap="round"
                        className="transition-all duration-700 ease-out"
                      />
                      <defs>
                        <linearGradient id="progress-grad-settings" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#00ff41" />
                          <stop offset="100%" stopColor="#00d4ff" />
                        </linearGradient>
                      </defs>
                    </svg>
                    <div className="absolute flex flex-col items-center justify-center">
                      <span className="text-xl font-bold font-mono text-white">{progressPercent.toFixed(0)}%</span>
                      <span className="text-[8px] font-mono text-faint uppercase tracking-widest">{t('settings_progress_label')}</span>
                    </div>
                  </div>
                  <div className="flex-1 space-y-3 w-full">
                    <div className="flex justify-between items-end">
                      <div>
                        <span className="text-[9px] font-mono text-faint uppercase tracking-wider block">{t('current_tier')}</span>
                        <p className="text-xl font-black tracking-wider text-white">{tier.toUpperCase()}</p>
                      </div>
                      <div className="text-end text-[10px] font-mono text-faint">
                        {xp >= 1000 ? t('settings_max_level') : `${(range.max - xp).toLocaleString()} ${t('settings_xp_needed')}`}
                      </div>
                    </div>
                    <div className="flex justify-between text-[10px] font-mono text-zinc-600 border-t border-glass pt-2">
                      <span>{range.min.toLocaleString()} XP</span>
                      <span>{range.max.toLocaleString()} XP</span>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Linked Accounts Tab */}
            {activeTab === "accounts" && (
              <section className="bento-card p-6 backdrop-blur-md" style={{ border: '1px solid var(--card-border)', background: 'var(--bg-card)' }}>
                <h2 className="text-lg font-bold mb-1 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                  <span className="text-axiom-purple">🔗</span> {t('settings_social_title')}
                </h2>
                <p className="text-xs mb-6 font-mono" style={{ color: 'var(--text-muted)' }}>
                  {t('settings_social_helper')}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {PLATFORMS.map(({ id, icon, label, xp: platformXp }) => {
                    const connected = isPlatformConnected(id);
                    const hoverStyle =
                      id === "connect_wallet"
                        ? "hover:border-sky-500/30 hover:bg-sky-500/[0.01]"
                        : id === "security_circle"
                          ? "hover:border-indigo-500/30 hover:bg-indigo-500/[0.01]"
                          : "hover:border-red-500/30 hover:bg-red-500/[0.01]";
                    return (
                      <div
                        key={id}
                        className={`flex flex-col justify-between p-4 rounded-2xl border border-glass bg-[#14161d] transition-all duration-300 ${hoverStyle} min-h-[140px]`}
                      >
                        <div className="flex items-start justify-between">
                          <div className="w-9 h-9 rounded-xl bg-glass flex items-center justify-center text-subtle">
                            {icon}
                          </div>
                          {connected ? (
                            <span className="px-2 py-0.5 rounded text-[8px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 uppercase tracking-wider">
                              {t('connected')}
                            </span>
                          ) : (
                            <span className="text-[9px] font-mono text-faint">+{platformXp} XP</span>
                          )}
                        </div>
                        <div className="mt-4">
                          <h4 className="text-xs font-bold text-white font-mono">{label}</h4>
                          <p className="text-[10px] text-faint mt-0.5 font-mono">{t('settings_xp_reward')} +{platformXp} XP</p>
                        </div>
                        <div className="mt-4 pt-3 border-t border-glass flex items-center justify-between">
                          {connected ? (
                            <>
                              <button onClick={() => openDisconnectModal(id)} className="btn-ghost text-[10px] font-mono text-red-400 hover:text-red-300 px-2 py-1">
                                {t('settings_disconnect_btn')}
                              </button>
                              <button onClick={() => openVcModal(id)} className="btn-ghost text-[10px] font-mono py-1">
                                {t('inspect_vc')}
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={() =>
                                id === "complete_kyc"
                                  ? void handleVerifyPiKyc()
                                  : openConnectModal(id)
                              }
                              disabled={id === "complete_kyc" && verifyingPiKyc}
                              className="btn-primary text-[10px] font-mono w-full text-center py-1 disabled:opacity-60"
                            >
                              {t('settings_connect_btn')}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* XP Ledger Tab */}
            {activeTab === "ledger" && (
              <section className="bento-card p-6 backdrop-blur-md" style={{ border: '1px solid var(--card-border)', background: 'var(--bg-card)' }}>
                <h2 className="text-lg font-bold mb-1 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                  <span className="text-yellow-500">📜</span> {t('settings_ledger_title')}
                </h2>
                <p className="text-xs mb-4 font-mono" style={{ color: 'var(--text-muted)' }}>{t('settings_ledger_helper')}</p>
                {detailsLoading ? (
                  <div className="space-y-2 py-4">
                    <div className="h-6 rounded animate-pulse" style={{ background: 'var(--bg-card)' }} />
                    <div className="h-6 rounded animate-pulse w-5/6" style={{ background: 'var(--bg-card)' }} />
                  </div>
                ) : !statusDetails || statusDetails.recentLedger.length === 0 ? (
                  <div className="py-8 text-center">
                    <p className="text-sm font-mono mb-2" style={{ color: 'var(--text-muted)' }}>{t('settings_no_tx')}</p>
                    <p className="text-xs font-mono" style={{ color: 'var(--text-faint)' }}>{t('settings_ledger_empty_helper')}</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-start font-mono text-xs">
                      <thead>
                        <tr className="border-b pb-2" style={{ borderColor: 'var(--card-border)', color: 'var(--text-muted)' }}>
                          <th className="py-2">{t('settings_tx_objective')}</th>
                          <th className="py-2 text-end">{t('settings_balance_shift')}</th>
                          <th className="py-2 text-end">{t('settings_timestamp')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {statusDetails.recentLedger.map((entry) => (
                          <tr key={entry.id} className="border-b transition-colors" style={{ borderColor: 'var(--card-border)' }}>
                            <td className="py-3 uppercase font-bold tracking-wider" style={{ color: 'var(--text-primary)' }}>{entry.reason.replaceAll("_", " ")}</td>
                            <td className={`py-3 text-end ${entry.amount >= 0 ? "text-neon-green" : "text-red-500"}`}>
                              {entry.amount >= 0 ? `+${entry.amount}` : entry.amount} XP
                            </td>
                            <td className="py-3 text-end" style={{ color: 'var(--text-secondary)' }}>
                              {new Date(entry.createdAt).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {/* Free AI (BYOK) Tab */}
            {activeTab === "ai" && (
              <section className="space-y-4">
                <ConnectUserAIModal inline />
              </section>
            )}

            {/* Settings Tab: Export + Danger Zone */}
            {activeTab === "settings" && (
              <div className="space-y-6">
                {/* Export Data */}
                <section className="bento-card p-6 backdrop-blur-md" style={{ border: '1px solid var(--card-border)', background: 'var(--bg-card)' }}>
                  <h2 className="text-lg font-bold mb-1 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                    <span className="text-electric-blue"><Download className="w-5 h-5" /></span> {t('settings_export_data')}
                  </h2>
                  <p className="text-xs mb-4 font-mono" style={{ color: 'var(--text-muted)' }}>{t('settings_export_desc')}</p>
                  <button
                    onClick={handleExportData}
                    className="btn-primary text-xs font-mono px-6 py-2.5 flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    {t('settings_export_btn')}
                  </button>
                </section>

                {/* Danger Zone */}
                <section className="bento-card p-6 backdrop-blur-md border-red-500/20" style={{ background: 'var(--bg-card)' }}>
                  <h2 className="text-lg font-bold mb-1 flex items-center gap-2 text-red-400">
                    <AlertTriangle className="w-5 h-5" /> {t('settings_danger_zone')}
                  </h2>
                  <p className="text-xs mb-4 font-mono" style={{ color: 'var(--text-muted)' }}>{t('settings_danger_desc')}</p>
                  <div className="space-y-3">
                    {PLATFORMS.filter(({ id }) => isPlatformConnected(id)).map(({ id, label }) => (
                      <div key={id} className="flex items-center justify-between py-3 px-4 rounded-xl border border-glass bg-white/[0.02]">
                        <span className="font-mono text-xs text-white/60">{label}</span>
                        <button
                          onClick={() => openDisconnectModal(id)}
                          className="text-[10px] font-mono text-red-400 hover:text-red-300 px-3 py-1.5 rounded-lg border border-red-500/20 hover:bg-red-500/10 transition-colors"
                        >
                          {t('settings_disconnect_btn')}
                        </button>
                      </div>
                    ))}
                    {PLATFORMS.every(({ id }) => !isPlatformConnected(id)) && (
                      <p className="text-xs font-mono text-white/30 py-4 text-center">{t('settings_ledger_empty_helper')}</p>
                    )}
                  </div>
                </section>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Modal 1: Connect Modal Dialog */}
      <dialog
        ref={connectDialogRef}
        onClick={handleDialogBackdropClick}
        aria-labelledby="connect-dialog-title"
        className="bento-card max-w-md w-full bg-black/90 border border-white/15 backdrop-blur-xl text-surface rounded-2xl p-0"
      >
        <div className="p-6">
          <h3 id="connect-dialog-title" className="text-lg font-bold mb-2 flex items-center gap-2">
            {t('settings_link_profile').replace('{platform}', (activePlatform || "Account").toUpperCase())}
          </h3>
          <p className="text-xs text-subtle font-mono mb-4">
            {t('settings_link_desc')}
          </p>
          <form onSubmit={handleConnectSubmit} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="handle-input" className="text-xs text-subtle font-mono">
                {activePlatform === "complete_kyc" ? t('settings_link_email_label') : t('settings_link_handle_label')}
              </label>
              <input
                id="handle-input"
                name="handleInput"
                type={activePlatform === "complete_kyc" ? "email" : "text"}
                required
                placeholder={activePlatform === "complete_kyc" ? t('settings_link_email_placeholder') : t('settings_link_placeholder')}
                value={handleInput}
                onChange={(e) => setHandleInput(e.target.value)}
                className="w-full bg-glass border border-glass-hover rounded px-3 py-2 text-sm text-surface focus:border-neon-green outline-none font-mono"
              />
            </div>
            <div className="flex gap-2 justify-end pt-2">
              <button type="button" onClick={() => connectDialogRef.current?.close()} className="btn-ghost text-xs px-4 py-2">
                {t('cancel')}
              </button>
              <button type="submit" disabled={submittingClaim || !handleInput.trim()} className="btn-primary text-xs px-4 py-2">
                {submittingClaim ? t('settings_signing') : t('settings_confirm_claim')}
              </button>
            </div>
          </form>
        </div>
      </dialog>

      {/* Modal 2: VC Inspector Modal Dialog */}
      <dialog
        ref={vcDialogRef}
        onClick={handleDialogBackdropClick}
        aria-labelledby="vc-dialog-title"
        className="bento-card max-w-xl w-full bg-black/95 border border-white/15 backdrop-blur-2xl text-surface rounded-2xl p-0"
      >
        <div className="p-6">
          <h3 id="vc-dialog-title" className="text-lg font-bold mb-1 flex items-center gap-2">
            {t('settings_vc_title')}
          </h3>
          <p className="text-xs text-subtle font-mono mb-4">
            {t('settings_vc_desc')}
          </p>
          <pre className="font-mono text-[10px] leading-relaxed bg-glass p-4 rounded-xl border border-glass-hover overflow-auto max-h-80 text-neon-green whitespace-pre-wrap select-all">
            {JSON.stringify(activeVc, null, 2)}
          </pre>
          <div className="flex gap-2 justify-end pt-4 border-t border-glass-hover mt-4">
            <button onClick={copyVcPayload} className="btn-primary text-xs px-4 py-2 flex items-center gap-1.5">
              {copied ? <span className="flex items-center gap-1.5">{t('copied')} <CheckCircle className="w-4 h-4 text-emerald-400" /></span> : t('copy_payload')}
            </button>
            <button onClick={() => vcDialogRef.current?.close()} className="btn-ghost text-xs px-4 py-2">
              {t('close')}
            </button>
          </div>
        </div>
      </dialog>

      {/* Modal 3: Disconnect Confirmation Dialog */}
      <dialog
        ref={disconnectDialogRef}
        onClick={handleDialogBackdropClick}
        aria-labelledby="disconnect-dialog-title"
        className="bento-card max-w-sm w-full bg-black/90 border border-white/15 backdrop-blur-xl text-surface rounded-2xl p-0"
      >
        <div className="p-6">
          <h3 id="disconnect-dialog-title" className="text-lg font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
            {t('settings_confirm_title')}
          </h3>
          <p className="text-sm font-mono mb-6" style={{ color: 'var(--text-secondary)' }}>
            {t('settings_confirm_disconnect').replace('{platform}', (disconnectPlatform || "").toUpperCase())}
          </p>
          <div className="flex gap-2 justify-end">
            <button
              onClick={() => { disconnectDialogRef.current?.close(); setDisconnectPlatform(null); }}
              disabled={disconnecting}
              className="btn-ghost text-xs px-4 py-2"
            >
              {t('settings_confirm_cancel')}
            </button>
            <button
              onClick={handleDisconnect}
              disabled={disconnecting}
              className="text-xs px-4 py-2 rounded-lg font-mono font-bold bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-colors disabled:opacity-50"
            >
              {disconnecting ? t('settings_disconnecting') : t('settings_confirm_action')}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
