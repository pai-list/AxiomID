"use client";

import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { determineSandboxMode } from "@/lib/pi-sdk";
import { useLanguage } from "@/app/context/language-context";
import { pickLocale } from "@/i18n";

export function DevModeBanner() {
  const [mounted, setMounted] = useState(false);
  const { language } = useLanguage();

  useEffect(() => {
    setTimeout(() => setMounted(true), 0);
  }, []);

  if (!mounted) return null;

  const isSandbox = determineSandboxMode();
  if (!isSandbox) return null;

  return (
    <div
      role="alert"
      className="bg-red-500/10 border border-red-500/30 text-red-300 px-4 py-2 text-center font-mono text-xs flex items-center justify-center gap-2 rounded-xl mb-4"
    >
      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>
        {pickLocale(language, {
          en: "DEV MODE — Not connected to Pi Network. Real KYC and payments disabled.",
          ar: "وضع التطوير — غير متصل بشبكة Pi. التحقق والمدفوعات الحقيقية معطلة.",
          zh: "开发模式 — 未连接到 Pi 网络。真实 KYC 与支付已禁用。",
          hi: "डेव मोड — Pi नेटवर्क से कनेक्ट नहीं है। वास्तविक KYC और भुगतान अक्षम हैं।",
        })}
      </span>
    </div>
  );
}
