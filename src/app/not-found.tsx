"use client";

import Link from "next/link";
import { useLanguage } from "./context/language-context";
import { pickLocale } from "@/i18n";

export default function NotFound() {
  const { language } = useLanguage();
  const t = (en: string, ar: string, zh: string, hi: string) =>
    pickLocale(language, { en, ar, zh, hi });

  return (
    <main className="min-h-screen bg-grid flex flex-col items-center justify-center p-6">
      <div className="scanline" />
      
      <div className="flex flex-col items-center gap-6 text-center z-10">
        <div className="relative">
          <span className="text-8xl md:text-9xl font-mono font-bold text-neon-green/10">404</span>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-4xl font-mono font-bold text-neon-green">?</span>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <h1 className="text-xl font-bold text-surface">
            {t("Page Not Found", "الصفحة غير موجودة", "页面未找到", "पृष्ठ नहीं मिला")}
          </h1>
          <p className="text-sm text-subtle max-w-md">
            {t(
              "This route does not exist in the AxiomID namespace. The identity layer you're looking for has not been provisioned.",
              "هذا المسار غير موجود في نطاق AxiomID. طبقة الهوية التي تبحث عنها لم يتم توفيرها.",
              "此路径在 AxiomID 命名空间中不存在。您查找的身份层尚未配置。",
              "यह मार्ग AxiomID नेमस्पेस में मौजूद नहीं है। आप जिस पहचान परत को खोज रहे हैं वह अभी तैयार नहीं है।"
            )}
          </p>
        </div>

        <div className="bg-glass border border-glass-hover rounded-xl px-4 py-2 font-mono text-[10px] text-faint">
          <span className="text-neon-green">ERROR</span>: did:axiom:not-found:404
        </div>

        <div className="flex gap-3 mt-2">
          <Link href="/" className="btn-primary">
            {t("RETURN HOME", "العودة إلى الرئيسية", "返回首页", "होम पर लौटें")}
          </Link>
          <Link href="/dashboard" className="btn-ghost">
            {t("DASHBOARD", "لوحة التحكم", "仪表盘", "डैशबोर्ड")}
          </Link>
        </div>
      </div>

      <footer className="absolute bottom-6 text-[9px] font-mono text-faint">
        &copy; 2026 AxiomID
      </footer>
    </main>
  );
}
