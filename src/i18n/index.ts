import en from "./en.json";
import ar from "./ar.json";
import zh from "./zh.json";
import hi from "./hi.json";
import type { Language } from "@/app/context/language-context";

export type { Language };

const bundles: Record<Language, Record<string, string>> = { en, ar, zh, hi };

export function getTranslation(lang: Language, key: string): string {
  return bundles[lang]?.[key] ?? bundles.en[key] ?? key;
}

export function getTranslations(lang: Language): Record<string, string> {
  return bundles[lang] ?? bundles.en;
}

export function pickLocale<T>(
  language: Language,
  copy: { en: T; ar: T; zh?: T; hi?: T },
): T {
  if (language === "ar") return copy.ar;
  if (language === "zh") return copy.zh ?? copy.en;
  if (language === "hi") return copy.hi ?? copy.en;
  return copy.en;
}
