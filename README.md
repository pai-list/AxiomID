<div align="center">
  <img src="./public/axiomid-banner-v2.jpg" alt="AxiomID Banner: Human Sovereign and AI Agent" width="100%" />
</div>

<h1 align="center">AxiomID — AuraOS Sovereign AI Desktop &amp; OpenIdentity Hub</h1>

<p align="center">
  <em>Sovereign human-backed identity, AuraOS desktop shell, W3C DIDs, and Pi Network agent rails for the PAI Universe.</em>
</p>

<p align="center">
  <a href="https://www.axiomid.app"><b>Live App</b></a> ·
  <a href="https://www.axiomid.app/docs"><b>Documentation</b></a> ·
  <a href="https://www.axiomid.app/passport/demo"><b>Demo Passport</b></a> ·
  <a href="https://www.axiomid.app/leaderboard"><b>Leaderboard</b></a> ·
  <a href="https://www.axiomid.app/llms.txt"><b>llms.txt</b></a> ·
  <a href="https://github.com/pai-list/AxiomID"><b>GitHub</b></a>
</p>

<p align="center">
  <a href="https://github.com/pai-list/AxiomID/actions"><img src="https://img.shields.io/github/actions/workflow/status/pai-list/AxiomID/ci.yml?branch=main&label=CI&style=flat-square" alt="CI" /></a>
  <img src="https://img.shields.io/badge/Next.js-16-black?style=flat-square" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square" alt="TypeScript Strict" />
  <img src="https://img.shields.io/badge/i18n-EN%20%7C%20AR%20%7C%20ZH%20%7C%20HI-06b6d4?style=flat-square" alt="Quad-lingual i18n" />
  <img src="https://img.shields.io/badge/SOUL%20Protocol-Muraqabah-10b981?style=flat-square" alt="SOUL Protocol" />
</p>

---

**AxiomID** (`https://www.axiomid.app`, with apex `https://axiomid.app` redirecting via `308`) is the primary web application, **AuraOS** desktop environment, and reference OpenIdentity/DID implementation for the **PAI Universe** (`pai-list`).

## Protocol & Architecture Landscape

