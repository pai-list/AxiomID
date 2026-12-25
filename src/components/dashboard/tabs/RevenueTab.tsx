"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Wallet,
  CheckCircle2,
  Clock,
  ShieldCheck,
  ExternalLink,
  Copy,
  Check,
  RefreshCw,
  ArrowUpRight,
} from "lucide-react";
import { toast } from "sonner";
import { useLanguage, type Language } from "@/app/context/language-context";
import { useWallet, type User } from "@/app/context/wallet-context";

interface RevenueTransaction {
  id: string;
  paymentId: string;
  txid: string | null;
  amount: number;
  memo: string | null;
  status: "PENDING" | "ESCROWED" | "RELEASED" | "REFUNDED";
  network: string;
  createdAt: string;
}

interface RevenueResponse {
  walletAddress: string;
  totalReleasedPi: number;
  totalEscrowedPi: number;
  totalPendingPi: number;
  totalTransactions: number;
  transactions: RevenueTransaction[];
}

const COPY: Record<
  Language,
  {
    title: string;
    subtitle: string;
    released: string;
    escrowed: string;
    pending: string;
    txCount: string;
    walletLabel: string;
    copyWallet: string;
    copied: string;
    copyUnavailable: string;
    refresh: string;
    historyTitle: string;
    emptyTitle: string;
    emptyDesc: string;
    emptyCta: string;
    errorTitle: string;
    retry: string;
    loading: string;
    explorer: string;
    defaultMemo: string;
    statuses: Record<RevenueTransaction["status"], string>;
  }
> = {
  en: {
    title: "Pi Payment Ledger",
    subtitle: "Live on-chain and escrow payment records directly from your AxiomID account.",
    released: "Released",
    escrowed: "Escrowed",
    pending: "Pending",
    txCount: "Transactions",
    walletLabel: "Connected Wallet",
    copyWallet: "Copy address",
    copied: "Copied",
    copyUnavailable: "Clipboard unavailable",
    refresh: "Refresh",
    historyTitle: "Payment History",
    emptyTitle: "No transactions recorded yet",
    emptyDesc: "Completed Pi payments for agent activation or skill purchases will appear here automatically.",
    emptyCta: "Claim or activate agent",
    errorTitle: "Could not load payment records",
    retry: "Try again",
    loading: "Loading payment records...",
    explorer: "Explorer",
    defaultMemo: "Pi Network payment",
    statuses: {
      RELEASED: "Released",
      ESCROWED: "Escrowed",
      PENDING: "Pending",
      REFUNDED: "Refunded",
    },
  },
  ar: {
    title: "سجل مدفوعات Pi",
    subtitle: "بيانات حية للمدفوعات والضمان مباشرةً من حساب AxiomID الخاص بك.",
    released: "مكتملة",
    escrowed: "قيد الضمان",
    pending: "معلّقة",
    txCount: "المعاملات",
    walletLabel: "المحفظة المرتبطة",
    copyWallet: "نسخ العنوان",
    copied: "تم النسخ",
    copyUnavailable: "الحافظة غير متاحة",
    refresh: "تحديث",
    historyTitle: "سجل المعاملات",
    emptyTitle: "لا توجد معاملات مسجّلة بعد",
    emptyDesc: "ستظهر هنا تلقائياً مدفوعات Pi المكتملة لتفعيل الوكلاء أو شراء المهارات.",
    emptyCta: "إصدار أو تفعيل الوكيل",
    errorTitle: "تعذّر تحميل سجل المدفوعات",
    retry: "إعادة المحاولة",
    loading: "جارٍ تحميل سجل المدفوعات...",
    explorer: "المستكشف",
    defaultMemo: "دفعة شبكة Pi",
    statuses: {
      RELEASED: "مكتملة",
      ESCROWED: "قيد الضمان",
      PENDING: "معلّقة",
      REFUNDED: "مُستردّة",
    },
  },
  zh: {
    title: "Pi 支付账本",
    subtitle: "直接来自您 AxiomID 账户的实时链上与托管支付记录。",
    released: "已结算",
    escrowed: "托管中",
    pending: "待处理",
    txCount: "交易笔数",
    walletLabel: "已连接钱包",
    copyWallet: "复制地址",
    copied: "已复制",
    copyUnavailable: "剪贴板不可用",
    refresh: "刷新",
    historyTitle: "支付记录",
    emptyTitle: "暂无交易记录",
    emptyDesc: "用于激活代理或购买技能的 Pi 支付将自动显示在此处。",
    emptyCta: "认领或激活代理",
    errorTitle: "无法加载支付记录",
    retry: "重试",
    loading: "正在加载支付记录...",
    explorer: "浏览器",
    defaultMemo: "Pi Network 支付",
    statuses: {
      RELEASED: "已结算",
      ESCROWED: "托管中",
      PENDING: "待处理",
      REFUNDED: "已退款",
    },
  },
  hi: {
    title: "Pi भुगतान लेज़र",
    subtitle: "सीधे आपके AxiomID खाते से लाइव ऑन-चेन और एस्क्रो भुगतान रिकॉर्ड।",
    released: "जारी",
    escrowed: "एस्क्रो",
    pending: "लंबित",
    txCount: "लेन-देन",
    walletLabel: "कनेक्टेड वॉलेट",
    copyWallet: "पता कॉपी करें",
    copied: "कॉपी हो गया",
    copyUnavailable: "क्लिपबोर्ड उपलब्ध नहीं",
    refresh: "रिफ्रेश",
    historyTitle: "भुगतान इतिहास",
    emptyTitle: "अभी कोई लेन-देन दर्ज नहीं है",
    emptyDesc: "एजेंट सक्रियण या कौशल खरीद के लिए पूरे किए गए Pi भुगतान यहाँ स्वतः दिखाई देंगे।",
    emptyCta: "एजेंट क्लेम या सक्रिय करें",
    errorTitle: "भुगतान रिकॉर्ड लोड नहीं हो सके",
    retry: "पुनः प्रयास करें",
    loading: "भुगतान रिकॉर्ड लोड हो रहे हैं...",
    explorer: "एक्सप्लोरर",
    defaultMemo: "Pi Network भुगतान",
    statuses: {
      RELEASED: "जारी",
      ESCROWED: "एस्क्रो",
      PENDING: "लंबित",
      REFUNDED: "वापस किया गया",
    },
  },
};

