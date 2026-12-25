import { Metadata } from "next";
import Link from "next/link";
import { cookies, headers } from "next/headers";
import { getTranslation } from "@/i18n";
import type { Language } from "@/app/context/language-context";
import { StatusBar } from "@/components/os/StatusBar";
import { BrandStrip } from "@/components/os/BrandStrip";
import { CheckoutButton } from "@/components/plans/CheckoutButton";
import { PiAdSupportedPassButton } from "@/components/plans/PiAdSupportedPassButton";

export const dynamic = "force-dynamic";

const SUPPORTED_LANGUAGES: readonly Language[] = ["en", "ar", "zh", "hi"];

async function resolveLanguage(): Promise<Language> {
  const [cookieStore, headersList] = await Promise.all([cookies(), headers()]);
  const cookieLang = cookieStore.get("axiomid-language")?.value;
  if (cookieLang && (SUPPORTED_LANGUAGES as readonly string[]).includes(cookieLang)) {
    return cookieLang as Language;
  }
  const acceptLang = (headersList.get("accept-language") || "").toLowerCase();
  const primaryTags = acceptLang.split(",").map((p) => p.trim().split(";")[0].split("-")[0]);
  for (const tag of primaryTags) {
    if ((SUPPORTED_LANGUAGES as readonly string[]).includes(tag)) {
      return tag as Language;
    }
  }
  return "en";
}

export async function generateMetadata(): Promise<Metadata> {
  const lang = await resolveLanguage();
  const t = (key: string) => getTranslation(lang, key);

  return {
    title: t("plans_title"),
    description: t("plans_desc"),
  };
}

const ALLOCATION = [
  { key: "f_sandbox_hours", levels: [25, 60, 100] },
  { key: "f_models", levels: [30, 65, 100] },
  { key: "f_memory", levels: [10, 40, 100] },
  { key: "f_windows", levels: [15, 55, 100] },
  { key: "f_shield", levels: [20, 50, 100] },
] as const;

const TIERS = [
  { id: "hobby", free: true },
  { id: "creator", popular: true },
  { id: "power" },
] as const;

const TRUST_TIERS_COPY: Record<
  Language,
  {
    header: string;
    sub: string;
    cta: string;
    items: Array<{ id: string; name: string; xp: string; badge: string; color: string; desc: string }>;
  }
