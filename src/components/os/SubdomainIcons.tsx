"use client";

import { memo, type ReactNode } from "react";

export type GradientPair = readonly [string, string];

export type IconScope = "desktop" | "window" | "explorer" | "taskbar" | "preview";

export const APP_GRADIENTS: Record<string, GradientPair> = {
  agents: ["#06b6d4", "#3b82f6"],
  notes: ["#a855f7", "#ec4899"],
  memory: ["#a855f7", "#ec4899"],
  terminal: ["#06b6d4", "#8b5cf6"],
  harness: ["#06b6d4", "#8b5cf6"],
  gspace: ["#22d3ee", "#6366f1"],
  skills: ["#10b981", "#22d3ee"],
  mcp: ["#8b5cf6", "#06b6d4"],
  earn: ["#fbbf24", "#f97316"],
  learn: ["#38bdf8", "#10b981"],
  subdomains: ["#38bdf8", "#a855f7"],
  index: ["#38bdf8", "#a855f7"],
  settings: ["#06b6d4", "#10b981"],
  code: ["#10b981", "#06b6d4"],
  files: ["#f59e0b", "#ef4444"],
  automation: ["#a855f7", "#06b6d4"],
  ppp: ["#06b6d4", "#14b8a6"],
  autopilot: ["#10b981", "#3b82f6"],
  agdp: ["#10b981", "#fbbf24"],
  assistant: ["#0ea5e9", "#10b981"],
  eve: ["#0ea5e9", "#10b981"],
  camera: ["#facc15", "#f59e0b"],
  trading: ["#10b981", "#8b5cf6"],
  axiom_reset: ["#0A84FF", "#00C4B4"],
  reset: ["#0A84FF", "#00C4B4"],
  docs: ["#0ea5e9", "#6366f1"],
  openid: ["#34d399", "#059669"],
  aip: ["#f43f5e", "#f59e0b"],
  auth: ["#60a5fa", "#3b82f6"],
  piverify: ["#f59e0b", "#ec4899"],
  node: ["#818cf8", "#22d3ee"],
  signaling: ["#38bdf8", "#f43f5e"],
  mail: ["#ec4899", "#8b5cf6"],
  site: ["#22d3ee", "#10b981"],
  agency: ["#6366f1", "#ec4899"],
  trade: ["#10b981", "#8b5cf6"],
  travel: ["#0ea5e9", "#fbbf24"],
  stayx: ["#f43f5e", "#f59e0b"],
  card: ["#f43f5e", "#38bdf8"],
};

