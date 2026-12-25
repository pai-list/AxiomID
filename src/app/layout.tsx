import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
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
import type { Language } from "./context/language-context";

const SUPPORTED_LANGUAGES: readonly Language[] = ["en", "ar", "zh", "hi"];

function detectInitialLanguage(cookieValue: string | undefined, acceptLang: string): Language {
  if (cookieValue && (SUPPORTED_LANGUAGES as readonly string[]).includes(cookieValue)) {
    return cookieValue as Language;
  }
  const normalized = acceptLang.toLowerCase();
  const primaryTags = normalized.split(",").map((part) => part.trim().split(";")[0].split("-")[0]);
  for (const tag of primaryTags) {
    if ((SUPPORTED_LANGUAGES as readonly string[]).includes(tag)) {
      return tag as Language;
    }
  }
  return "en";
}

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
  // Detect language from persisted cookie first, then Accept-Language header to prevent SSR hydration mismatch & RTL FOUC
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  const lang = detectInitialLanguage(
    cookieStore.get("axiomid-language")?.value,
    headerList.get("accept-language") || "",
  );
  const dir = lang === "ar" ? "rtl" : "ltr";

  return (
    <html lang={lang} dir={dir} className="scroll-smooth" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen overflow-x-hidden`}
      >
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
        <Providers initialLanguage={lang}>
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
