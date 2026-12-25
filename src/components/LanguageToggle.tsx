"use client";

import { useLanguage, type Language } from "@/app/context/language-context";
import { Globe } from "lucide-react";

const LANGUAGE_CYCLE: readonly Language[] = ["en", "ar", "zh", "hi"];

const NEXT_LANGUAGE_LABEL: Record<Language, string> = {
  en: "العربية",
  ar: "中文",
  zh: "हिन्दी",
  hi: "English",
};

/**
 * Renders a button that cycles the application language across EN, AR, ZH, and HI.
 *
 * Displays a globe icon and the native label of the next language in the cycle.
 */
export default function LanguageToggle() {
  const { language, setLanguage } = useLanguage();

  const toggleLanguage = () => {
    const idx = LANGUAGE_CYCLE.indexOf(language);
    const next = LANGUAGE_CYCLE[(idx + 1) % LANGUAGE_CYCLE.length];
    setLanguage(next);
  };

  return (
    <button
      type="button"
      onClick={toggleLanguage}
      className="btn-toggle flex items-center gap-1.5 px-3 py-2 min-h-[44px] min-w-[44px] justify-center rounded-full border backdrop-blur-md text-xs font-mono transition-all duration-300 active:scale-95 cursor-pointer z-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue"
      aria-label="Toggle language"
    >
      <Globe className="w-4 h-4" aria-hidden="true" />
      <span>{NEXT_LANGUAGE_LABEL[language] ?? "العربية"}</span>
    </button>
  );
}
