import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Rocket, CheckCircle2, ChevronRight, Sparkles, Globe, Loader2, Copy, Check } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { determineSandboxMode } from "@/lib/pi-sdk";
import type { User } from "@/app/context/wallet-context";
import type { ExternalAppContext } from "@/lib/pi-signin";

export interface DelegatedPassportInfo {
  humanDid: string;
  agentDid: string;
  verifyUrl: string;
  source: string;
}

const PRESET_AGENT_NAMES = ["Sentinel", "Navigator", "Oracle"] as const;

interface DeployStepProps {
  t: (en: string, ar: string, zh: string, hi?: string) => string;
  deployed: boolean;
  handleDeploy: (name: string) => void;
  isDeploying: boolean;
  deployStage?: "idle" | "payment" | "creating" | "activating";
  verifiedTrustScore: number | null;
  user: User | null;
  agentName: string;
  setAgentName: (name: string) => void;
  humanDid?: string | null;
  delegatedPassport?: DelegatedPassportInfo | null;
  externalApp?: ExternalAppContext | null;
  skipPaymentForPiVerify?: boolean;
}

export function DeployStep({
  t,
  deployed,
  handleDeploy,
  isDeploying,
  deployStage = "idle",
  verifiedTrustScore,
  user,
  agentName,
  setAgentName,
  humanDid,
  delegatedPassport,
  externalApp,
  skipPaymentForPiVerify,
}: DeployStepProps) {
  const [didCopied, setDidCopied] = useState(false);
  const [networkLabel, setNetworkLabel] = useState(
    process.env.NEXT_PUBLIC_PI_NETWORK?.toLowerCase() === "mainnet" ? "Pi Mainnet" : "Pi Testnet",
  );
  const [runtimeUrl, setRuntimeUrl] = useState("/.well-known/runtime");

  useEffect(() => {
    queueMicrotask(() => {
      const isTestnet =
        process.env.NEXT_PUBLIC_PI_NETWORK?.toLowerCase() === "testnet" || determineSandboxMode();
      setNetworkLabel(isTestnet ? "Pi Testnet" : "Pi Mainnet");
      if (typeof window !== "undefined") {
        setRuntimeUrl(`${window.location.origin}/.well-known/runtime`);
      }
    });
  }, []);

  const stageLabel =
    deployStage === "payment"
      ? t("Waiting for Pi Wallet...", "بانتظار موافقة محفظة Pi...", "等待 Pi 钱包确认...", "Pi वॉलेट की प्रतीक्षा...")
      : deployStage === "creating"
        ? t("Creating agent...", "جارٍ إنشاء الوكيل...", "正在创建代理...", "एजेंट बनाया जा रहा है...")
        : deployStage === "activating"
          ? t("Activating passport...", "جارٍ تفعيل الجواز...", "正在激活护照...", "पासपोर्ट सक्रिय हो रहा है...")
          : t("Activating...", "جارٍ التفعيل...", "正在激活...", "सक्रिय हो रहा है...");

  const resolvedDid =
    delegatedPassport?.humanDid || humanDid || user?.did || user?.agent?.id || "did:axiom:…";

  const handleCopyDid = async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
      toast.error(
        t(
          "Clipboard is unavailable",
          "الحافظة غير متاحة",
          "剪贴板不可用",
          "क्लिपबोर्ड उपलब्ध नहीं है"
        )
      );
      return;
    }
    try {
      await navigator.clipboard.writeText(resolvedDid);
      setDidCopied(true);
      toast.success(t("DID copied", "تم نسخ المعرّف DID", "已复制 DID", "DID कॉपी हो गया"));
      setTimeout(() => setDidCopied(false), 2000);
    } catch {
      toast.error(
        t(
          "Could not copy DID",
          "تعذر نسخ المعرّف DID",
          "无法复制 DID",
          "DID कॉपी नहीं हो सका"
        )
      );
    }
  };

  return (
    <div className="text-center">
      <div className="w-16 h-16 sm:w-20 sm:h-20 mx-auto mb-5 sm:mb-6 rounded-2xl bg-electric-blue/10 border border-electric-blue/20 flex items-center justify-center">
        <Rocket className="w-8 h-8 sm:w-10 sm:h-10 text-electric-blue" />
      </div>
      <h2 className="text-xl sm:text-2xl font-sans font-bold mb-2">
        {t("Activate Your Agent", "تفعيل وكيلك", "激活您的代理", "अपना एजेंट सक्रिय करें")}
      </h2>
      <p className="text-slate-300 font-sans text-sm mb-6 max-w-sm mx-auto leading-relaxed">
        {t(
          "Deploy your sovereign agent passport on-chain. Your agent will be able to transact, verify, and build trust across the network.",
          "نشر جواز سفر الوكيل السيادي على السلسلة. سيكون وكيلك قادراً على المعاملات والتحقق وبناء الثقة عبر الشبكة.",
          "在链上部署您的主权代理护照。您的代理将能够在网络中进行交易、验证和建立信任。",
          "अपना संप्रभु एजेंट पासपोर्ट ऑन-चेन सक्रिय करें।"
        )}
      </p>

      {!deployed ? (
        <div className="space-y-5">
          {/* Agent Name Input */}
          <div className="space-y-2 text-start">
            <label htmlFor="claim-agent-name" className="text-[11px] font-mono text-white/55 uppercase block">
              {t("Agent Name", "اسم الوكيل", "代理名称", "एजेंट का नाम")}
            </label>
            <input
              id="claim-agent-name"
              type="text"
              placeholder={t("My Agent", "وكيل جديد", "我的代理", "मेरा एजेंट")}
              value={agentName}
              onChange={(e) => setAgentName(e.target.value)}
              className="w-full min-h-[48px] bg-glass border border-glass-hover rounded-xl px-4 py-3 text-sm font-mono text-white focus:outline-none focus:border-electric-blue/50 focus:ring-2 focus:ring-electric-blue/20"
            />
            <div className="flex flex-wrap gap-2 pt-1">
              {PRESET_AGENT_NAMES.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAgentName(preset)}
                  className={`min-h-[32px] rounded-lg border px-2.5 py-1 font-mono text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue ${
                    agentName === preset
                      ? "border-electric-blue/45 bg-electric-blue/15 text-blue-200"
                      : "border-white/10 bg-white/[0.03] text-white/60 hover:bg-white/[0.08] hover:text-white"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Passport Preview */}
          <div className="bg-gradient-to-br from-white/[0.06] to-white/[0.02] border border-white/[0.1] rounded-2xl backdrop-blur-xl p-5 sm:p-6 text-start relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-electric-blue/10 rounded-full blur-3xl" />
            <div className="relative">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-lg bg-electric-blue/20 flex items-center justify-center">
                  <Rocket className="w-4 h-4 text-electric-blue" />
                </div>
                <span className="font-mono text-xs text-white/50">
                  AXIOM AGENT PASSPORT
                </span>
              </div>
              <div className="space-y-3">
                <div className="flex justify-between border-b border-glass pb-2">
                  <span className="font-mono text-xs text-white/65">
                    {t("Agent Name", "اسم الوكيل", "代理名称", "एजेंट का नाम")}
                  </span>
                  <span className="font-mono text-xs text-white">
                    {agentName || t("My Agent", "وكيل جديد", "新代理", "नया एजेंट")}
                  </span>
                </div>
                <div className="flex justify-between border-b border-glass pb-2">
                  <span className="font-mono text-xs text-white/65">
                    {t("Status", "الحالة", "状态", "स्थिति")}
                  </span>
                  <span className="font-mono text-xs text-neon-green">
                    {t("READY", "جاهز", "就绪", "तैयार")}
                  </span>
                </div>
                <div className="flex justify-between border-b border-glass pb-2">
                  <span className="font-mono text-xs text-white/65">
                    {t("Trust", "الثقة", "信任", "विश्वास")}
                  </span>
                  <span className="font-mono text-xs text-electric-blue">
                    {verifiedTrustScore ?? user?.trustScore ?? 0}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-mono text-xs text-white/65">
                    {t("Network", "الشبكة", "网络", "नेटवर्क")}
                  </span>
                  <span className="font-mono text-xs text-slate-300">
                    {networkLabel}
                  </span>
                </div>
              </div>
            </div>
          </div>

           <motion.button
             whileHover={{ scale: 1.03, transition: { ease: [0.16, 1, 0.3, 1] as const } }}
             whileTap={{ scale: 0.97, transition: { ease: [0.16, 1, 0.3, 1] as const } }}
             onClick={() => handleDeploy(agentName)}
             disabled={isDeploying || !agentName.trim()}
             className="min-h-[50px] w-full max-w-sm mx-auto bg-gradient-to-r from-neon-green/90 to-green-500 text-black font-sans font-bold py-3.5 px-6 sm:px-8 rounded-xl backdrop-blur-md shadow-lg shadow-neon-green/10 border border-glass-hover flex items-center justify-center gap-3 hover:shadow-lg hover:shadow-neon-green/20 transition-shadow disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-green"
           >
             {isDeploying ? (
               <>
                 <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                 <span>{stageLabel}</span>
               </>
             ) : (
               <>
                 <Rocket className="w-5 h-5 shrink-0" />
                 <span>{t("ACTIVATE AGENT", "تفعيل الوكيل", "激活代理", "एजेंट सक्रिय करें")}</span>
                 <span className="ms-1 rounded-md bg-black/30 px-2 py-0.5 text-[10px] font-bold">
                   {skipPaymentForPiVerify ? "PiVerify" : "1 π"}
                 </span>
               </>
             )}
           </motion.button>
          <p className="text-white/65 font-mono text-[11px] mt-2">
            {skipPaymentForPiVerify
              ? t(
                  "Verified via Pi Sign-In & PiVerify — issues did:axiom:pi:<uid> KYA delegation for your agent without requiring Pi Browser.",
                  "موثّق عبر Pi Sign-In وPiVerify — يُصدر تفويض KYA لوكيلك بشهادة did:axiom:pi:<uid> دون الحاجة لمتصفح Pi.",
                  "已通过 Pi Sign-In 与 PiVerify 验证 — 无需 Pi 浏览器即可签发 did:axiom:pi:<uid> 代理授权。",
                  "Pi Sign-In और PiVerify द्वारा सत्यापित — बिना Pi ब्राउज़र के did:axiom:pi:<uid> KYA जारी करता है।"
                )
              : t(
                  "Pay 1 π once — your DID document is created and linked to your verified Pi identity.",
                  "ادفع 1 π مرة واحدة — يتم إنشاء مستند DID المرتبط بهويتك الموثقة في Pi.",
                  "支付 1 π 一次 — 将创建您的 DID 文档并关联到已认证的 Pi 身份。",
                  "एक बार 1 π भुगतान करें — आपका DID दस्तावेज़ सत्यापित Pi पहचान से जुड़ जाता है।"
                )}
          </p>
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="space-y-6"
        >
          <div className="bg-neon-green/10 border border-neon-green/20 rounded-2xl p-8">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{
                type: "spring",
                stiffness: 200,
                damping: 10,
              }}
            >
              <CheckCircle2 className="w-16 h-16 text-neon-green mx-auto mb-4" />
            </motion.div>
            <h3 className="font-mono text-lg font-bold text-neon-green mb-2">
              {t("AGENT ACTIVATED", "تم تفعيل الوكيل", "代理已激活", "एजेंट सक्रिय हो गया")}
            </h3>
            <p className="font-mono text-sm text-slate-300">
              {t(
                "Your sovereign identity is now on-chain",
                "هويتك السيادية الآن على السلسلة",
                "您的主权身份现已上链",
                "आपकी संप्रभु पहचान अब ऑन-चेन है"
              )}
            </p>

            {/* Trust artifact — proof, not promises */}
            <div className="mt-4 p-3.5 rounded-xl bg-black/40 border border-glass text-start space-y-2">
              <div className="flex justify-between items-center gap-2 min-w-0">
                <span className="font-mono text-[10px] text-white/65 shrink-0">
                  {t("DID", "المعرّف", "DID", "DID")}
                </span>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-mono text-[10px] text-white/85 break-all select-all">
                    {resolvedDid}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyDid()}
                    aria-label={t("Copy DID", "نسخ المعرّف DID", "复制 DID", "DID कॉपी करें")}
                    className="p-2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded hover:bg-white/10 text-slate-300 hover:text-white transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue"
                  >
                    {didCopied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
              {delegatedPassport?.agentDid && (
                <div className="flex justify-between items-center gap-2">
                  <span className="font-mono text-[10px] text-white/65">
                    {t("Agent KYA", "شهادة الوكيل", "代理 KYA", "एजेंट KYA")}
                  </span>
                  <span className="font-mono text-[10px] text-neon-green truncate select-all">
                    {delegatedPassport.agentDid}
                  </span>
                </div>
              )}
              {externalApp && (
                <div className="flex justify-between items-center gap-2">
                  <span className="font-mono text-[10px] text-white/65">
                    {t("External App", "التطبيق الخارجي", "外部应用", "बाहरी ऐप")}
                  </span>
                  <span className="font-mono text-[10px] text-cyan-300 truncate">
                    {externalApp.name} ({externalApp.origin})
                  </span>
                </div>
              )}
              <div className="flex justify-between items-center gap-2">
                <span className="font-mono text-[10px] text-white/65">
                  {t("PiVerify", "التحقق عبر PiVerify", "PiVerify 验证", "PiVerify सत्यापन")}
                </span>
                <a
                  href={delegatedPassport?.verifyUrl || "https://piverify.axiomid.app/.well-known/piverify.json"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-[10px] text-cyan-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded truncate"
                >
                  {delegatedPassport?.verifyUrl || "https://piverify.axiomid.app"}
                </a>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="font-mono text-[10px] text-white/65">
                  {t("Director · Runtime", "المصدر · التشغيل", "目录 · 运行时", "निर्देशक · रनटाइम")}
                </span>
                <span className="font-mono text-[10px] text-electric-blue truncate">
                  {runtimeUrl}
                </span>
              </div>
            </div>
          </div>

          <Link
            href="/dashboard"
            className="w-full max-w-sm mx-auto min-h-[48px] bg-gradient-to-r from-electric-blue to-blue-600 text-white font-sans font-bold py-4 px-8 rounded-xl backdrop-blur-md shadow-lg shadow-electric-blue/10 border border-glass-hover flex items-center justify-center gap-3 hover:shadow-lg hover:shadow-electric-blue/20 hover:scale-[1.02] active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue"
          >
            {t("ENTER DASHBOARD", "الدخول إلى لوحة التحكم", "进入仪表盘", "डैशबोर्ड खोलें")}
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </Link>

          {/* What happens next? */}
          <div className="mt-6 text-start">
            <p className="text-white/65 font-mono text-xs uppercase tracking-wider mb-3">
              {t("What happens next?", "ماذا يحدث بعد ذلك؟", "接下来会发生什么？", "आगे क्या होगा?")}
            </p>
            <div className="grid grid-cols-1 gap-2">
              {[
                {
                  icon: Sparkles,
                  title: t("Earn your first XP", "اكسب أول نقاط XP", "赚取您的第一笔 XP", "अपना पहला XP कमाएँ"),
                  desc: t("Complete KYA verification and connect accounts", "أكمل التحقق من KYA واربط الحسابات", "完成 KYA 验证并关联账户", "KYA सत्यापन पूरा करें और खाते जोड़ें"),
                },
                {
                  icon: Globe,
                  title: t("Explore the network", "استكشف الشبكة", "探索网络", "नेटवर्क देखें"),
                  desc: t("See other agents and their trust scores", "شاهد العملاء الآخرين ونقاط ثقتهم", "查看其他代理及其信任分数", "अन्य एजेंटों और उनके विश्वास स्कोर देखें"),
                },
                {
                  icon: Rocket,
                  title: t("Deploy your first skill", "نشر أول مهارة", "部署您的第一个技能", "अपना पहला कौशल तैनात करें"),
                  desc: t("Give your agent new capabilities from the marketplace", "امنح وكيلك قدرات جديدة من السوق", "从市场为您的代理赋予新能力", "मार्केटप्लेस से अपने एजेंट को नई क्षमताएँ दें"),
                },
              ].map((item) => {
                const ItemIcon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-center gap-3 bg-white/[0.03] border border-white/[0.06] rounded-lg px-4 py-3"
                  >
                    <div className="w-8 h-8 rounded-lg bg-electric-blue/10 border border-electric-blue/20 flex items-center justify-center shrink-0">
                      <ItemIcon className="w-4 h-4 text-electric-blue" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-white/90 font-sans text-xs font-medium">{item.title}</p>
                      <p className="text-slate-300 font-sans text-[11px]">{item.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