> = {
  en: {
    header: "PROTOCOL TRUST TIERS (XP)",
    sub: "Earned automatically through verified identity stamps and real ecosystem activity.",
    cta: "Claim Passport",
    items: [
      { id: "visitor", name: "Visitor", xp: "0 XP", badge: "Free", color: "#94a3b8", desc: "Read-only explorer access and basic DID preview." },
      { id: "citizen", name: "Citizen", xp: "100 XP", badge: "Free", color: "#10b981", desc: "Social stamps, KYA verification, and basic agent access." },
      { id: "validator", name: "Validator", xp: "500 XP", badge: "25 PI / XP path", color: "#22d3ee", desc: "Agent delegation, marketplace install, and governance voting." },
      { id: "sovereign", name: "Sovereign", xp: "1000 XP", badge: "100 PI / XP path", color: "#a855f7", desc: "Full trust score, vault staking, and vouching authority." },
    ],
  },
  ar: {
    header: "مستويات ثقة البروتوكول (XP)",
    sub: "تُكتسب تلقائياً عبر طوابع الهوية الموثقة والنشاط الحقيقي داخل المنظومة.",
    cta: "إصدار الجواز",
    items: [
      { id: "visitor", name: "زائر", xp: "0 XP", badge: "مجاناً", color: "#94a3b8", desc: "وصول قراءة للمستكشف ومعاينة هوية DID أساسية." },
      { id: "citizen", name: "مواطن", xp: "100 XP", badge: "مجاناً", color: "#10b981", desc: "طوابع اجتماعية وتوثيق KYA ووصول أساسي للوكلاء." },
      { id: "validator", name: "مدقق", xp: "500 XP", badge: "25 PI / مسار XP", color: "#22d3ee", desc: "تفويض الوكلاء وتثبيت المهارات والتصويت في الحوكمة." },
      { id: "sovereign", name: "سيادي", xp: "1000 XP", badge: "100 PI / مسار XP", color: "#a855f7", desc: "ثقة كاملة ورهن الخزنة وصلاحية التزكية." },
    ],
  },
  zh: {
    header: "协议信任等级 (XP)",
    sub: "通过经验证的身份印章与真实生态活动自动解锁。",
    cta: "认领护照",
    items: [
      { id: "visitor", name: "访客", xp: "0 XP", badge: "免费", color: "#94a3b8", desc: "只读浏览器访问与基础 DID 预览。" },
      { id: "citizen", name: "公民", xp: "100 XP", badge: "免费", color: "#10b981", desc: "社交印章、KYA 验证与基础代理权限。" },
      { id: "validator", name: "验证者", xp: "500 XP", badge: "25 PI / XP 路径", color: "#22d3ee", desc: "代理委托、技能市场安装与治理投票。" },
      { id: "sovereign", name: "主权者", xp: "1000 XP", badge: "100 PI / XP 路径", color: "#a855f7", desc: "完整信任评分、金库质押与担保权限。" },
    ],
  },
  hi: {
    header: "प्रोटोकॉल ट्रस्ट स्तर (XP)",
    sub: "सत्यापित पहचान स्टाम्प और वास्तविक इकोसिस्टम गतिविधि से स्वतः प्राप्त।",
    cta: "पासपोर्ट क्लेम करें",
    items: [
      { id: "visitor", name: "विज़िटर", xp: "0 XP", badge: "निःशुल्क", color: "#94a3b8", desc: "रीड-ओनली एक्सप्लोरर और मूलभूत DID पूर्वावलोकन।" },
      { id: "citizen", name: "सिटिज़न", xp: "100 XP", badge: "निःशुल्क", color: "#10b981", desc: "सोशल स्टाम्प, KYA सत्यापन और मूलभूत एजेंट पहुँच।" },
      { id: "validator", name: "वैलिडेटर", xp: "500 XP", badge: "25 PI / XP मार्ग", color: "#22d3ee", desc: "एजेंट प्रतिनिधिमंडल, मार्केटप्लेस इंस्टॉल और गवर्नेंस वोट।" },
      { id: "sovereign", name: "सॉवरेन", xp: "1000 XP", badge: "100 PI / XP मार्ग", color: "#a855f7", desc: "पूर्ण ट्रस्ट स्कोर, वॉल्ट स्टेकिंग और वाउचिंग अधिकार।" },
    ],
  },
};

