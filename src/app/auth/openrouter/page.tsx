"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, AlertTriangle, Loader2, ArrowLeft } from "lucide-react";
import { exchangeOpenRouterCode, startOpenRouterOAuth } from "@/lib/ai/openrouter-oauth";

function OpenRouterCallbackInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState<"exchanging" | "success" | "error">("exchanging");
  const [errorMsg, setErrorMsg] = useState<string>("");

  useEffect(() => {
    const code = searchParams.get("code");
    const errParam = searchParams.get("error");

    if (errParam) {
      setStatus("error");
      setErrorMsg(`OpenRouter returned an error: ${errParam}`);
      return;
    }
    if (!code) {
      setStatus("error");
      setErrorMsg("Missing authorization code from OpenRouter callback.");
      return;
    }

    let cancelled = false;
    void exchangeOpenRouterCode(code)
      .then(() => {
        if (cancelled) return;
        setStatus("success");
        setTimeout(() => {
          router.replace("/?open_app=assistant");
        }, 600);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setStatus("error");
        setErrorMsg(err instanceof Error ? err.message : "Failed to complete OpenRouter sign-in.");
      });

    return () => {
      cancelled = true;
    };
  }, [router, searchParams]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#040814] p-4 text-white">
      <div className="w-full max-w-md rounded-2xl border border-cyan-400/30 bg-[#0b0d15]/95 p-6 font-mono shadow-[0_24px_70px_rgba(0,0,0,0.85)] space-y-4">
        {status === "exchanging" && (
          <div className="flex items-center gap-3 text-cyan-200" data-testid="openrouter-callback-loading">
            <Loader2 className="h-5 w-5 animate-spin text-cyan-400" />
            <div>
              <h1 className="text-sm font-bold">Connecting OpenRouter (PKCE)...</h1>
              <p className="text-xs text-white/60">Saving key locally in your browser.</p>
            </div>
          </div>
        )}

        {status === "success" && (
          <div className="flex items-center gap-3 text-emerald-300" data-testid="openrouter-callback-success">
            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            <div>
              <h1 className="text-sm font-bold">OpenRouter Connected!</h1>
              <p className="text-xs text-white/70">Redirecting back to Aura OS...</p>
            </div>
          </div>
        )}

        {status === "error" && (
          <div className="space-y-4" data-testid="openrouter-callback-error">
            <div className="flex items-start gap-3 text-rose-300">
              <AlertTriangle className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" />
              <div className="space-y-1">
                <h1 className="text-sm font-bold">OpenRouter Connection Failed</h1>
                <p className="text-xs text-white/75">{errorMsg}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void startOpenRouterOAuth()}
                className="rounded-xl border border-cyan-400/40 bg-cyan-500/20 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30"
              >
                Retry OpenRouter Sign-In
              </button>
              <Link
                href="/"
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white/80 hover:bg-white/10"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Aura OS
              </Link>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export default function OpenRouterCallbackPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#040814] p-4 font-mono text-xs text-cyan-200">
          Loading OpenRouter callback...
        </main>
      }
    >
      <OpenRouterCallbackInner />
    </Suspense>
  );
}
