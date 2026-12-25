import { motion } from "framer-motion";
import { Shield, Wallet, Globe, CheckCircle2, AlertTriangle, RefreshCw, ArrowRight } from "lucide-react";
import type { User } from "@/app/context/wallet-context";

interface VerifyStepProps {
  t: (en: string, ar: string, zh: string, hi?: string) => string;
  verified: boolean;
  verificationItems: {
    kyc: boolean;
    payment: boolean;
  };
  kycState: "pending" | "verified" | "pending_payment" | "failed";
  handleVerify: () => void;
  isVerifying: boolean;
  verifiedTrustScore: number | null;
  user: User | null;
  humanDid?: string | null;
  kycProvider?: string | null;
  onContinue?: () => void;
}

export function VerifyStep({
  t,
  verified,
  verificationItems,
  handleVerify,
  isVerifying,
  verifiedTrustScore,
  user,
  kycState,
  humanDid,
  kycProvider,
  onContinue,
}: VerifyStepProps) {
  return (
    <div className="text-center">
      <div className="w-16 h-16 sm:w-20 sm:h-20 mx-auto mb-5 sm:mb-6 rounded-2xl bg-electric-blue/10 border border-electric-blue/20 flex items-center justify-center">
        <Shield className="w-8 h-8 sm:w-10 sm:h-10 text-electric-blue" />
      </div>
      <h2 className="text-xl sm:text-2xl font-sans font-bold mb-2">
        {t("Know Your Agent", "اعرف وكيلك", "认识您的代理", "अपने एजेंट को जानें")}
      </h2>
      <p className="text-white/50 font-sans text-sm mb-6 sm:mb-8 max-w-sm mx-auto leading-relaxed">
        {t(
          "Build your trust score through decentralized verification",
          "ابنِ نقاط ثقتك من خلال التحقق اللامركزي",
          "通过去中心化验证积累您的信任分数",
          "विकेंद्रीकृत सत्यापन के माध्यम से अपना ट्रस्ट स्कोर बनाएं"
        )}
      </p>

      {!verified ? (
        <div className="space-y-4">
          {/* Verification Items */}
          <div className="space-y-3">
            {[
              {
                key: "kyc" as const,
                icon: Shield,
                label: t("Pi KYC", "التحقق من هوية Pi", "Pi 身份验证", "Pi KYC"),
                helper: t(
                  "Verified against Pi Network API",
                  "يتم التحقق عبر واجهة Pi Network",
                  "通过 Pi Network API 验证",
                  "Pi Network API से सत्यापित"
                ),
                status: verificationItems.kyc,
              },
              {
                key: "payment" as const,
                icon: Wallet,
                label: t("Payment Proof", "إثبات الدفع", "支付证明", "भुगतान प्रमाण"),
                helper: t(
                  "1 π activation settlement on Step 3",
                  "تسوية تفعيل بقيمة 1 π في الخطوة 3",
                  "第 3 步完成 1 π 激活结算",
                  "चरण 3 पर 1 π सक्रियण भुगतान"
                ),
                status: verificationItems.payment,
              },
            ].map((item) => {
              const ItemIcon = item.icon;
              return (
                 <div
                   key={item.key}
                   className={`flex items-center justify-between gap-3 bg-white/[0.03] border transition-all duration-500 rounded-xl px-4 py-3 ${
                     item.status
                       ? "border-neon-green/30 bg-neon-green/[0.05]"
                       : "border-white/[0.08]"
                   }`}
                 >
                   <div className="flex items-center gap-3 min-w-0 text-start">
                     {item.status ? (
                       <motion.div
                         initial={{ scale: 0 }}
                         animate={{ scale: 1 }}
                         transition={{ type: "spring", stiffness: 300, damping: 20 }}
                         className="shrink-0"
                       >
                         <CheckCircle2 className="w-4 h-4 text-neon-green" />
                       </motion.div>
                     ) : (
                       <div className="w-4 h-4 shrink-0 rounded-full border border-white/25" />
                     )}
                     <ItemIcon className={`w-4 h-4 shrink-0 transition-colors duration-500 ${item.status ? "text-neon-green" : "text-white/45"}`} />
                     <div className="min-w-0">
                       <span className={`font-mono text-sm block transition-colors duration-500 ${item.status ? "text-white" : "text-white/80"}`}>
                         {item.label}
                       </span>
                       <span className="font-sans text-[11px] text-white/40 block truncate">
                         {item.helper}
                       </span>
                     </div>
                   </div>
                    <span
                      className={`font-mono text-[10px] sm:text-xs shrink-0 whitespace-nowrap transition-colors duration-500 ${
                        item.status
                          ? "text-neon-green font-bold"
                          : item.key === "kyc" && kycState === "failed"
                            ? "text-amber-300"
                            : kycState === "pending_payment"
                              ? "text-electric-blue"
                              : "text-white/35"
                      }`}
                    >
                      {item.status
                        ? t("VERIFIED", "موثق", "已验证", "सत्यापित")
                        : item.key === "kyc" && kycState === "failed"
                          ? t("NOT VERIFIED", "غير موثق", "未验证", "असत्यापित")
                          : kycState === "pending_payment"
                            ? t("STEP 3 PROOF", "إثبات بالخطوة 3", "第 3 步证明", "चरण 3 प्रमाण")
                            : t("PENDING", "قيد الانتظار", "等待中", "लंबित")}
                    </span>
                 </div>
              );
            })}
          </div>

          <motion.button
            whileHover={{ scale: 1.03, transition: { ease: [0.16, 1, 0.3, 1] as const } }}
            whileTap={{ scale: 0.97, transition: { ease: [0.16, 1, 0.3, 1] as const } }}
            onClick={handleVerify}
            disabled={isVerifying}
            className="min-h-[48px] w-full max-w-sm mx-auto bg-gradient-to-r from-electric-blue to-blue-600 text-white font-sans font-semibold py-3.5 px-6 sm:px-8 rounded-xl backdrop-blur-md shadow-lg shadow-electric-blue/10 border border-glass-hover flex items-center justify-center gap-3 hover:shadow-lg hover:shadow-electric-blue/20 transition-shadow disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue"
          >
            {isVerifying ? (
              <>
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{
                    duration: 1,
                    repeat: Infinity,
                    ease: "linear",
                  }}
                >
                  <Shield className="w-5 h-5" />
                </motion.div>
                {t(
                  "VERIFYING...",
                  "جارٍ التحقق...",
                  "验证中..."
                )}
              </>
            ) : (
              <>
                <Globe className="w-5 h-5" />
                {t(
                  "START VERIFICATION",
                  "بدء التحقق",
                  "开始验证"
                )}
              </>
            )}
          </motion.button>

          {kycState === "pending_payment" && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="w-full max-w-sm mx-auto px-4 py-3.5 rounded-xl bg-electric-blue/10 border border-electric-blue/30 text-start"
            >
              <div className="flex items-center gap-2 mb-1">
                <Shield className="w-4 h-4 text-electric-blue shrink-0" />
                <p className="text-electric-blue font-mono text-xs font-bold">
                  {t(
                    "Pi Account Verified — Complete 1 π Activation",
                    "تم التحقق من حساب Pi — أكمل التفعيل بـ 1 π",
                    "Pi 账号已验证 — 完成 1 π 激活",
                    "Pi खाता सत्यापित — 1 π सक्रियण पूरा करें"
                  )}
                </p>
              </div>
              <p className="text-white/65 font-sans text-xs leading-relaxed">
                {t(
                  "Your Pi session is verified, and KYC status is still pending. Continue to Step 3 to complete the 1 π Mainnet activation payment, which proves Pi KYC on-chain.",
                  "تم التحقق من جلسة Pi وما زالت حالة KYC قيد الانتظار. انتقل إلى الخطوة 3 لإتمام دفعة التفعيل 1 π على الشبكة الرئيسية لإثبات KYC على السلسلة.",
                  "您的 Pi 会话已验证，KYC 状态仍在等待中。请继续前往第 3 步完成 1 π 主网激活支付，以在链上证明 Pi KYC。",
                  "आपका Pi सत्र सत्यापित है और KYC अभी लंबित है। चरण 3 पर 1 π सक्रियण भुगतान पूरा करें।"
                )}
              </p>
              <div className="mt-3 flex flex-col gap-2">
                {onContinue && (
                  <button
                    type="button"
                    data-testid="verify-continue-activation-btn"
                    onClick={onContinue}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-electric-blue px-3.5 py-2 font-sans text-xs font-semibold text-white hover:bg-blue-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
                  >
                    <span>
                      {t(
                        "Continue to 1 π Activation",
                        "المتابعة لتفعيل 1 π",
                        "继续前往 1 π 激活",
                        "1 π सक्रियण पर आगे बढ़ें"
                      )}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleVerify}
                  disabled={isVerifying}
                  className="inline-flex min-h-[36px] items-center justify-center gap-1.5 font-mono text-xs text-electric-blue hover:text-blue-300 transition-colors disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {t("Re-check now", "إعادة التحقق الآن", "立即重新检查", "अभी पुनः जांचें")}
                </button>
              </div>
            </motion.div>
          )}

          {kycState === "failed" && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="w-full max-w-sm mx-auto px-4 py-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-start"
            >
              <div className="flex items-center gap-2 mb-1">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                <p className="text-amber-400 font-mono text-xs font-bold">
                  {t("Identity not yet verified", "الهوية غير موثقة بعد", "身份尚未验证", "पहचान अभी सत्यापित नहीं हुई")}
                </p>
              </div>
              <p className="text-white/60 font-sans text-xs leading-relaxed">
                {t(
                  "Complete KYC inside the Pi app to verify your identity, then retry. This is not a green state — KYC is still required.",
                  "أكمل التحقق من الهوية (KYC) داخل تطبيق Pi للتوثيق، ثم أعد المحاولة. لن يتم احتسابك موثقًا قبل اكتمال KYC.",
                  "请在 Pi 应用中完成 KYC 身份验证后重试。这并非通过状态——仍需完成 KYC。",
                  "अपनी पहचान सत्यापित करने के लिए Pi ऐप में KYC पूरा करें, फिर पुनः प्रयास करें।"
                )}
              </p>
              <button
                type="button"
                onClick={handleVerify}
                disabled={isVerifying}
                className="mt-2.5 inline-flex min-h-[38px] items-center gap-1.5 font-mono text-xs text-amber-300 hover:text-amber-200 transition-colors disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {t("Re-check now", "إعادة التحقق الآن", "立即重新检查", "अभी पुनः जांचें")}
              </button>
            </motion.div>
          )}
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-neon-green/10 border border-neon-green/20 rounded-xl p-6"
        >
          <CheckCircle2 className="w-12 h-12 text-neon-green mx-auto mb-3" />
          <p className="font-mono text-sm text-neon-green font-bold">
            {t(
              "VERIFICATION COMPLETE",
              "اكتمل التحقق",
              "验证完成"
            )}
          </p>
          <p className="font-mono text-xs text-white/40 mt-1">
            {t("Trust Score: ", "نقاط الثقة: ", "信任分数：")}
            <span className="text-neon-green font-bold">
              {verifiedTrustScore ?? user?.trustScore ?? 0}/100
            </span>
            <span className="text-white/30"> · {t("verified on a 0–100 scale", "موثوق على مقياس من 0 إلى 100", "按 0–100 量表验证")}</span>
          </p>
          {(humanDid || user?.did) && (
            <div className="mt-3 pt-3 border-t border-neon-green/20 flex flex-col items-center gap-1">
              <span className="font-mono text-[11px] text-cyan-300 break-all select-all">
                {humanDid || user?.did}
              </span>
              <span className="font-mono text-[10px] text-white/45">
                {kycProvider === "pi_verify"
                  ? t(
                      "Attested via PiVerify KYC-as-a-Service · piverify.axiomid.app",
                      "موثّق عبر PiVerify KYC-as-a-Service · piverify.axiomid.app",
                      "已通过 PiVerify KYC-as-a-Service 认证 · piverify.axiomid.app"
                    )
                  : t(
                      "Canonical KYA Anchor · piverify.axiomid.app",
                      "مرساة KYA القياسية · piverify.axiomid.app",
                      "标准 KYA 锚点 · piverify.axiomid.app"
                    )}
              </span>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}