function renderVectorPaths(id: string, gradRef: string): ReactNode {
  switch (id) {
    case "agents":
      return (
        <>
          <circle cx="12" cy="8" r="3" stroke={gradRef} strokeWidth="1.9" fill={gradRef} fillOpacity="0.18" />
          <path
            d="M12 11v4m0 0l-3 3m3-3l3 3M6 8a6 6 0 0112 0"
            stroke={gradRef}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="6" cy="18" r="1.9" fill={gradRef} opacity="0.75" />
          <circle cx="18" cy="18" r="1.9" fill={gradRef} opacity="0.75" />
        </>
      );

    case "gspace":
      return (
        <>
          <circle cx="12" cy="12" r="8.5" stroke={gradRef} strokeWidth="1.75" fill={gradRef} fillOpacity="0.14" />
          <ellipse cx="12" cy="12" rx="8.5" ry="3.4" transform="rotate(-24 12 12)" stroke={gradRef} strokeWidth="1.5" />
          <ellipse cx="12" cy="12" rx="3.4" ry="8.5" transform="rotate(18 12 12)" stroke={gradRef} strokeWidth="1.1" opacity="0.6" />
          <circle cx="12" cy="12" r="2.3" fill={gradRef} />
          <circle cx="18.2" cy="8.2" r="1.3" fill="#34d399" />
          <circle cx="5.8" cy="15.8" r="1.15" fill="#22d3ee" />
          <circle cx="16.5" cy="17.5" r="1.15" fill="#818cf8" />
        </>
      );

    case "notes":
    case "memory":
      return (
        <>
          <rect x="4" y="4" width="16" height="16" rx="3" stroke={gradRef} strokeWidth="1.9" fill={gradRef} fillOpacity="0.14" />
          <path d="M8 8h8M8 12h8M8 16h5" stroke={gradRef} strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="17" cy="7" r="1.8" fill={gradRef} opacity="0.88" />
        </>
      );

    case "terminal":
    case "harness":
      return (
        <>
          <rect x="2.5" y="4" width="19" height="16" rx="3" stroke={gradRef} strokeWidth="1.9" fill={gradRef} fillOpacity="0.14" />
          <path d="M6.5 9.2l3.8 2.8-3.8 2.8M12 15h5.5" stroke={gradRef} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="18.5" cy="7" r="1.4" fill={gradRef} />
        </>
      );

    case "skills":
      return (
        <>
          <path
            d="M12 2L4 6.5v11L12 22l8-4.5v-11L12 2z"
            stroke={gradRef}
            strokeWidth="1.8"
            fill={gradRef}
            fillOpacity="0.14"
            strokeLinejoin="round"
          />
          <path d="M13 7l-4 5h3l-1 5 4-5h-3l1-5z" fill={gradRef} />
        </>
      );

    case "mcp":
      return (
        <>
          <rect x="3" y="4" width="6" height="6" rx="1.5" stroke={gradRef} strokeWidth="1.8" fill={gradRef} fillOpacity="0.16" />
          <rect x="15" y="4" width="6" height="6" rx="1.5" stroke={gradRef} strokeWidth="1.8" fill={gradRef} fillOpacity="0.16" />
          <rect x="9" y="14" width="6" height="6" rx="1.5" stroke={gradRef} strokeWidth="1.8" fill={gradRef} fillOpacity="0.16" />
          <path d="M9 7h6M6 10l4.5 4M18 10l-4.5 4" stroke={gradRef} strokeWidth="1.7" strokeLinecap="round" />
        </>
      );

    case "earn":
      return (
        <>
          <circle cx="12" cy="12" r="9" stroke={gradRef} strokeWidth="1.8" fill={gradRef} fillOpacity="0.14" />
          <path d="M8 9h8M10 9v6M14 9v6" stroke={gradRef} strokeWidth="2" strokeLinecap="round" />
        </>
      );

    case "learn":
      return (
        <>
          <path
            d="M4 5.5A2.5 2.5 0 016.5 3H12v16H6.5A2.5 2.5 0 004 21.5V5.5zM20 5.5A2.5 2.5 0 0017.5 3H12v16h5.5A2.5 2.5 0 0120 21.5V5.5z"
            stroke={gradRef}
            strokeWidth="1.8"
            fill={gradRef}
            fillOpacity="0.14"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="8" r="1.4" fill={gradRef} />
        </>
      );

    case "subdomains":
    case "index":
      return (
        <>
          <rect x="3" y="3" width="5" height="5" rx="1.4" stroke={gradRef} strokeWidth="1.7" fill={gradRef} fillOpacity="0.22" />
          <rect x="9.5" y="3" width="5" height="5" rx="1.4" stroke={gradRef} strokeWidth="1.7" fill={gradRef} fillOpacity="0.14" />
          <rect x="16" y="3" width="5" height="5" rx="1.4" stroke={gradRef} strokeWidth="1.7" fill={gradRef} fillOpacity="0.22" />
          <rect x="3" y="9.5" width="5" height="5" rx="1.4" stroke={gradRef} strokeWidth="1.7" fill={gradRef} fillOpacity="0.14" />
          <rect x="9.5" y="9.5" width="5" height="5" rx="1.4" stroke={gradRef} strokeWidth="1.7" fill={gradRef} fillOpacity="0.3" />
          <rect x="16" y="9.5" width="5" height="5" rx="1.4" stroke={gradRef} strokeWidth="1.7" fill={gradRef} fillOpacity="0.14" />
          <rect x="3" y="16" width="5" height="5" rx="1.4" stroke={gradRef} strokeWidth="1.7" fill={gradRef} fillOpacity="0.22" />
          <rect x="9.5" y="16" width="5" height="5" rx="1.4" stroke={gradRef} strokeWidth="1.7" fill={gradRef} fillOpacity="0.14" />
          <rect x="16" y="16" width="5" height="5" rx="1.4" stroke={gradRef} strokeWidth="1.7" fill={gradRef} fillOpacity="0.22" />
        </>
      );

    case "settings":
      return (
        <>
          <circle cx="12" cy="12" r="3" stroke={gradRef} strokeWidth="2" fill={gradRef} fillOpacity="0.2" />
          <path
            d="M12 1v3m0 16v3M4.22 4.22l2.12 2.12m11.32 11.32l2.12 2.12M1 12h3m16 0h3M4.22 19.78l2.12-2.12m11.32-11.32l2.12-2.12"
            stroke={gradRef}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      );

    case "code":
      return (
        <>
          <rect x="3" y="3" width="18" height="18" rx="3" stroke={gradRef} strokeWidth="2" fill={gradRef} fillOpacity="0.12" />
          <path d="M8 9l-2 3 2 3M16 9l2 3-2 3M13 7l-2 10" stroke={gradRef} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    case "files":
      return (
        <>
          <path d="M3 7a2 2 0 012-2h4l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" stroke={gradRef} strokeWidth="2" fill={gradRef} fillOpacity="0.14" />
          <path d="M7 13h10M7 16h6" stroke={gradRef} strokeWidth="1.5" strokeLinecap="round" opacity="0.75" />
        </>
      );

    case "automation":
    case "ppp":
      return (
        <>
          <path d="M13 2L3 14h8l-1 8 10-12h-8l1-8z" stroke={gradRef} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill={gradRef} fillOpacity="0.14" />
          <circle cx="13" cy="2" r="1.4" fill={gradRef} />
          <circle cx="12" cy="22" r="1.4" fill={gradRef} />
        </>
      );

    case "autopilot":
    case "agdp":
      return (
        <>
          <path d="M12 2l-8 8h5v10h6V10h5l-8-8z" stroke={gradRef} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill={gradRef} fillOpacity="0.14" />
          <circle cx="12" cy="2" r="1.4" fill={gradRef} />
          <path d="M7 14l-2 2M17 14l2 2" stroke={gradRef} strokeWidth="2" strokeLinecap="round" opacity="0.65" />
        </>
      );

    case "docs":
      return (
        <>
          <path d="M6 3h9l4 4v14H6a1 1 0 01-1-1V4a1 1 0 011-1z" stroke={gradRef} strokeWidth="1.8" fill={gradRef} fillOpacity="0.14" strokeLinejoin="round" />
          <path d="M15 3v4h4M8.5 11h7M8.5 14.5h7M8.5 18h4.5" stroke={gradRef} strokeWidth="1.7" strokeLinecap="round" />
        </>
      );

    case "openid":
      return (
        <>
          <rect x="3" y="5" width="18" height="14" rx="2.5" stroke={gradRef} strokeWidth="1.8" fill={gradRef} fillOpacity="0.14" />
          <circle cx="9" cy="12" r="2.2" stroke={gradRef} strokeWidth="1.6" />
          <path d="M13.5 10.5h4.5M13.5 13.5h3.5" stroke={gradRef} strokeWidth="1.7" strokeLinecap="round" />
        </>
      );

    case "aip":
      return (
        <>
          <path d="M12 2.5L4.5 6v5.5c0 4.6 3.2 8.8 7.5 10 4.3-1.2 7.5-5.4 7.5-10V6L12 2.5z" stroke={gradRef} strokeWidth="1.8" fill={gradRef} fillOpacity="0.16" strokeLinejoin="round" />
          <circle cx="12" cy="11.5" r="2" stroke={gradRef} strokeWidth="1.7" />
          <path d="M12 13.5v2.8" stroke={gradRef} strokeWidth="1.8" strokeLinecap="round" />
        </>
      );

    case "auth":
      return (
        <>
          <rect x="5" y="10.5" width="14" height="10" rx="2.5" stroke={gradRef} strokeWidth="1.8" fill={gradRef} fillOpacity="0.15" />
          <path d="M8 10.5V7.5a4 4 0 018 0v3" stroke={gradRef} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="12" cy="15.5" r="1.4" fill={gradRef} />
        </>
      );

    case "piverify":
      return (
        <>
          <circle cx="12" cy="12" r="9" stroke={gradRef} strokeWidth="1.8" fill={gradRef} fillOpacity="0.14" />
          <path d="M8.5 12.2l2.4 2.4 4.8-5" stroke={gradRef} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    case "node":
      return (
        <>
          <circle cx="12" cy="5" r="2.3" stroke={gradRef} strokeWidth="1.7" fill={gradRef} fillOpacity="0.2" />
          <circle cx="5.5" cy="17" r="2.3" stroke={gradRef} strokeWidth="1.7" fill={gradRef} fillOpacity="0.2" />
          <circle cx="18.5" cy="17" r="2.3" stroke={gradRef} strokeWidth="1.7" fill={gradRef} fillOpacity="0.2" />
          <path d="M10.7 7l-4 8M13.3 7l4 8M7.8 17h8.4" stroke={gradRef} strokeWidth="1.6" strokeLinecap="round" />
        </>
      );

    case "signaling":
      return (
        <>
          <circle cx="12" cy="12" r="2.2" fill={gradRef} />
          <path d="M8.5 8.5a5 5 0 017 0M8.5 15.5a5 5 0 007 0M5.5 5.5a9.2 9.2 0 0113 0M5.5 18.5a9.2 9.2 0 0013 0" stroke={gradRef} strokeWidth="1.7" strokeLinecap="round" />
        </>
      );

    case "mail":
      return (
        <>
          <rect x="3" y="5.5" width="18" height="13" rx="2.5" stroke={gradRef} strokeWidth="1.8" fill={gradRef} fillOpacity="0.14" />
          <path d="M4.5 7l7.5 5.5L19.5 7" stroke={gradRef} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    case "site":
      return (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2.5" stroke={gradRef} strokeWidth="1.8" fill={gradRef} fillOpacity="0.14" />
          <path d="M3 8.5h18" stroke={gradRef} strokeWidth="1.6" />
          <path d="M7.5 13h9M7.5 16h5.5" stroke={gradRef} strokeWidth="1.8" strokeLinecap="round" />
        </>
      );

    case "agency":
      return (
        <>
          <polygon points="12,3 20.5,8 20.5,16 12,21 3.5,16 3.5,8" stroke={gradRef} strokeWidth="1.8" fill={gradRef} fillOpacity="0.14" strokeLinejoin="round" />
          <path d="M12 12l8.5-4M12 12v9M12 12L3.5 8" stroke={gradRef} strokeWidth="1.5" strokeLinecap="round" />
        </>
      );

    case "trade":
      return (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2.5" stroke={gradRef} strokeWidth="1.8" fill={gradRef} fillOpacity="0.14" />
          <path d="M6.5 15.5l3.5-4 3 2.5 4.5-5.5" stroke={gradRef} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="17.5" cy="8.5" r="1.4" fill="#34d399" />
        </>
      );

    case "stayx":
      return (
        <>
          <path
            d="M3.5 11.2L12 4.5l8.5 6.7M6 9.8V19h12V9.8"
            stroke={gradRef}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill={gradRef}
            fillOpacity="0.14"
          />
          <path
            d="M9.5 19v-4.2h5V19"
            stroke={gradRef}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M14.5 5.2l4.8-1.4-1.4 4.8-1.2-1.5-2.1 2.1"
            stroke="#fbbf24"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );

    case "travel":
      return (
        <>
          <circle cx="12" cy="12" r="9" stroke={gradRef} strokeWidth="1.7" fill={gradRef} fillOpacity="0.12" />
          <path d="M12 6l2.5 5.5 5.5.5-4.5 2.5L14 19l-2-4.5-4.5 1 3-3.5L7 7.5 11.5 9 12 6z" stroke={gradRef} strokeWidth="1.5" fill={gradRef} fillOpacity="0.22" strokeLinejoin="round" />
        </>
      );

    case "card":
      return (
        <>
          <rect x="3" y="5" width="18" height="14" rx="2.5" stroke={gradRef} strokeWidth="1.8" fill={gradRef} fillOpacity="0.15" />
          <circle cx="8.5" cy="11" r="2" stroke={gradRef} strokeWidth="1.6" />
          <path d="M6 15.5c.8-1.3 4.2-1.3 5 0M13.5 10.5h4.5M13.5 13.5h3.2" stroke={gradRef} strokeWidth="1.6" strokeLinecap="round" />
        </>
      );

    default:
      return (
        <>
          <circle cx="12" cy="12" r="8.5" stroke={gradRef} strokeWidth="1.8" fill={gradRef} fillOpacity="0.14" />
          <path d="M12 7v10M7 12h10" stroke={gradRef} strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
  }
}

export const SubdomainIcon = memo(function SubdomainIcon({
  id,
  scope,
  className = "h-9 w-9",
}: {
  id: string;
  scope: IconScope;
  className?: string;
}) {
  const cleanId = id.replace(/[^a-zA-Z0-9_-]/g, "");
  const gradId = `aura-grad-${scope}-${cleanId}`;
  const [gradStart, gradEnd] = APP_GRADIENTS[cleanId] ?? ["#06b6d4", "#3b82f6"];

  if (cleanId === "assistant" || cleanId === "eve") {
    const bgGrad = `${gradId}-pai-bg`;
    const ringGrad = `${gradId}-pai-ring`;
    const sheenGrad = `${gradId}-pai-sheen`;
    return (
      <svg
        viewBox="0 0 128 128"
        fill="none"
        data-testid={scope === "desktop" ? "pai-agent-icon-svg" : undefined}
        className={`${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={bgGrad} x1="8" y1="4" x2="120" y2="124" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="48%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
          <linearGradient id={ringGrad} x1="20" y1="10" x2="108" y2="118" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.82" />
            <stop offset="50%" stopColor="#a5f3fc" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#6ee7b7" stopOpacity="0.45" />
          </linearGradient>
          <linearGradient id={sheenGrad} x1="64" y1="4" x2="64" y2="62" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect width="128" height="128" rx="30" fill={`url(#${bgGrad})`} />
        <path d="M30 4h68a26 26 0 0 1 26 26v14C96 60 32 60 4 44V30A26 26 0 0 1 30 4Z" fill={`url(#${sheenGrad})`} />
        <rect x="4" y="4" width="120" height="120" rx="26" stroke={`url(#${ringGrad})`} strokeWidth="2.5" />
        <path
          d="M35 44.5C35 40.91 37.91 38 41.5 38H88.5C92.09 38 95 40.91 95 44.5C95 48.09 92.09 51 88.5 51H81V75.5C81 79.3 83.2 81.2 86.2 81.2C87.8 81.2 89.2 80.7 90.4 80C93.2 78.4 96.8 80.4 96.8 83.7C96.8 86.1 95.3 88.2 93.1 89.3C90.4 90.6 87.3 91.4 83.8 91.4C73.7 91.4 67.5 85.4 67.5 75.2V51H55.5V84.5C55.5 88.09 52.59 91 49 91C45.41 91 42.5 88.09 42.5 84.5V51H41.5C37.91 51 35 48.09 35 44.5Z"
          fill="white"
        />
        <circle cx="95" cy="30" r="7" fill="#fef08a" />
        <circle cx="95" cy="30" r="3" fill="#ffffff" opacity="0.8" />
      </svg>
    );
  }

  if (cleanId === "skills") {
    const bgGrad = `${gradId}-skills-bg`;
    const coreGrad = `${gradId}-skills-core`;
    const sheenGrad = `${gradId}-skills-sheen`;
    return (
      <svg
        viewBox="0 0 32 32"
        fill="none"
        data-testid={scope === "desktop" ? "pai-skills-icon-svg" : undefined}
        className={`${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={bgGrad} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#059669" />
            <stop offset="52%" stopColor="#0891b2" />
            <stop offset="100%" stopColor="#0284c7" />
          </linearGradient>
          <linearGradient id={coreGrad} x1="10" y1="6" x2="22" y2="26" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#a7f3d0" />
          </linearGradient>
          <linearGradient id={sheenGrad} x1="16" y1="1" x2="16" y2="15" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect x="1.5" y="1.5" width="29" height="29" rx="8" fill={`url(#${bgGrad})`} />
        <path d="M8 1.5h16a6.5 6.5 0 0 1 6.5 6.5v3.5c-8 3.5-21 3.5-29 0V8A6.5 6.5 0 0 1 8 1.5Z" fill={`url(#${sheenGrad})`} />
        <rect x="1.5" y="1.5" width="29" height="29" rx="8" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="1" />
        <path
          d="M16 5.6L24.5 10.6v10.8L16 26.4 7.5 21.4V10.6L16 5.6z"
          fill="#042f2e"
          fillOpacity="0.42"
          stroke="#a7f3d0"
          strokeOpacity="0.7"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        <path
          d="M17.3 9.2l-5.3 7.1h3.9l-1 6.5 5.3-7.1h-3.9l1-6.5z"
          fill={`url(#${coreGrad})`}
        />
        <circle cx="24.3" cy="10.8" r="1.5" fill="#fef08a" />
      </svg>
    );
  }

  if (cleanId === "mcp") {
    const bgGrad = `${gradId}-mcp-bg`;
    const coreGrad = `${gradId}-mcp-core`;
    const sheenGrad = `${gradId}-mcp-sheen`;
    return (
      <svg
        viewBox="0 0 32 32"
        fill="none"
        data-testid={scope === "desktop" ? "pai-mcp-icon-svg" : undefined}
        className={`${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={bgGrad} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#9333ea" />
            <stop offset="52%" stopColor="#4f46e5" />
            <stop offset="100%" stopColor="#0891b2" />
          </linearGradient>
          <linearGradient id={coreGrad} x1="12" y1="12" x2="20" y2="20" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#67e8f9" />
          </linearGradient>
          <linearGradient id={sheenGrad} x1="16" y1="1" x2="16" y2="15" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect x="1.5" y="1.5" width="29" height="29" rx="8" fill={`url(#${bgGrad})`} />
        <path d="M8 1.5h16a6.5 6.5 0 0 1 6.5 6.5v3.5c-8 3.5-21 3.5-29 0V8A6.5 6.5 0 0 1 8 1.5Z" fill={`url(#${sheenGrad})`} />
        <rect x="1.5" y="1.5" width="29" height="29" rx="8" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="1" />
        <circle cx="16" cy="16" r="9.1" stroke="#e9d5ff" strokeOpacity="0.42" strokeWidth="1.2" strokeDasharray="3 2.2" />
        <path d="M10.4 11.4L16 16M21.6 11.4L16 16M16 23.2V16" stroke="#ffffff" strokeOpacity="0.9" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="9.8" cy="10.8" r="2.4" fill="#312e81" stroke="#f0abfc" strokeWidth="1.5" />
        <circle cx="22.2" cy="10.8" r="2.4" fill="#0c4a6e" stroke="#7dd3fc" strokeWidth="1.5" />
        <circle cx="16" cy="23.4" r="2.4" fill="#064e3b" stroke="#6ee7b7" strokeWidth="1.5" />
        <polygon points="16,12.1 19.7,16 16,19.9 12.3,16" fill={`url(#${coreGrad})`} />
        <circle cx="16" cy="16" r="1.4" fill="#312e81" />
      </svg>
    );
  }

  if (cleanId === "camera") {
    const bgGrad = `${gradId}-camera-bg`;
    const lensGrad = `${gradId}-camera-lens`;
    const sheenGrad = `${gradId}-camera-sheen`;
    return (
      <svg
        viewBox="0 0 32 32"
        fill="none"
        data-testid={scope === "desktop" ? "ai-camera-icon-svg" : undefined}
        className={`${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={bgGrad} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#facc15" />
            <stop offset="50%" stopColor="#f97316" />
            <stop offset="100%" stopColor="#e11d48" />
          </linearGradient>
          <linearGradient id={lensGrad} x1="11" y1="12" x2="21" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#67e8f9" />
            <stop offset="55%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#34d399" />
          </linearGradient>
          <linearGradient id={sheenGrad} x1="16" y1="1" x2="16" y2="15" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect x="1.5" y="1.5" width="29" height="29" rx="8" fill={`url(#${bgGrad})`} />
        <path d="M8 1.5h16a6.5 6.5 0 0 1 6.5 6.5v3.5c-8 3.5-21 3.5-29 0V8A6.5 6.5 0 0 1 8 1.5Z" fill={`url(#${sheenGrad})`} />
        <rect x="1.5" y="1.5" width="29" height="29" rx="8" stroke="#ffffff" strokeOpacity="0.34" strokeWidth="1" />
        <path
          d="M6.8 11.7a2.2 2.2 0 0 1 2.2-2.2h2.2l1.3-1.9h7l1.3 1.9H23a2.2 2.2 0 0 1 2.2 2.2v9.8a2.2 2.2 0 0 1-2.2 2.2H9a2.2 2.2 0 0 1-2.2-2.2v-9.8Z"
          fill="#0f172a"
          fillOpacity="0.88"
          stroke="#ffffff"
          strokeOpacity="0.65"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <circle cx="16" cy="16.6" r="4.9" fill="#082f49" stroke={`url(#${lensGrad})`} strokeWidth="1.8" />
        <circle cx="16" cy="16.6" r="2.2" fill={`url(#${lensGrad})`} />
        <circle cx="14.9" cy="15.4" r="0.85" fill="#ffffff" opacity="0.9" />
        <circle cx="22.3" cy="12.2" r="1.2" fill="#fef08a" />
      </svg>
    );
  }

  if (cleanId === "trading" || cleanId === "trade") {
    const bgGrad = `${gradId}-trade-bg`;
    const sheenGrad = `${gradId}-trade-sheen`;
    return (
      <svg
        viewBox="0 0 32 32"
        fill="none"
        data-testid={scope === "desktop" && cleanId === "trading" ? "ai-trading-icon-svg" : undefined}
        className={`${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={bgGrad} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#047857" />
            <stop offset="52%" stopColor="#0f766e" />
            <stop offset="100%" stopColor="#4f46e5" />
          </linearGradient>
          <linearGradient id={sheenGrad} x1="16" y1="1" x2="16" y2="15" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect x="1.5" y="1.5" width="29" height="29" rx="8" fill={`url(#${bgGrad})`} />
        <path d="M8 1.5h16a6.5 6.5 0 0 1 6.5 6.5v3.5c-8 3.5-21 3.5-29 0V8A6.5 6.5 0 0 1 8 1.5Z" fill={`url(#${sheenGrad})`} />
        <rect x="1.5" y="1.5" width="29" height="29" rx="8" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="1" />
        <path d="M7.5 23.2v-5.2M12.7 23.2v-8.4M17.9 23.2v-6.2M23.1 23.2v-11.2" stroke="#a7f3d0" strokeOpacity="0.45" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M6.6 18.8l5.4-5.2 4.3 3.2 7.4-8" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="23.7" cy="8.8" r="2.2" fill="#34d399" stroke="#ffffff" strokeWidth="1.2" />
      </svg>
    );
  }

  if (cleanId === "agency") {
    const bgGrad = `${gradId}-agency-bg`;
    const sheenGrad = `${gradId}-agency-sheen`;
    return (
      <svg
        viewBox="0 0 32 32"
        fill="none"
        data-testid={scope === "desktop" ? "ai-agency-icon-svg" : undefined}
        className={`${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={bgGrad} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4f46e5" />
            <stop offset="50%" stopColor="#9333ea" />
            <stop offset="100%" stopColor="#db2777" />
          </linearGradient>
          <linearGradient id={sheenGrad} x1="16" y1="1" x2="16" y2="15" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect x="1.5" y="1.5" width="29" height="29" rx="8" fill={`url(#${bgGrad})`} />
        <path d="M8 1.5h16a6.5 6.5 0 0 1 6.5 6.5v3.5c-8 3.5-21 3.5-29 0V8A6.5 6.5 0 0 1 8 1.5Z" fill={`url(#${sheenGrad})`} />
        <rect x="1.5" y="1.5" width="29" height="29" rx="8" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="1" />
        <polygon points="16,6 24.8,11 24.8,21 16,26 7.2,21 7.2,11" fill="#1e1b4b" fillOpacity="0.4" stroke="#ffffff" strokeOpacity="0.88" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M16 16l8.5-4.7M16 16v9.6M16 16L7.5 11.3" stroke="#ffffff" strokeOpacity="0.9" strokeWidth="1.45" strokeLinecap="round" />
        <circle cx="16" cy="16" r="2.2" fill="#f9a8d4" />
        <circle cx="24.5" cy="11.2" r="1.4" fill="#7dd3fc" />
        <circle cx="7.5" cy="20.8" r="1.4" fill="#c4b5fd" />
      </svg>
    );
  }

  if (cleanId === "axiom_reset" || cleanId === "reset") {
    return (
      <svg
        viewBox="0 0 32 32"
        fill="none"
        data-testid={scope === "desktop" ? "axiom-reset-icon-svg" : undefined}
        className={`${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0A84FF" />
            <stop offset="100%" stopColor="#00C4B4" />
          </linearGradient>
        </defs>
        <rect
          x="1.5"
          y="1.5"
          width="29"
          height="29"
          rx="8"
          fill={`url(#${gradId})`}
        />
        <rect x="1.5" y="1.5" width="29" height="29" rx="8" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="1" />
        <path
          d="M23.5 11.5A8.5 8.5 0 1 0 24.3 18"
          stroke="#ffffff"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <path
          d="M24.2 7.8v4.1h-4.1"
          stroke="#ccfbf1"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M12.2 20.5L16 11l3.8 9.5M13.5 17.6h5"
          stroke="#ffffff"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  // Unified macOS Sequoia liquid-glass squircle for Gspace, Notes, Subdomains, Settings, Code, Files & all 20+ subdomain icons
  const sheenGrad = `${gradId}-sheen`;
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      data-testid={scope === "desktop" ? `aura-icon-svg-${cleanId}` : undefined}
      className={`${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={gradStart} />
          <stop offset="100%" stopColor={gradEnd} />
        </linearGradient>
        <linearGradient id={sheenGrad} x1="16" y1="1" x2="16" y2="15" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="1.5" y="1.5" width="29" height="29" rx="8" fill={`url(#${gradId})`} />
      <path d="M8 1.5h16a6.5 6.5 0 0 1 6.5 6.5v3.5c-8 3.5-21 3.5-29 0V8A6.5 6.5 0 0 1 8 1.5Z" fill={`url(#${sheenGrad})`} />
      <rect x="1.5" y="1.5" width="29" height="29" rx="8" stroke="#ffffff" strokeOpacity="0.32" strokeWidth="1" />
      <g transform="translate(5.2 5.2) scale(0.9)" opacity="0.98">
        {renderVectorPaths(cleanId, "#ffffff")}
      </g>
    </svg>
  );
});