export default async function PlansPage() {
  const lang = await resolveLanguage();
  const dir = lang === "ar" ? "rtl" : "ltr";
  const t = (key: string) => getTranslation(lang, key);
  const trustCopy = TRUST_TIERS_COPY[lang];

  return (
    <main
      dir={dir}
      className="relative flex min-h-screen flex-col bg-grid overflow-hidden"
      id="main-content"
      role="main"
    >
      <div className="absolute top-[-15%] left-[-5%] w-[60%] h-[60%] spotlight-primary rounded-full pointer-events-none" aria-hidden="true" />
      <div className="absolute bottom-[-15%] right-[-5%] w-[60%] h-[60%] spotlight-accent rounded-full pointer-events-none" aria-hidden="true" />
      <div className="scanline" aria-hidden="true" />

      <StatusBar />

      <div className="relative z-10 flex flex-1 flex-col items-center justify-center gap-12 px-4 py-20 pb-24">
        {/* Compute Plans (AuraOS) */}
        <div className="text-center">
          <p className="font-mono text-[11px] tracking-[0.35em] text-cyan-400/80">{t("plans_alloc_header")}</p>
          <h1 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">{t("plans_title")}</h1>
          <p className="mx-auto mt-4 max-w-xl text-sm text-slate-400">{t("plans_alloc_sub")}</p>
        </div>

        <div className="grid w-full max-w-5xl gap-5 md:grid-cols-3" role="list" aria-label={t("plans")}>
          {TIERS.map((tier) => (
            <section
              key={tier.id}
              role="listitem"
              className={`flex flex-col rounded-2xl border p-6 backdrop-blur transition-all duration-200 ${
                "popular" in tier && tier.popular
                  ? "border-cyan-500/40 bg-cyan-500/[0.04] shadow-[0_0_30px_rgba(0,240,255,0.12)]"
                  : "border-white/10 bg-slate-950/70 hover:border-white/25"
              }`}
            >
              <div className="flex items-baseline justify-between">
                <h2 className="font-semibold text-white">{t(`plan_${tier.id}_name`)}</h2>
                {"popular" in tier && tier.popular && (
                  <span className="rounded-md border border-cyan-500/40 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
                    P2
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-400">{t(`plan_${tier.id}_tag`)}</p>
              <div className="mt-5 flex items-end gap-1.5">
                <span className="font-mono text-4xl font-semibold text-white">{t(`plan_${tier.id}_price`)}</span>
                <span className="pb-1 font-mono text-xs text-slate-500">{t("plan_unit")}</span>
              </div>

              <div className="my-6 h-px w-full bg-white/10" aria-hidden="true" />

              <ul className="flex flex-col gap-4">
                {ALLOCATION.map((row) => (
                  <li key={row.key}>
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="text-slate-400">{t(row.key)}</span>
                      <span className="font-mono text-cyan-300/90">{t(`f_${tier.id}_${row.key.slice(2)}`)}</span>
                    </div>
                    <div className="mt-1.5 h-1 w-full rounded-full bg-white/10" aria-hidden="true">
                      <div
                        className="h-1 rounded-full bg-cyan-400/70"
                        style={{ width: `${row.levels[TIERS.indexOf(tier)]}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>

              {tier.id === "hobby" ? (
                <>
                  <Link
                    href="/claim"
                    className="mt-7 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-center font-mono text-sm text-white transition-all duration-200 hover:border-white/30"
                  >
                    {t("cta_free")}
                  </Link>
                  <PiAdSupportedPassButton />
                </>
              ) : (
                <CheckoutButton plan={tier.id} />
              )}
            </section>
          ))}
        </div>

        {/* Consolidated Protocol Trust Tiers (formerly duplicate /pricing) */}
        <section className="w-full max-w-5xl space-y-6 pt-4">
          <div className="text-center">
            <p className="font-mono text-[11px] tracking-[0.28em] text-emerald-400/80">{trustCopy.header}</p>
            <p className="mx-auto mt-2 max-w-xl text-sm text-slate-400">{trustCopy.sub}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {trustCopy.items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col rounded-2xl border border-white/10 bg-slate-950/70 p-5 text-start"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-white">{item.name}</h3>
                  <span
                    className="rounded-md px-2 py-0.5 font-mono text-[10px]"
                    style={{
                      color: item.color,
                      backgroundColor: `${item.color}1a`,
                      border: `1px solid ${item.color}40`,
                    }}
                  >
                    {item.badge}
                  </span>
                </div>
                <p className="mt-2 font-mono text-xs" style={{ color: item.color }}>
                  {item.xp}
                </p>
                <p className="mt-2 text-xs text-slate-400 leading-relaxed flex-1">{item.desc}</p>
                <Link
                  href="/claim"
                  className="mt-4 block rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-center font-mono text-xs text-white transition-colors hover:border-white/30"
                >
                  {trustCopy.cta}
                </Link>
              </div>
            ))}
          </div>
        </section>

        <p className="max-w-lg text-center font-mono text-[11px] text-slate-500">{t("plans_billing_note")}</p>
      </div>

      <BrandStrip />
    </main>
  );
}
