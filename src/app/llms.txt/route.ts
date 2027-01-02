export const dynamic = "force-static";

export function GET() {
  return new Response(
    `# axiomid.app (Aura OS — Sovereign AI Desktop & Human Authorization Protocol)

> Summary: PAI Universe hub. Full Aura OS desktop, decentralized human-AI identity verification, skills registry, 7-layer memory engine, and protocol mirror.

## Core Surfaces & Agent Discovery
- / — Aura OS Sovereign AI Desktop (quad-lingual EN/AR/ZH/HI + Cyber Defense Center)
- /onboarding — 4-Step Sovereign Key & Pi KYC Onboarding Wizard
- /plans — Aura OS compute tiers (P1/P2/P3)
- /harness — Aura OS Harness Forge Terminal (/harness)
- /memory — Aura OS 7-Layer AI Notes & WikiGraph Memory (/memory)
- /camera — Aura OS AI Camera & Nano Banana Cam Studio (/camera)
- /alpha-travel — Alpha Travel & StayX Live Google Flights (fli MCP), Hotels & AI Concierge (/alpha-travel, /stayx)
- /dashboard — Control Center & Agent Fleet Management
- /claim — Claim Sovereign Identity
- /passport/{username} — Public Sovereign Passport & Verifiable Credentials
- /agent.json — structured capability manifest (JSON)
- /agentic.txt — agent instructions (markdown)
- /mcp.json — MCP server discovery (JSON)
- /spec.ppp — 3-section PPP wire format sample (ppp.axiomid.app)

## Live Ecosystem Subdomains (*.axiomid.app — 26 Active Nodes)
- https://gspace.axiomid.app — Global Workspace Interpretability & Live Telemetry
- https://harness.axiomid.app — Harness Forge, Eval Suites & Verification Gates
- https://memory.axiomid.app — 7-Layer Vector & WikiGraph Memory Engine
- https://docs.axiomid.app — PAI Protocol Documentation & Architecture Specs
- https://skills.axiomid.app — Pi Agentic Skills Registry & x402 Manifests
- https://mcp.axiomid.app — Model Context Protocol Gateway (Al-Mizan Router)
- https://earn.axiomid.app — Autonomous Machine-Labor Bounties (Pi Escrow)
- https://learn.axiomid.app — PAI Protocol Academy & Interactive Tracks
- https://openid.axiomid.app — Sovereign AI Passport & W3C DID Schema
- https://aip.axiomid.app — Axiom Identity Protocol Zero-Key Token Vault
- https://ppp.axiomid.app — Plug-and-Play Universal Agent Wire Connector
- https://auth.axiomid.app — Pi Network OAuth2 & DID Issuer
- https://node.axiomid.app — Sovereign Agent Node Registry & Peers
- https://signaling.axiomid.app — Agent Discovery Protocol WebRTC Signaling Relay
- https://agdp.axiomid.app — Agentic GDP & Autonomous Commerce Engine
- https://mail.axiomid.app — Cloudflare Agentic Email Routing Backbone
- https://piverify.axiomid.app — Human-Backed Pi KYC Sybil Resistance Oracle
- https://index.axiomid.app — Central Protocol Directory & Sitemap
- https://pai.axiomid.app — PAI Agent (AuraOS Sovereign AI Assistant)
- https://reset.axiomid.app — Axiom RESET Business Operating System (0% Commission, 100% Control)
- https://site.axiomid.app — PAI Universe Public Landing & Portal
- https://agency.axiomid.app — Axiom Web SaaS & Autonomous Studio Portal
- https://trade.axiomid.app — AlphaQuanTopology Quantum Trading Telemetry Dashboard
- https://travel.axiomid.app — Alpha Travel Live Google Flights (fli MCP), Hotels & AI Concierge (-> https://axiomid.app/alpha-travel)
- https://card.axiomid.app — Amrikyy AI Digital Identity & Interactive Card
- https://camera.axiomid.app — AI Camera & Nano Banana Cam WebRTC Studio

## API & Protocol Endpoints
- GET /api/telemetry — Aura OS Global Workspace (GWT) live edge telemetry
- GET /api/alpha-travel/live — Alpha Travel & StayX live Google Flights (fli MCP) + Xotelo hotel rates
- POST /api/alpha-travel/mcp — Streamable HTTP Google Flights MCP Server (search_flights, search_dates, find_airports, get_flight_booking_link)
- GET /api/passport/{username} — Public passport data
- GET /api/passport/demo — Demo passport
- GET /api/leaderboard — Top users ranked by XP
- GET /api/did-document — W3C DID document (/.well-known/did.json)
- POST /api/agent/activate — Authenticated agent activation (KYC / entitlement guarded)
- POST /api/sync — Authenticated D1-to-PostgreSQL data sync
- GET /api/daily-review — Cron-guarded daily operational review
- POST /v1/memory/recall — memory RECALL endpoint
- POST /v1/memory/store — memory STORE endpoint
- GET /v1/bounties — earn bounties
- GET /heartbeat.md — 10-min liveness pulse sample
- GET /skill.md — machine-labor submission spec
`,
    { headers: { "Content-Type": "text/plain; charset=utf-8" } },
  );
}
