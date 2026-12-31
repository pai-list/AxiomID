import { Metadata } from "next";
import { getTranslation } from "@/i18n";
import { cookies, headers } from "next/headers";
import { DesktopCanvas } from "@/components/os/DesktopCanvas";
import { DesktopIcons } from "@/components/os/DesktopIcons";
import { DesktopTaskbar } from "@/components/os/DesktopTaskbar";
import { DesktopWindowManager } from "@/components/os/DesktopWindowManager";
import { AuraWindowProvider } from "@/components/os/AuraWindowProvider";
import { StatusBar } from "@/components/os/StatusBar";
import { BrandStrip } from "@/components/os/BrandStrip";
import { WallpaperMenu } from "@/components/os/WallpaperMenu";
import { SecurityCenter } from "@/components/os/SecurityCenter";

export const revalidate = 60;

type SupportedLang = "en" | "ar" | "zh" | "hi";

function isSupportedLang(value: string | undefined): value is SupportedLang {
  return value === "en" || value === "ar" || value === "zh" || value === "hi";
}

async function resolveServerLanguage(): Promise<SupportedLang> {
  const cookieStore = typeof cookies === "function" ? await cookies().catch(() => null) : null;
  const cookieLang = cookieStore?.get?.("axiomid-language")?.value;
  if (isSupportedLang(cookieLang)) {
    return cookieLang;
  }

  const headersList = await headers();
  const acceptLang = (headersList.get("accept-language") || "").toLowerCase();
  if (acceptLang.startsWith("ar")) return "ar";
  if (acceptLang.startsWith("zh")) return "zh";
  if (acceptLang.startsWith("hi")) return "hi";
  return "en";
}

export async function generateMetadata(): Promise<Metadata> {
  const lang = await resolveServerLanguage();
  const t = (key: string) => getTranslation(lang, key);

  return {
    title: t("aura_os_title"),
    description: t("aura_os_desc"),
  };
}

const LABEL_KEYS = [
  "notes",
  "code",
  "files",
  "assistant",
  "camera",
  "trading",
  "agency",
  "stayx",
  "settings",
  "soon",
] as const;

export default async function Home() {
  const lang = await resolveServerLanguage();
  const t = (key: string) => getTranslation(lang, key);

  const labels = Object.fromEntries(LABEL_KEYS.map((k) => [k, t(`desktop_${k}`)]));

  return (
    <AuraWindowProvider>
      <main className="relative h-[100dvh] w-screen overflow-hidden bg-[#040814]" id="main-content" role="main">
        {/* Ambient theme-reactive canvas + constellation orbs + micro-grid */}
        <DesktopCanvas />

        {/* Top status bar */}
        <StatusBar />

        {/* Desktop icon grid — scrollable 3/4-col Springboard on mobile, column grid on desktop */}
        <div
          data-testid="desktop-icons-container"
          className="absolute inset-x-0 top-[84px] bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-10 overflow-y-auto px-3 pb-6 md:inset-x-auto md:bottom-auto md:start-6 md:top-14 md:overflow-visible md:px-0 md:pb-0"
        >
          <DesktopIcons labels={labels} />
        </div>

        {/* Taskbar */}
        <DesktopTaskbar />

        <DesktopWindowManager />

        <SecurityCenter />

        <BrandStrip />

        <WallpaperMenu />
      </main>
    </AuraWindowProvider>
  );
}
