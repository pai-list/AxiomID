"use client";

import { memo, useCallback, useEffect, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { useLanguage } from "@/app/context/language-context";
import { pickLocale } from "@/i18n";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const InstallPWABanner = memo(function InstallPWABanner({
  deferredPrompt,
  onDone,
  onDismiss,
}: {
  deferredPrompt: BeforeInstallPromptEvent | null;
  onDone: () => void;
  onDismiss: () => void;
}) {
  const { language } = useLanguage();

  const handleInstallClick = useCallback(async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;

    if (outcome === "accepted") {
      toast.success(
        pickLocale(language, {
          en: "AxiomID installed successfully!",
          ar: "تم تثبيت AxiomID بنجاح!",
          zh: "AxiomID 安装成功！",
          hi: "AxiomID सफलतापूर्वक इंस्टॉल हो गया!",
        }),
      );
    }

    onDone();
  }, [deferredPrompt, language, onDone]);

  return (
    <motion.div
      key="install-pwa-cta"
      initial={{ opacity: 0, y: 20, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20, scale: 0.9 }}
      className="fixed bottom-24 sm:bottom-20 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 z-[60] w-full max-w-xs px-4"
    >
      <div className="bg-black/80 backdrop-blur-xl border border-glass-hover p-3 rounded-2xl flex items-center justify-between gap-2 shadow-2xl ring-1 ring-electric-blue/20">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2 bg-electric-blue/20 rounded-lg shrink-0">
            <Sparkles className="w-4 h-4 text-electric-blue" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-white truncate">
              {pickLocale(language, {
                en: "Install AxiomID",
                ar: "تثبيت AxiomID",
                zh: "安装 AxiomID",
                hi: "AxiomID इंस्टॉल करें",
              })}
            </p>
            <p className="text-[10px] text-slate-300 font-mono truncate">
              {pickLocale(language, {
                en: "Sovereign Experience",
                ar: "تجربة سيادية",
                zh: "主权体验",
                hi: "संप्रभु अनुभव",
              })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => void handleInstallClick()}
            className="min-h-[40px] px-3.5 py-2 bg-white text-black text-[11px] font-bold rounded-lg hover:bg-electric-blue hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue"
          >
            {pickLocale(language, {
              en: "Install",
              ar: "تثبيت",
              zh: "安装",
              hi: "इंस्टॉल",
            })}
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label={pickLocale(language, {
              en: "Dismiss install prompt",
              ar: "إغلاق رسالة التثبيت",
              zh: "关闭安装提示",
              hi: "इंस्टॉल प्रॉम्प्ट बंद करें",
            })}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </motion.div>
  );
});

const InstallPWA = memo(function InstallPWA() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setIsVisible(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    };
  }, []);

  const handleDone = useCallback(() => {
    setDeferredPrompt(null);
    setIsVisible(false);
  }, []);

  const handleDismiss = useCallback(() => {
    setIsVisible(false);
  }, []);

  return (
    <AnimatePresence>
      {isVisible && (
        <InstallPWABanner
          deferredPrompt={deferredPrompt}
          onDone={handleDone}
          onDismiss={handleDismiss}
        />
      )}
    </AnimatePresence>
  );
});

export default InstallPWA;