const STATUS_BADGE: Record<RevenueTransaction["status"], string> = {
  RELEASED: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  ESCROWED: "border-cyan-500/30 bg-cyan-500/10 text-cyan-300",
  PENDING: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  REFUNDED: "border-rose-500/30 bg-rose-500/10 text-rose-300",
};

export default function RevenueTab({ user }: { user: User }) {
  const { language } = useLanguage();
  const { piAccessToken } = useWallet();
  const lang: Language = language in COPY ? language : "en";
  const copy = COPY[lang];
  const dir = lang === "ar" ? "rtl" : "ltr";
  const [copied, setCopied] = useState(false);

  const { data, isLoading, isError, refetch, isFetching } = useQuery<RevenueResponse>({
    queryKey: ["wallet-revenue", user.id],
    queryFn: async () => {
      const headers: Record<string, string> = {};
      if (piAccessToken) {
        headers["Authorization"] = `Bearer ${piAccessToken}`;
      }
      const res = await fetch("/api/wallet/revenue", { headers, cache: "no-store" });
      if (!res.ok) {
        throw new Error(`Revenue request failed (${res.status})`);
      }
      const payload = await res.json();
      return (payload.data ?? payload) as RevenueResponse;
    },
    staleTime: 15_000,
  });

  const handleCopyWallet = async () => {
    const addr = data?.walletAddress || user.walletAddress;
    if (!addr || typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
      toast.error(copy.copyUnavailable);
      return;
    }
    try {
      await navigator.clipboard.writeText(addr);
      setCopied(true);
      toast.success(copy.copied);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(copy.copyUnavailable);
    }
  };

  const formatPi = (value: number) => `${value.toFixed(2)} PI`;

  const totalReleased = data?.totalReleasedPi ?? 0;
  const totalEscrowed = data?.totalEscrowedPi ?? 0;
  const totalPending = data?.totalPendingPi ?? 0;
  const transactions = data?.transactions ?? [];
  const walletAddress = data?.walletAddress || user.walletAddress;

  return (
    <section dir={dir} className="space-y-6 text-start">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-surface">{copy.title}</h2>
          <p className="text-xs text-subtle mt-1">{copy.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="btn-ghost text-xs font-mono px-3 py-2 min-h-[40px] inline-flex items-center gap-2 self-start sm:self-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
          {copy.refresh}
        </button>
      </div>

      {/* Summary metrics (100% real Prisma data — 0.00 PI when empty) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bento-card p-4">
          <div className="flex items-center gap-2 text-emerald-400 text-xs font-mono">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{copy.released}</span>
          </div>
          <p className="text-xl sm:text-2xl font-bold font-mono text-surface mt-2">
            {formatPi(totalReleased)}
          </p>
        </div>

        <div className="bento-card p-4">
          <div className="flex items-center gap-2 text-cyan-300 text-xs font-mono">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{copy.escrowed}</span>
          </div>
          <p className="text-xl sm:text-2xl font-bold font-mono text-surface mt-2">
            {formatPi(totalEscrowed)}
          </p>
        </div>

        <div className="bento-card p-4">
          <div className="flex items-center gap-2 text-amber-300 text-xs font-mono">
            <Clock className="w-4 h-4 shrink-0" />
            <span>{copy.pending}</span>
          </div>
          <p className="text-xl sm:text-2xl font-bold font-mono text-surface mt-2">
            {formatPi(totalPending)}
          </p>
        </div>

        <div className="bento-card p-4">
          <div className="flex items-center gap-2 text-subtle text-xs font-mono">
            <Wallet className="w-4 h-4 shrink-0" />
            <span>{copy.txCount}</span>
          </div>
          <p className="text-xl sm:text-2xl font-bold font-mono text-surface mt-2">
            {data?.totalTransactions ?? 0}
          </p>
        </div>
      </div>

      {/* Connected Wallet card */}
      <div className="bento-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-mono uppercase tracking-wider text-faint">
            {copy.walletLabel}
          </p>
          <p className="text-xs sm:text-sm font-mono text-surface break-all mt-1">
            {walletAddress || "—"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleCopyWallet()}
          className="btn-ghost text-xs font-mono px-3 py-2 min-h-[40px] inline-flex items-center gap-2 shrink-0 self-start sm:self-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? copy.copied : copy.copyWallet}
        </button>
      </div>

      {/* Transaction History */}
      <div className="bento-card p-4 sm:p-5 space-y-4">
        <h3 className="text-sm font-bold font-mono text-surface">{copy.historyTitle}</h3>

        {isLoading ? (
          <p className="text-xs font-mono text-subtle py-8 text-center">{copy.loading}</p>
        ) : isError ? (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-center space-y-3">
            <p className="text-sm text-rose-200">{copy.errorTitle}</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="btn-ghost text-xs font-mono px-4 py-2 min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
            >
              {copy.retry}
            </button>
          </div>
        ) : transactions.length === 0 ? (
          <div className="rounded-xl border border-glass bg-white/[0.01] p-8 text-center space-y-3">
            <Wallet className="w-8 h-8 text-faint mx-auto" />
            <p className="text-sm font-semibold text-surface">{copy.emptyTitle}</p>
            <p className="text-xs text-subtle max-w-md mx-auto">{copy.emptyDesc}</p>
            <Link
              href="/claim"
              className="btn-primary text-xs font-mono px-4 py-2.5 min-h-[42px] inline-flex items-center gap-1.5 mt-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue"
            >
              {copy.emptyCta}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-surface truncate">
                    {tx.memo || copy.defaultMemo}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] font-mono text-faint">
                    <span>{new Date(tx.createdAt).toISOString().slice(0, 10)}</span>
                    <span>•</span>
                    <span className="truncate max-w-[180px]">{tx.paymentId}</span>
                    {tx.txid && (
                      <>
                        <span>•</span>
                        <a
                          href={`https://blockexplorer.minepi.com/tx/${encodeURIComponent(tx.txid)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-electric-blue hover:underline"
                        >
                          {copy.explorer}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded border ${STATUS_BADGE[tx.status]}`}
                  >
                    {copy.statuses[tx.status]}
                  </span>
                  <span className="text-sm font-bold font-mono text-surface">
                    {formatPi(tx.amount)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
