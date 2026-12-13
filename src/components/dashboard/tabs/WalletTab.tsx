"use client";

import { useQuery } from "@tanstack/react-query";
import { DonateWithPiCard } from "@/components/dashboard/DonateWithPiCard";
import { PiPaymentTestCard } from "@/components/dashboard/PiPaymentTestCard";
import { SpendRequestsPanel } from "@/components/dashboard/SpendRequestsPanel";
import { useWallet } from "@/app/context/wallet-context";

interface WalletTransaction {
  id: string;
  paymentId: string;
  txid: string | null;
  amount: number;
  memo: string | null;
  status: string;
  network: string;
  createdAt: string;
}

/**
 * Wallet tab — composes SpendRequestsPanel, PiPaymentTestCard, DonateWithPiCard,
 * and live Pi transaction history from /api/wallet/transactions.
 */
export function WalletTab() {
  const { user } = useWallet();

  const { data, isLoading } = useQuery<{ transactions: WalletTransaction[] }>({
    queryKey: ["wallet-transactions", user?.id],
    queryFn: async () => {
      const res = await fetch("/api/wallet/transactions", { cache: "no-store" });
      if (!res.ok) return { transactions: [] };
      const json: unknown = await res.json();
      if (json && typeof json === "object" && "data" in json) {
        const inner = (json as { data?: { transactions?: WalletTransaction[] } }).data;
        return { transactions: inner?.transactions ?? [] };
      }
      return { transactions: [] };
    },
    enabled: Boolean(user?.id),
    staleTime: 15_000,
  });

  const transactions = data?.transactions ?? [];

  return (
    <div className="space-y-5">
      <div className="bento-card p-5">
        <h3 className="text-xs uppercase tracking-wider font-semibold text-faint mb-3">
          Wallet
        </h3>
        <div className="flex items-center gap-3">
          <span className="text-[9px] font-mono text-faint uppercase tracking-wider">
            Connected:
          </span>
          <span className="text-[9px] font-mono text-emerald-400">
            {user?.walletAddress
              ? `${user.walletAddress.slice(0, 6)}...${user.walletAddress.slice(-4)}`
              : "Not connected"}
          </span>
        </div>
      </div>

      <SpendRequestsPanel />

      <PiPaymentTestCard />

      <DonateWithPiCard />

      <div className="bento-card p-5">
        <h3 className="text-xs uppercase tracking-wider font-semibold text-faint mb-3">
          Transaction History
        </h3>
        {isLoading ? (
          <p className="text-xs font-mono text-faint">Loading live transactions...</p>
        ) : transactions.length === 0 ? (
          <p className="text-xs font-mono text-faint">
            No Pi transactions recorded yet.
          </p>
        ) : (
          <div className="space-y-2">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between rounded-lg border border-white/10 bg-black/25 px-3 py-2 text-xs font-mono"
              >
                <div className="min-w-0">
                  <p className="truncate text-zinc-200">{tx.memo || tx.paymentId}</p>
                  <p className="text-[10px] text-zinc-500">
                    {new Date(tx.createdAt).toLocaleString()} · {tx.status}
                  </p>
                </div>
                <span className="shrink-0 font-semibold text-amber-300">
                  {tx.amount} PI
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
