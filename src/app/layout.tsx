import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Toaster } from "sonner";
import InstallPWA from "@/components/pwa/InstallPWA";
import SovereignSplash from "@/components/pwa/SovereignSplash";
import { FontLoader } from "@/components/FontLoader";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Providers } from "./providers";

/** Escape HTML special characters in JSON-LD structured data. */
function escapeJsonLd(json: string): string {
  return json
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// Preload fonts for better performance
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
  weight: ["300", "400", "500"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  userScalable: true,
};

export const metadata: Metadata = {
  title: {
    default: "AxiomID - The Human Authorization Protocol",
    template: "%s | AxiomID"
  },
  description: "Prove human intent behind AI actions with decentralized identity verification. Create your sovereign AI passport with Pi Network. Built by Mohamed Abdelaziz.",
  keywords: [
    "decentralized identity",
    "human verification",
    "AI authorization",
    "blockchain identity",
    "sybil resistance",
    "trust score",
    "web3 identity",
    "Pi Network",
    "sovereign passport",
    "DID",
    "verifiable credentials",
    "agent governance",
    "AI identity",
    "digital identity",
    "self-sovereign identity"
  ],
  authors: [{ name: "Mohamed Abdelaziz", url: "https://github.com/Moeabdelaziz007" }],
  creator: "Mohamed Abdelaziz",
  publisher: "AxiomID",
  icons: {
    icon: [
      { url: '/icon-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512x512.png', sizes: '512x512', type: 'image/png' },
      { url: '/favicon.ico', sizes: '48x48', type: 'image/x-icon' },
    ],
    apple: '/icon-192x192.png',
  },
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL('https://axiomid.app'),
  alternates: {
    canonical: '/',
    languages: {
      'en': '/',
      'ar': '/',
    },
  },
  openGraph: {
    title: "AxiomID - The Human Authorization Protocol",
    description: "Prove human intent behind AI actions with decentralized identity verification. Create your sovereign AI passport with Pi Network.",
    url: 'https://axiomid.app',
    siteName: 'AxiomID',
    images: [
      {
        url: '/api/og?title=AxiomID%20%E2%80%94%20The%20Human%20Authorization%20Protocol&domain=axiomid.app',
        width: 1200,
        height: 630,
        alt: 'AxiomID - Human Authorization Protocol for AI Agents',
      },
      {
        url: '/axiomid-banner.jpg',
        width: 1200,
        height: 630,
        alt: 'AxiomID - Human Authorization Protocol for AI Agents',
      },
    ],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: "AxiomID - The Human Authorization Protocol",
    description: "Prove human intent behind AI actions with decentralized identity verification. Create your sovereign AI passport with Pi Network.",
    images: ['/axiomid-banner.jpg'],
    creator: '@Moeabdelaziz007',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  manifest: '/manifest.webmanifest',
  verification: process.env.GOOGLE_SITE_VERIFICATION
    ? { google: process.env.GOOGLE_SITE_VERIFICATION }
    : undefined,
  other: {
    'apple-mobile-web-app-capable': 'yes',
    'apple-mobile-web-app-status-bar-style': 'black-translucent',
    'apple-mobile-web-app-title': 'AxiomID',
    'mobile-web-app-capable': 'yes',
    'virtual-protocol-site-verification': '02985324a1093a757f83d0d6ea4f33b5',
  },
};

/**
 * Render the application's root HTML layout with global context providers.
 *
 * @returns The application root element.
 */
export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Detect language from Accept-Language header to prevent FOUC on RTL
  const headerList = await headers();
  const acceptLang = headerList.get("accept-language") || "";
  const isArabic = acceptLang.toLowerCase().startsWith("ar") || 
    acceptLang.toLowerCase().includes("ar,");
  const lang = isArabic ? "ar" : "en";
  const dir = isArabic ? "rtl" : "ltr";

  return (
    <html lang={lang} dir={dir} className="scroll-smooth">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen overflow-x-hidden`}
      >
        {/* Frame-0 instant SSR boot screen: paints on Byte 1 of HTML before any JS bundle downloads.
            Hidden synchronously if already shown this session (unless ?splash is present),
            and handed off seamlessly to SovereignSplash once React hydrates. */}
        <div
          id="aura-ssr-splash"
          aria-hidden="true"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9998,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "16px 24px 36px",
            background: "#10131a",
            color: "#fafafa",
            fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
            overflow: "hidden",
            userSelect: "none",
          }}
        >
          <div
            style={{
              position: "fixed",
              inset: 0,
              pointerEvents: "none",
              background:
                "radial-gradient(circle at 38% 38%, rgba(6,182,212,0.14), transparent 46%), radial-gradient(circle at 64% 52%, rgba(99,102,241,0.13), transparent 48%)",
            }}
          />
          <div
            style={{
              position: "fixed",
              inset: 0,
              pointerEvents: "none",
              backgroundImage:
                "linear-gradient(to right, rgba(66,71,84,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(66,71,84,0.14) 1px, transparent 1px)",
              backgroundSize: "44px 44px",
              WebkitMaskImage:
                "radial-gradient(ellipse 75% 70% at 50% 45%, #000 35%, transparent 100%)",
              maskImage:
                "radial-gradient(ellipse 75% 70% at 50% 45%, #000 35%, transparent 100%)",
            }}
          />
          <div style={{ position: "relative", zIndex: 2, display: "flex", width: "100%", alignItems: "center", gap: 10 }}>
            <span
              style={{
                width: 28,
                height: 28,
                borderRadius: 8,
                border: "1px solid rgba(34,211,238,0.5)",
                background: "rgba(6,182,212,0.15)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#67e8f9",
                fontSize: 12,
                fontWeight: 700,
                boxShadow: "0 0 16px rgba(34,211,238,0.28)",
              }}
            >
              ◉
            </span>
            <span style={{ fontSize: 14, fontWeight: 600, letterSpacing: "-0.01em" }}>Aura OS</span>
            <span
              style={{
                fontSize: 10,
                fontWeight: 600,
                letterSpacing: "0.08em",
                color: "#fbbf24",
                background: "rgba(251,191,36,0.12)",
                border: "1px solid rgba(251,191,36,0.35)",
                borderRadius: 999,
                padding: "2px 8px",
              }}
            >
              BOOTING
            </span>
          </div>
          <div style={{ position: "relative", zIndex: 2, display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}>
            <div style={{ position: "relative", width: 108, height: 108, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ position: "absolute", inset: 0, transform: "rotate(10deg)", borderRadius: 26, border: "3px solid rgba(209,213,219,0.78)" }} />
              <div style={{ position: "relative", width: 96, height: 96, borderRadius: 22, border: "3px solid #ffffff", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 0 36px rgba(34,211,238,0.22)" }}>
                <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2.5L20 6v6c0 5-3.4 8.2-8 9.7C7.4 20.2 4 17 4 12V6l8-3.5z" />
                  <path d="M8.7 12.2l2.3 2.5 4.4-4.7" />
                </svg>
              </div>
            </div>
            <div style={{ fontSize: "clamp(28px, 6.8vw, 56px)", fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1 }}>
              AxiomID.app
            </div>
          </div>
          <div style={{ position: "relative", zIndex: 2, display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
            <div style={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 11, letterSpacing: "0.24em", color: "#9ca3af", textTransform: "uppercase" }}>
              AURAOS · SOVEREIGN AGENT OS
            </div>
            <div style={{ width: 160, height: 2, borderRadius: 999, background: "#1f2430", overflow: "hidden" }}>
              <div style={{ width: "35%", height: "100%", borderRadius: 999, background: "#22d3ee", boxShadow: "0 0 10px rgba(34,211,238,0.7)" }} />
            </div>
          </div>
        </div>
        <noscript>
          <style>{`#aura-ssr-splash{display:none!important}`}</style>
        </noscript>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var s=new URLSearchParams(location.search).has('splash');if(!s&&sessionStorage.getItem('axiom_splash_shown')==='true'){var el=document.getElementById('aura-ssr-splash');if(el)el.style.display='none';}}catch(e){}})();",
          }}
        />
        {/* Meticulous session recorder — must be the first script to load so it
            can instrument fetch/XHR before any other code runs.
            Native <script> tag (not next/script) — no defer/async per Meticulous docs.
            Active in dev + Vercel preview only. */}
        {(process.env.NODE_ENV === "development" || process.env.VERCEL_ENV === "preview") && (
          <Script
            src="https://snippet.meticulous.ai/v1/meticulous.js"
            data-recording-token="vLG050AH1euDRiGTNmjgufmEM5grQe7SkNzEiGvl"
            data-is-production-environment="false"
            strategy="beforeInteractive"
          />
        )}
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        {/* Pi SDK loaded dynamically by loadPiSdk() in pi-sdk.ts — avoids overriding native Pi in Pi Browser */}
        <Script src="/register-sw.js" strategy="afterInteractive" />
        <Providers>
          <SovereignSplash />
          <FontLoader />
          <ErrorBoundary>{children}</ErrorBoundary>
        </Providers>
        <Analytics />
        <SpeedInsights />
         <Toaster
           theme="dark"
           position="bottom-right"
           offset={{ bottom: 80, right: 16 }}
           toastOptions={{
             style: {
               background: "rgba(255,255,255,0.05)",
               border: "1px solid rgba(255,255,255,0.1)",
               backdropFilter: "blur(12px)",
               color: "#fafafa",
               fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
               fontSize: "0.8rem",
             },
           }}
         />
          <InstallPWA />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: escapeJsonLd(JSON.stringify({
                "@context": "https://schema.org",
                "@type": "WebApplication",
                "name": "AxiomID",
                "url": "https://axiomid.app",
                "description": "Prove human intent behind AI actions with decentralized identity verification. Create your sovereign AI passport with Pi Network.",
                "applicationCategory": "IdentityApplication",
                "category": "Identity & Verification",
                "operatingSystem": "Web",
                "inLanguage": ["en", "ar", "zh", "hi"],
                "isAccessibleForFree": true,
                "offers": {
                  "@type": "AggregateOffer",
                  "priceCurrency": "PI",
                  "lowPrice": "0",
                  "highPrice": "100",
                  "offerCount": 4,
                  "offers": [
                    { "@type": "Offer", "name": "Visitor", "price": "0", "priceCurrency": "PI", "description": "Limited read-only access" },
                    { "@type": "Offer", "name": "Citizen", "price": "0", "priceCurrency": "PI", "description": "Social stamps and basic agent access (100 XP)" },
                    { "@type": "Offer", "name": "Validator", "price": "25", "priceCurrency": "PI", "description": "Agent delegation and marketplace install (500 XP)" },
                    { "@type": "Offer", "name": "Sovereign", "price": "100", "priceCurrency": "PI", "description": "Full trust, vault staking, vouching power (1000 XP)" }
                  ]
                },
                "creator": {
                  "@type": "Person",
                  "name": "Mohamed Abdelaziz",
                  "url": "https://github.com/Moeabdelaziz007"
                },
"publisher": {
  "@type": "Organization",
  "name": "AxiomID",
  "url": "https://axiomid.app",
  "logo": {
    "@type": "ImageObject",
    "url": "https://axiomid.app/axiomid-logo.svg",
    "width": 512,
    "height": 512
  }
},
                "sameAs": [
                  "https://github.com/Moeabdelaziz007/AxiomID",
                  "https://minepi.com"
                ],
                "featureList": [
                  "Decentralized Identity (DID)",
                  "Sovereign Passports",
                  "Trust Score Verification",
                  "AI Agent Governance",
                  "Pi Network Authentication",
                  "Verifiable Credentials"
                ]
              })),
            }}
          />
       </body>
     </html>

  );
}
