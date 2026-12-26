"use client";

import { useState } from "react";
import { useWallet } from "@/app/context/wallet-context";
import { useLanguage } from "@/app/context/language-context";
import { pickLocale } from "@/i18n";
import LanguageToggle from "@/components/LanguageToggle";
import { ThemeToggle } from "@/components/ThemeToggle";
import { PiConnectFallbackModal } from "@/components/PiConnectFallbackModal";
import { checkPiBrowser } from "@/lib/pi-sdk";
import { getPiOAuthClientId } from "@/lib/pi-signin";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

interface HeaderActionsProps {
  showBack?: boolean;
  showWallet?: boolean;
  minimal?: boolean;
  onConnect?: () => void;
  isConnecting?: boolean;
}

/**
 * Renders header navigation controls with optional back, appearance, and wallet actions.
 *
 * @param showBack - Whether to display a link back to the home page.
 * @param showWallet - Whether to display wallet-related actions.
 * @param minimal - Whether to hide the language and theme toggles.
 * @param onConnect - Optional callback invoked when the connect action is selected.
 * @param isConnecting - Optional override for the wallet connection state.
 * @returns The header actions navigation.
 */
export function HeaderActions({ showBack, showWallet, minimal, onConnect, isConnecting: externalConnecting }: HeaderActionsProps) {
  const { user, connectWallet, isConnecting: walletConnecting, isPiBrowser, logout } = useWallet();
  const { t, language } = useLanguage();
  const docsLabel = pickLocale(language, {
    en: "Docs",
    ar: "التوثيق",
    zh: "文档",
    hi: "दस्तावेज़",
  });
  const [showPiFallback, setShowPiFallback] = useState(false);
  const connecting = externalConnecting ?? walletConnecting;

  const handleConnectClick = () => {
    if (onConnect) {
      onConnect();
      return;
    }
    const detectedPiEnv =
      isPiBrowser || (typeof window !== "undefined" && checkPiBrowser());
    if (typeof window !== "undefined" && !detectedPiEnv && !getPiOAuthClientId()) {
      setShowPiFallback(true);
      return;
    }
    void connectWallet();
  };

  return (
    <nav aria-label="Header actions" className="flex items-center gap-1.5 sm:gap-2 shrink-0">
      {showBack && (
        <Link href="/" className="btn-ghost text-xs font-mono px-3 py-1.5 flex items-center gap-1.5">
          <ArrowLeft className="w-3.5 h-3.5" />
          {t("header_back")}
        </Link>
      )}
      {!minimal && (
        <>
          <LanguageToggle />
          <ThemeToggle />
        </>
      )}
      {showWallet && (
        <>
          {user ? (
            <div className="flex items-center gap-2">
              <Link href="/dashboard" className="btn-primary text-xs px-3 sm:px-4 py-2 text-white">
                {t("nav_dashboard")}
              </Link>
              <Link
                href="/docs"
                className="btn-ghost text-xs px-3 py-1.5 min-h-[40px] hidden sm:flex items-center gap-1.5 text-zinc-100 border-white/15 hover:text-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.584 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.417 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
                {docsLabel}
              </Link>
              <button onClick={() => logout()} aria-label={t("logout")} className="btn-ghost text-xs px-3 py-1.5 hidden sm:flex items-center gap-1.5 text-zinc-100 border-white/15">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                {t("logout")}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/docs"
                className="btn-ghost text-xs px-3 py-1.5 min-h-[40px] hidden sm:flex items-center gap-1.5 text-zinc-100 border-white/15 hover:text-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.584 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.417 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
                {docsLabel}
              </Link>
              <Link href="/dashboard" prefetch={false} className="btn-ghost text-xs px-3 sm:px-4 py-2 text-zinc-100 border-white/15">
                {t("nav_dashboard")}
              </Link>
              <button onClick={handleConnectClick} disabled={connecting} className="btn-primary text-xs px-3 sm:px-4 py-2 text-white">
                {connecting ? t("connecting") : t("connect")}
              </button>
            </div>
          )}
        </>
      )}
      <PiConnectFallbackModal
        isOpen={showPiFallback}
        onClose={() => setShowPiFallback(false)}
        onRetryDirectAuth={() => {
          void connectWallet();
        }}
      />
    </nav>
  );
}