| Layer / Spec | Purpose | Repository / Surface |
|---|---|---|
| **OpenIdentity** | Portable AI agent identity manifest & `did:axiom` spec | [`docs/openidentity/`](./docs/openidentity/) · [`pai-list/openidentity.md`](https://github.com/pai-list/openidentity.md) |
| **AuraOS Desktop (`/`)** | Quad-lingual (`en`, `ar`, `zh`, `hi`) browser shell with themes, native windows, and cyber defense center | [`src/components/os/`](./src/components/os/) |
| **W3C DID / KYA / VCs** | Ed25519 deterministic keys, Pi KYC human anchoring, verifiable credentials, TrustChain | [`src/lib/`](./src/lib/) · [`/api/did-document`](./src/app/api/did-document/route.ts) |
| **MCP & Agent Discovery** | `/.well-known/agent-card.json`, `/.well-known/openidentity`, `/llms.txt`, `/agent.json`, `/mcp.json` | [`src/app/.well-known/`](./src/app/.well-known/) · [`public/.well-known/`](./public/.well-known/) |

## AuraOS Desktop Capabilities

- **5 Procedural Canvas Themes (`src/lib/wallpapers.ts`)**: `aurora`, `deep-space`, `neon-grid`, `ocean`, and `axiom-void`, complete with reactive ambient orbs, constellation particle links, right-click/`Shift+F10` wallpaper picker, and a top frosted `StatusBar` theme switcher pill.
- **Instant Frame-0 SSR Splash & Single Unified Loading Screen (`src/app/layout.tsx`, `src/components/pwa/SovereignSplash.tsx`, `src/app/loading.tsx`)**: Inline Frame-0 SSR `#aura-ssr-splash` hands off seamlessly to the interactive Canvas particle-logo `SovereignSplash` running parallel real readiness probes (`/api/healthz`, DOM ready, `/mcp.json`) with instant Skip, `prefers-reduced-motion` static particle rendering, `?splash=1` replay, and a single unified Aura OS loading route (legacy route skeletons removed in `#564`).
- **Unified macOS Sequoia + Split-View Window Manager (`AuraWindowProvider.tsx`, `AuraAppWindow.tsx`, `aura-apps.ts`)**:
  - **3 Native OS Modals**: `AI Notes` (`/memory` + local bitemporal 7-layer notes), `AI Camera` (`/camera` & `https://camera.axiomid.app` via [`AiCameraStudioPanel.tsx`](./src/components/os/AiCameraStudioPanel.tsx) & [`camera-filters.ts`](./src/components/os/camera-filters.ts) — live WebRTC capture with **24 real-time filters** across 6 quad-lingual categories, live color swatches, intensity & fine-tune sliders, 4 aspect ratios baked into PNG export, rule-of-thirds grid, Hold-to-Compare Original, pinned favorites, front/rear lens flip, upload fallback, and Chrome/Safari/Pi Browser permission recovery guidance), and `Subdomains` (searchable, categorized directory of **26 live `*.axiomid.app` portals**).
  - **6 `?embed=aura` In-OS Iframe Windows**: `PAI Gspace`, `PAI Skills`, `MCP Gateway`, `Settings` (`/dashboard/settings?embed=aura`), `AI Trading` (`/trade` — live Bybit V5 Edge `fra1` desk with 8 Spot pairs, 60 klines, 12-level orderbook, linear funding/OI, live OKX `PI-USDT`, and official `bybit-exchange/trading-mcp` config), and `AI Agency` (`https://agency.axiomid.app/`), with `Cmd/Ctrl+Click` preserved for new-tab opening.
  - **macOS & Split-View Chrome**: Red/Yellow/Green traffic-light controls (Close unmount, Minimize via CSS `hidden` preserving iframe state while releasing `AI Camera` hardware tracks, green-button tile popover, Maximize), `Split Left (50%)`, `Split Right (50%)`, `Reload`, `Open in new tab (↗)`, transparent unfocused/drag iframe shield, and safe viewport bounds (`top-11 bottom-16`) below `StatusBar`/`Cyber Ops` and above `DesktopTaskbar`.
  - **Mobile-First Responsive UX**: 4-column scrollable Springboard icon grid on `< 768px`, zero-overflow mobile Dock & `StatusBar`, and full-screen safe-area touch windows.
  - **`useAuraEmbedMode` (`src/hooks/useAuraEmbedMode.ts`)**: Hides duplicate navbars when `?embed=aura` or embedded in an iframe, syncs `EN/AR/ZH/HI` via `AURA_LANG_CHANGE`, and supports `AURA_OPEN_APP` `postMessage` navigation.
- **12 Live Desktop Apps (`mcp-apps-catalog.ts`, `SubdomainIcons.tsx`, `SkillsMcpStudioPanel.tsx`)**: Unified macOS Sequoia liquid-glass squircle SVG icons across all 12 desktop apps (`PAI Gspace`, `AI Notes`, `PAI Skills`, `MCP Gateway`, `Subdomains`, `Settings`, `AI Code Editor` / `harness.axiomid.app`, `AI File Manager` / `/llms.txt`, quad-lingual passwordless `PAI Agent` / `pai.axiomid.app`, `AI Camera`, `AI Trading`, and `AI Agency`), filterable desktop grid (`All (12)`, `AI & Apps`, `Protocol`, `Workspace`, `Identity`) with live category counts, and MCP Studio & Edge Health tabs.
- **Live 17-Check Cyber Ops Security Center (`SecurityCenter.tsx`)**: Real 4-team live security audit (`Red Team`, `Black Hat`, `Blue Team`, `Red Hat`) executing real HTTP/header/manifest/P0-auth/`localStorage` probes with `AbortController` timeouts, localized summary bar, Copy JSON report, and zero mock data.

## Pi Network Mainnet, Identity, Security & Protocol Capabilities

- **Pi SDK v2 & Mainnet Payment Resilience**: Unified [`src/lib/pi-sdk.ts`](./src/lib/pi-sdk.ts), [`src/lib/pi-native-features.ts`](./src/lib/pi-native-features.ts), [`src/hooks/usePiConnection.ts`](./src/hooks/usePiConnection.ts), and [`src/lib/pimatic.ts`](./src/lib/pimatic.ts) for incomplete-payment recovery alongside `Pi.Ads` (`isAdReady`) ad-supported free tier support ([`/api/pi/ads/`](./src/app/api/pi/ads/)).
- **Canonical `did:axiom:pi:<uid>` & PiVerify KYA Bridge**: [`src/lib/pi-signin.ts`](./src/lib/pi-signin.ts) and [`/api/pi/piverify/`](./src/app/api/pi/piverify/) issue verifiable KYA passports for both Pi Browser sessions and external PiVerify delegates, paired with PiNet & `.pi` domain readiness ([`/api/pi/pinet/`](./src/app/api/pi/pinet/)).
- **Soroban Protocol 28 Batch Anchoring & Pi DataLab Evals**: [`src/lib/stellar-anchoring.ts`](./src/lib/stellar-anchoring.ts) batches agent identities and escrow commitments on Stellar/Soroban, while [`src/lib/pi-datalab.ts`](./src/lib/pi-datalab.ts), [`/api/pi/datalab/`](./src/app/api/pi/datalab/), and [`/api/evals/route.ts`](./src/app/api/evals/route.ts) route agent truth-check evals to KYA-verified Pioneers.
- **Official Pi Developers MCP Interop**: `/mcp.json` and [`SkillsMcpStudioPanel.tsx`](./src/components/os/SkillsMcpStudioPanel.tsx) document OAuth 2.1 PKCE compatibility with `https://developers.minepi.com/mcp`.
- **P0 Security Hardening & Linear-Time AST Guard**: Authenticated ownership checks across signing, checkout, anchor, and sandbox routes, plus linear-time comment/string stripping (`stripCommentsAndStringsLinear`) in [`src/lib/sandbox/ast-scanner.ts`](./src/lib/sandbox/ast-scanner.ts).
- **Pi Desktop SoloHost Companion**: Self-hosted deployment template lives in the sibling `pai-list/PiWorker` repository (`solohost/docker-compose.yml`) to pair local agent runtimes with AxiomID identity.

## App Router Pages & Endpoints (Verified on Disk)

The repository currently contains **38 Next.js App Router pages** (`src/app/**/page.tsx`) and **96 route handlers** (`src/app/**/route.ts`), with 100% quad-lingual parity (**725 keys** each across `en.json`, `ar.json`, `zh.json`, and `hi.json`):

### Key Pages

| Route | Purpose |
|---|---|
| `/` | AuraOS Sovereign AI Desktop (`en` / `ar` / `zh` / `hi`) with 12 liquid-glass icons & 17-check Cyber Ops |
| `/trade` | Live Bybit V5 Trading Desk (unified on [`trade.axiomid.app`](https://trade.axiomid.app), apex/www `/trade` redirects `308`; Edge `fra1`, 8 Spot pairs, klines, orderbook, OKX `PI-USDT`, `bybit-exchange/trading-mcp`) |
| `/camera` · `/harness` · `/memory` | Standalone views for 24-Filter AI Camera Studio (unified on [`camera.axiomid.app`](https://camera.axiomid.app), apex/www `/camera` redirects `308`), Harness Forge Terminal, and 7-Layer AI Notes |
| `/claim` · `/onboarding` | Identity claim and 4-step Pi KYC onboarding flows |
| `/dashboard` · `/dashboard/settings` · `/dashboard/marketplace` | Authenticated control center, VC settings, and skills marketplace |
| `/passport/[slug]` · `/agent/[username]` | Public verifiable passport and agent profiles |
| `/explorer` · `/leaderboard` | Agent identity directory and XP leaderboard |
| `/plans` · `/pricing` · `/status` · `/diagnostics` · `/docs` | Compute tiers, system telemetry diagnostics, and documentation |
| `/pai/*` · `/about` · `/privacy` · `/terms` · `/offline` | PAI micro-pages, legal pages, and PWA offline shell |

### Discovery, `.well-known`, and API Routes

| Endpoint | Source | Purpose |
|---|---|---|
| `/.well-known/openidentity` | `src/app/.well-known/openidentity/route.ts` | Dynamic OpenIdentity manifest endpoint |
| `/.well-known/agent-card.json` | `src/app/.well-known/agent-card.json/route.ts` | Google A2A AgentCard descriptor (DB-backed dynamic directory; static fallbacks live at `/agent.json` & `public/.well-known/{agents,llm,pai,security}.txt`) |
| `/.well-known/did.json` · `/.well-known/jwks.json` | `src/app/.well-known/{did.json,jwks.json}/` | W3C DID document & JSON Web Key Set |
| `/.well-known/oauth-authorization-server` · `oauth-protected-resource` | `src/app/.well-known/oauth-*/` | OAuth 2.1 / MCP protected resource metadata |
| `/llms.txt` · `/agent.json` · `/agentic.txt` · `/mcp.json` · `/auth.md` | `src/app/*/route.ts` | Machine-readable AI agent & MCP discovery descriptors |
| `/api/auth/*` · `/api/pi/*` · `/api/spend-request/*` | `src/app/api/` | Pi Browser auth, KYA verification, payments, and spend requests |
| `/api/passport/*` · `/api/agent/*` · `/api/agents/*` | `src/app/api/` | Passport publishing, agent activation, signing, and fleet listing |
| `/api/skills/*` · `/api/stamp/*` · `/api/vault/stake` · `/api/stellar/anchor` | `src/app/api/` | Skills registry, social stamps, vault staking, and Stellar memo anchoring |
| `/api/telemetry` · `/api/diagnostics/*` · `/api/sandbox/*` · `/api/health` · `/api/sync` · `/api/telegram` · `/api/voice` | `src/app/api/` | Global Workspace telemetry, error diagnostics, sandbox execution, sync, and integrations |

## Tech Stack (from `package.json` & `backend/`)

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 16 · React 19 · Framer Motion 12 · Tailwind CSS 4 |
| **Backend & Edge** | Vercel Serverless (`axiomid-app` under team `axiom-id`) · Cloudflare Worker ([`backend/`](./backend/)) |
| **Databases & State** | PostgreSQL via Prisma 6 (`prisma/`) · Cloudflare D1 (`DB`, `TRUTH_DB`) · Upstash Redis · TanStack Query v5 |
| **Storage & AI** | Cloudflare KV (`CACHE_KV`) · Vectorize · Workers AI (`@cf/meta/llama-3.1-8b-instruct-fp8`, `@cf/baai/bge-base-en-v1.5`) · Vercel Blob |
| **Auth & Crypto** | Pi Network SDK · Ed25519 keys · `did:axiom` W3C DID · scoped AIP tokens |
| **Testing** | **213** Jest unit/component test files in `src/__tests__/` · **14** Playwright E2E files in `e2e/` |

## Workspace Packages & Companion Worker

- **`packages/`**: `alphapi`, `crypto`, `did-integrity-guard`, `identity-did`, `iqra-policy-agent`, `llm-registry`, `pai-agent-app-models`, `pai-drv`, `reputation`, `sdk`, `sim-loop`.
- **`backend/`**: Standalone Cloudflare Worker (`wrangler.toml`: `axiomid-backend`, Durable Objects `PresenceDO` & `AgentStateDO`, D1 migrations, Truth RAG route `src/routes/truth-rag.ts`, MCP server `src/mcp/`, email router `src/workers/agent-email-router.ts`).

## Quick Start

```bash
git clone https://github.com/pai-list/AxiomID.git
cd AxiomID
npm install
cp .env.example .env.local
# Populate DATABASE_URL, PI_API_KEY, SOVEREIGN_KEY_SALT, and auth secrets
npx prisma migrate deploy && npx prisma generate
npm run dev
```

### Verification Commands

```bash
npm run lint        # ESLint across repository
npm run type-check  # tsc --noEmit
npm test            # Jest unit & component test suites (src/__tests__/)
```

### Backend Worker (`backend/`)

```bash
cd backend && npm install
npx wrangler d1 execute axiomid-edge --remote --file=./migrations/0001_init.sql
npx wrangler deploy
```

## Contributing & License

- See [`CONTRIBUTING.md`](./CONTRIBUTING.md) and [`AGENTS.md`](./AGENTS.md) for SOUL Protocol rules and IQRA commit chronicle formatting.
- **Application code**: Proprietary — All Rights Reserved © 2026 Mohamed Abdelaziz. See [`LICENSE`](./LICENSE).
- **`packages/crypto` and `packages/sdk`**: MIT licensed (see [`packages/crypto/LICENSE`](./packages/crypto/LICENSE) and [`packages/sdk/LICENSE`](./packages/sdk/LICENSE)).

<div align="center">
  <b>Built by <a href="https://github.com/Moeabdelaziz007">Mohamed Abdelaziz</a> under <a href="https://github.com/pai-list">PAI Universe (pai-list)</a></b>
</div>
