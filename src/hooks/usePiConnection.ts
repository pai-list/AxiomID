"use client";

import { useCallback, useEffect, useState } from "react";
import { useWallet, type User } from "@/app/context/wallet-context";
import {
  createPiPayment,
  ensurePiInitialized,
  isPiSdkLoaded,
} from "@/lib/pi-sdk";

export interface PiConnectionState {
  ready: boolean;
  connected: boolean;
  connecting: boolean;
  isPiBrowser: boolean;
  user: User | null;
  error: string | null;
  connect: () => Promise<boolean>;
  disconnect: () => Promise<void>;
}

/**
 * Idiomatic React hook following the Pi SDK `usePiConnection()` pattern:
 * initializes Pi SDK v2 safely (deferring to sandbox parent when embedded) and
 * exposes reactive connection & Pioneer user state on top of `WalletContext`.
 */
export function usePiConnection(): PiConnectionState {
  const {
    user,
    isConnecting,
    isPiBrowser,
    error,
    connectWallet,
    disconnectWallet,
  } = useWallet();
  const [ready, setReady] = useState<boolean>(() => isPiSdkLoaded());

  useEffect(() => {
    let active = true;
    if (ready) return;
    void ensurePiInitialized()
      .then(() => {
        if (active) setReady(true);
      })
      .catch(() => {
        // Non-Pi Browser environments stay ready=false gracefully
      });
    return () => {
      active = false;
    };
  }, [ready]);

  return {
    ready,
    connected: Boolean(user),
    connecting: isConnecting,
    isPiBrowser,
    user,
    error,
    connect: connectWallet,
    disconnect: disconnectWallet,
  };
}

export interface PiPurchaseParams {
  amount: number;
  memo: string;
  metadata?: Record<string, unknown>;
}

/**
 * Idiomatic React hook following the Pi SDK `usePiPurchase()` pattern:
 * ensures the user is connected, executes `createPiPayment` with Pimatic-backed
 * server approval/completion, and exposes `purchasing` & `lastTxid` state.
 */
export function usePiPurchase(params: PiPurchaseParams) {
  const { connected, connect } = usePiConnection();
  const [purchasing, setPurchasing] = useState(false);
  const [lastTxid, setLastTxid] = useState<string | null>(null);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);

  const purchase = useCallback(async (): Promise<string | null> => {
    if (purchasing) return null;
    setPurchasing(true);
    setPurchaseError(null);

    try {
      if (!connected) {
        const ok = await connect();
        if (!ok) {
          throw new Error("Pi authentication is required before making a payment");
        }
      }

      const txid = await createPiPayment(
        params.amount,
        params.memo,
        params.metadata,
      );
      setLastTxid(txid);
      return txid;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Pi payment failed";
      setPurchaseError(msg);
      return null;
    } finally {
      setPurchasing(false);
    }
  }, [connect, connected, params.amount, params.memo, params.metadata, purchasing]);

  return {
    purchase,
    purchasing,
    lastTxid,
    error: purchaseError,
  };
}
