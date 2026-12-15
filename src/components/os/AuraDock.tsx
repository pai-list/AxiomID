"use client";

import { useEffect, useState } from "react";
import { Wallet, Zap, Database, FileKey, LayoutGrid, ExternalLink, Cpu, Globe, MessageSquare, Camera, TrendingUp, Building2 } from "lucide-react";
import { useLanguage } from "@/app/context/language-context";
import { AI_AGENCY_URL, AI_CAMERA_URL, AI_TRADING_URL, EVE_ASSISTANT_URL } from "./mcp-apps-catalog";

export const LAUNCHERS = [
  { label: "Gspace", key: "desktop_gspace", href: "https://gspace.axiomid.app", icon: Globe },
  { label: "Assistant", key: "desktop_assistant", href: EVE_ASSISTANT_URL, icon: MessageSquare },
  { label: "AI Camera", key: "desktop_camera", href: AI_CAMERA_URL, icon: Camera },
  { label: "AI Trading", key: "desktop_trading", href: AI_TRADING_URL, icon: TrendingUp },
  { label: "AI Agency", key: "desktop_agency", href: AI_AGENCY_URL, icon: Building2 },
  { label: "Earn", key: "earn", href: "https://earn.axiomid.app", icon: Wallet },
  { label: "Skills", key: "skills", href: "https://skills.axiomid.app", icon: Zap },
  { label: "Memory", key: "memory", href: "https://memory.axiomid.app", icon: Database },
  { label: "Identity", key: "identity", href: "https://openid.axiomid.app", icon: FileKey },
  { label: "Control Center", key: "control_center", href: "/dashboard", icon: LayoutGrid },
  { label: "Plans", key: "plans", href: "/plans", icon: Cpu },
  { label: "GitHub", key: "github", href: "https://github.com/pai-list", icon: ExternalLink },
];

export function AuraDock() {
  const { t, language } = useLanguage();
  const [now, setNow] = useState("");

  useEffect(() => {
    const tick = () => setNow(new Date().toLocaleTimeString(language === "ar" ? "ar-SA" : "en-US", { hour: "2-digit", minute: "2-digit" }));
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, [language]);

  return (
    <div
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-3 py-2 rounded-2xl bg-black/40 backdrop-blur-xl border border-white/10 shadow-[0_0_40px_-10px_rgba(0,240,255,0.15)]"
      role="navigation"
      aria-label={t("aura_os")}
    >
      {LAUNCHERS.map(({ label, key, href, icon: Icon }, i) => {
        const translated = t(key);
        const displayLabel = translated && translated !== key ? translated : label;
        return (
          <a
            key={label}
            href={href}
            target={href.startsWith("http") ? "_blank" : undefined}
            rel={href.startsWith("http") ? "noopener noreferrer" : undefined}
            className="group relative flex flex-col items-center gap-1 p-2 rounded-xl transition-all hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            style={{ transitionDelay: `${i * 30}ms` }}
          >
            <span className="relative flex h-10 w-10 items-center justify-center rounded-lg bg-white/5 group-hover:bg-white/10 transition-colors">
              <Icon className="h-5 w-5 text-cyan-400" />
              {href.startsWith("http") && (
                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-white/10 text-[8px] text-white/60" aria-hidden="true">
                  ↗
                </span>
              )}
            </span>
            <span className="text-[10px] font-mono text-white/70 whitespace-nowrap">{displayLabel}</span>
          </a>
        );
      })}
      <div className="ml-2 flex h-10 w-10 items-center justify-center rounded-lg bg-white/5 text-[11px] font-mono text-white/50" aria-label="System time">
        {now}
      </div>
    </div>
  );
}