/**
 * @jest-environment node
 *
 * Tests for src/middleware.ts — CORS handling, host validation, and preflight (PR changes).
 *
 * PR changes covered:
 * - OPTIONS preflight handler returning 204 with CORS headers
 * - getAllowedOrigin logic (same-origin, explicit allowlist, localhost)
 * - applyCorsHeaders applied to all responses
 * - isAllowedHost: removed .vercel.app wildcard support
 * - CORS_ALLOWED_ORIGINS allowlist introduced
 *
 */

import { NextRequest } from "next/server";
import { middleware } from "@/middleware";

// Helper to create a mock NextRequest
function makeRequest(
  url: string,
  options: {
    method?: string;
    headers?: Record<string, string>;
    contentLength?: number;
  } = {}
): NextRequest {
  const { method = "GET", headers = {}, contentLength } = options;
  const reqHeaders: Record<string, string> = { ...headers };
  if (contentLength !== undefined) {
    reqHeaders["content-length"] = String(contentLength);
  }
  return new NextRequest(url, { method, headers: reqHeaders });
}

describe("middleware — CORS preflight (PR change: OPTIONS handler)", () => {
  it("responds with 204 for OPTIONS request from allowed origin", () => {
    const req = makeRequest("https://axiomid.app/api/test", {
      method: "OPTIONS",
      headers: { origin: "https://axiomid.app" },
    });
    const res = middleware(req);
    expect(res.status).toBe(204);
  });

  it("sets Access-Control-Allow-Origin header for allowed origin in preflight", () => {
    const req = makeRequest("https://axiomid.app/api/test", {
      method: "OPTIONS",
      headers: { origin: "https://axiomid.app" },
    });
    const res = middleware(req);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("https://axiomid.app");
  });

  it("sets Access-Control-Allow-Methods in preflight response", () => {
    const req = makeRequest("https://axiomid.app/api/test", {
      method: "OPTIONS",
      headers: { origin: "http://localhost:3000" },
    });
    const res = middleware(req);
    expect(res.headers.get("Access-Control-Allow-Methods")).toBe(
      "GET, POST, PUT, DELETE, OPTIONS"
    );
  });

  it("sets Access-Control-Allow-Headers in preflight response", () => {
    const req = makeRequest("https://axiomid.app/api/test", {
      method: "OPTIONS",
      headers: { origin: "http://localhost:3000" },
    });
    const res = middleware(req);
    expect(res.headers.get("Access-Control-Allow-Headers")).toBe(
      "Content-Type, Authorization, X-Shared-Secret"
    );
  });

  it("sets Access-Control-Max-Age to 86400 in preflight response", () => {
    const req = makeRequest("https://axiomid.app/api/test", {
      method: "OPTIONS",
      headers: { origin: "http://localhost:3000" },
    });
    const res = middleware(req);
    expect(res.headers.get("Access-Control-Max-Age")).toBe("86400");
  });

  it("does NOT set CORS headers for disallowed origin in preflight", () => {
    const req = makeRequest("https://axiomid.app/api/test", {
      method: "OPTIONS",
      headers: { origin: "https://evil.com" },
    });
    const res = middleware(req);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });
});

describe("middleware — CORS headers on normal responses (PR change: applyCorsHeaders)", () => {
  it("applies CORS headers for axiomid.app origin on regular GET", () => {
    const req = makeRequest("https://axiomid.app/dashboard", {
      method: "GET",
      headers: { host: "axiomid.app", origin: "https://axiomid.app" },
    });
    const res = middleware(req);
    // NextResponse.next() with CORS headers applied
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("https://axiomid.app");
  });

  it("applies CORS headers for localhost:3000 in development", () => {
    const req = makeRequest("http://localhost:3000/dashboard", {
      method: "GET",
      headers: { host: "localhost:3000", origin: "http://localhost:3000" },
    });
    const res = middleware(req);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("http://localhost:3000");
  });

  it("applies CORS headers for explicit allowlist origin (axiomid.vercel.app)", () => {
    const req = makeRequest("https://axiomid.app/api/test", {
      method: "GET",
      headers: { host: "axiomid.app", origin: "https://axiomid.vercel.app" },
    });
    const res = middleware(req);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(
      "https://axiomid.vercel.app"
    );
  });

  it("does NOT apply CORS headers when origin is absent", () => {
    const req = makeRequest("https://axiomid.app/dashboard", {
      method: "GET",
      headers: { host: "axiomid.app" },
    });
    const res = middleware(req);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });

  it("does NOT apply CORS headers for unknown origin", () => {
    const req = makeRequest("https://axiomid.app/dashboard", {
      method: "GET",
      headers: { host: "axiomid.app", origin: "https://attacker.example.com" },
    });
    const res = middleware(req);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });
});

describe("middleware — getAllowedOrigin via CORS behavior (PR change)", () => {
  it("allows subdomains of axiomid.app as origin", () => {
    const req = makeRequest("https://axiomid.app/api/test", {
      method: "GET",
      headers: { host: "axiomid.app", origin: "https://sub.axiomid.app" },
    });
    const res = middleware(req);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(
      "https://sub.axiomid.app"
    );
  });

  it("allows www.axiomid.app as origin via explicit allowlist", () => {
    const req = makeRequest("https://axiomid.app/api/test", {
      method: "GET",
      headers: { host: "axiomid.app", origin: "https://www.axiomid.app" },
    });
    const res = middleware(req);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(
      "https://www.axiomid.app"
    );
  });

  it("allows localhost:3001 via explicit allowlist", () => {
    const req = makeRequest("http://localhost:3001/api/test", {
      method: "GET",
      headers: { host: "localhost:3001", origin: "http://localhost:3001" },
    });
    const res = middleware(req);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(
      "http://localhost:3001"
    );
  });

  it("rejects invalid origin string gracefully (no CORS header set)", () => {
    const req = makeRequest("https://axiomid.app/dashboard", {
      method: "GET",
      headers: { host: "axiomid.app", origin: "not-a-valid-url" },
    });
    const res = middleware(req);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });
});

describe("middleware — isAllowedHost (PR change: removed vercel.app wildcard)", () => {
  it("returns 403 for disallowed host", () => {
    const req = makeRequest("https://evil.com/api/test", {
      headers: { host: "evil.com" },
    });
    const res = middleware(req);
    expect(res.status).toBe(403);
  });

  it("allows localhost host", () => {
    const req = makeRequest("http://localhost:3000/dashboard", {
      headers: { host: "localhost:3000" },
    });
    const res = middleware(req);
    expect(res.status).not.toBe(403);
  });

  it("allows axiomid.app host", () => {
    const req = makeRequest("https://axiomid.app/dashboard", {
      headers: { host: "axiomid.app" },
    });
    const res = middleware(req);
    expect(res.status).not.toBe(403);
  });

  it("allows subdomains of axiomid.app", () => {
    const req = makeRequest("https://alice.axiomid.app/profile", {
      headers: { host: "alice.axiomid.app" },
    });
    // Subdomains may trigger rewrite logic, but should not return 403
    const res = middleware(req);
    expect(res.status).not.toBe(403);
  });

  it("rejects random vercel.app host that includes 'axiomid' in name (PR change: removed vercel wildcard)", () => {
    // In the old code, 'axiomid.vercel.app' as a HOST was allowed.
    // In the new code, the wildcard .vercel.app host check was removed.
    const req = makeRequest("https://axiomid.vercel.app/dashboard", {
      headers: { host: "axiomid.vercel.app" },
    });
    const res = middleware(req);
    expect(res.status).toBe(403);
  });

  it("allows the exact production preview anchor used by the protocol-stubs worker for /api/og proxying", () => {
    // Explicit single-host exception — not a wildcard. See isAllowedHost.
    const req = makeRequest("https://axiomid-app-axiom-id.vercel.app/api/og", {
      headers: { host: "axiomid-app-axiom-id.vercel.app" },
    });
    const res = middleware(req);
    expect(res.status).not.toBe(403);
  });

  it("still rejects other axiomid-named vercel.app deployment hosts", () => {
    const req = makeRequest("https://axiomid-34uenxj9l-axiom-id.vercel.app/dashboard", {
      headers: { host: "axiomid-34uenxj9l-axiom-id.vercel.app" },
    });
    const res = middleware(req);
    expect(res.status).toBe(403);
  });
});

describe("middleware — request body size limit", () => {
  it("returns 413 when content-length exceeds 1MB", () => {
    const req = makeRequest("https://axiomid.app/api/test", {
      method: "POST",
      headers: { host: "axiomid.app" },
      contentLength: 1024 * 1024 + 1,
    });
    const res = middleware(req);
    expect(res.status).toBe(413);
  });

  it("allows requests exactly at 1MB content-length", () => {
    const req = makeRequest("https://axiomid.app/api/test", {
      method: "POST",
      headers: { host: "axiomid.app" },
      contentLength: 1024 * 1024,
    });
    const res = middleware(req);
    expect(res.status).not.toBe(413);
  });

  it("allows requests with no content-length header", () => {
    const req = makeRequest("https://axiomid.app/api/test", {
      method: "POST",
      headers: { host: "axiomid.app" },
    });
    const res = middleware(req);
    expect(res.status).not.toBe(413);
  });
});

describe("middleware — well-known DID rewrite", () => {
  it("rewrites /.well-known/did.json to /api/did-document", () => {
    const req = makeRequest("https://axiomid.app/.well-known/did.json", {
      headers: { host: "axiomid.app" },
    });
    const res = middleware(req);
    // NextResponse.rewrite returns a 200 (the rewritten response)
    // We can verify the response isn't an error
    expect(res.status).not.toBe(403);
    expect(res.status).not.toBe(413);
  });
});

describe("middleware — invalid subdomain rejection", () => {
  it("returns 400 for subdomain with invalid characters", () => {
    const req = makeRequest("https://_invalid_.axiomid.app/profile", {
      headers: { host: "_invalid_.axiomid.app" },
    });
    const res = middleware(req);
    expect(res.status).toBe(400);
  });

  it("returns 400 for subdomain with leading hyphen", () => {
    const req = makeRequest("https://-bad.axiomid.app/profile", {
      headers: { host: "-bad.axiomid.app" },
    });
    const res = middleware(req);
    expect(res.status).toBe(400);
  });

  it("returns 400 for subdomain with trailing hyphen", () => {
    const req = makeRequest("https://bad-.axiomid.app/profile", {
      headers: { host: "bad-.axiomid.app" },
    });
    const res = middleware(req);
    expect(res.status).toBe(400);
  });

  it("returns 400 for a subdomain longer than 63 characters", () => {
    const longSubdomain = "a".repeat(64);
    const req = makeRequest(`https://${longSubdomain}.axiomid.app/profile`, {
      headers: { host: `${longSubdomain}.axiomid.app` },
    });
    const res = middleware(req);
    expect(res.status).toBe(400);
  });

  it("accepts a subdomain exactly 63 characters long", () => {
    const maxSubdomain = "a".repeat(63);
    const req = makeRequest(`https://${maxSubdomain}.axiomid.app/profile`, {
      headers: { host: `${maxSubdomain}.axiomid.app` },
    });
    const res = middleware(req);
    expect(res.status).not.toBe(400);
  });
});

describe("middleware — subdomain rewrite to /agent/<slug>", () => {
  it("rewrites a valid subdomain request to /agent/<subdomain>", () => {
    const req = makeRequest("https://alice.axiomid.app/profile", {
      headers: { host: "alice.axiomid.app" },
    });
    const res = middleware(req);
    expect(res.headers.get("x-middleware-rewrite")).toContain("/agent/alice");
  });

  it("preserves the subdomain casing as-is in the rewritten path", () => {
    const req = makeRequest("https://AliceBob.axiomid.app/profile", {
      headers: { host: "AliceBob.axiomid.app" },
    });
    const res = middleware(req);
    expect(res.headers.get("x-middleware-rewrite")).toContain("/agent/AliceBob");
  });

  it("does not rewrite subdomain requests targeting /api/ paths", () => {
    const req = makeRequest("https://alice.axiomid.app/api/whoami", {
      headers: { host: "alice.axiomid.app" },
    });
    const res = middleware(req);
    expect(res.headers.get("x-middleware-rewrite")).toBeNull();
    expect(res.status).not.toBe(403);
  });

  it("does not rewrite (and returns non-error) for the root domain itself", () => {
    const req = makeRequest("https://axiomid.app/dashboard", {
      headers: { host: "axiomid.app" },
    });
    const res = middleware(req);
    expect(res.headers.get("x-middleware-rewrite")).toBeNull();
    expect(res.status).not.toBe(403);
  });

  it("does not rewrite for the www subdomain", () => {
    const req = makeRequest("https://www.axiomid.app/dashboard", {
      headers: { host: "www.axiomid.app" },
    });
    const res = middleware(req);
    expect(res.headers.get("x-middleware-rewrite")).toBeNull();
  });
});

describe("middleware — reserved subdomains (PR change: 'build' added to RESERVED_SUBDOMAINS)", () => {
  it("returns 404 for the newly reserved 'build' subdomain", () => {
    const req = makeRequest("https://build.axiomid.app/anything", {
      headers: { host: "build.axiomid.app" },
    });
    const res = middleware(req);
    expect(res.status).toBe(404);
  });

  it("returns 404 for ecosystem reserved subdomains (memory, harness, skills, gspace, earn)", () => {
    const ecosystemSubdomains = ["memory", "harness", "skills", "gspace", "earn", "hub", "auth", "aip", "ppp", "mcp", "testnet"];
    for (const sub of ecosystemSubdomains) {
      const req = makeRequest(`https://${sub}.axiomid.app/view`, {
        headers: { host: `${sub}.axiomid.app` },
      });
      const res = middleware(req);
      expect(res.status).toBe(404);
    }
  });

  it("returns 404 for newly reserved infrastructure, capability, and alias subdomains", () => {
    const newReserved = [
      "index", "node", "learn", "agdp", "piverify", "signaling",
      "verifier", "verify", "discover", "agent", "dev-portal", "deploy",
      "jobs", "email", "pai-docs", "pai-website", "connect", "pay",
      "youtube", "facebook", "twitter", "images", "video", "truth",
      "horizon", "scope", "send",
    ];
    for (const sub of newReserved) {
      const req = makeRequest(`https://${sub}.axiomid.app/`, {
        headers: { host: `${sub}.axiomid.app` },
      });
      const res = middleware(req);
      expect(res.status).toBe(404);
    }
  });

  it("allows normal agent subdomain rewrite for non-reserved names like 'moe'", () => {
    const req = makeRequest("https://moe.axiomid.app/profile", {
      headers: { host: "moe.axiomid.app" },
    });
    const res = middleware(req);
    expect(res.status).not.toBe(404);
    expect(res.headers.get("x-middleware-rewrite")).toContain("/agent/moe");
  });

  it("returns 404 for other pre-existing reserved subdomains (e.g. 'docs')", () => {
    const req = makeRequest("https://docs.axiomid.app/getting-started", {
      headers: { host: "docs.axiomid.app" },
    });
    const res = middleware(req);
    expect(res.status).toBe(404);
  });

  it("treats reserved subdomain matching case-insensitively", () => {
    const req = makeRequest("https://BUILD.axiomid.app/anything", {
      headers: { host: "BUILD.axiomid.app" },
    });
    const res = middleware(req);
    expect(res.status).toBe(404);
  });

  it("does not reject a subdomain that merely contains a reserved word as substring", () => {
    const req = makeRequest("https://buildmaster.axiomid.app/profile", {
      headers: { host: "buildmaster.axiomid.app" },
    });
    const res = middleware(req);
    expect(res.status).not.toBe(404);
    expect(res.headers.get("x-middleware-rewrite")).toContain("/agent/buildmaster");
  });
});

describe("middleware — camera.axiomid.app subdomain rewrite", () => {
  it("rewrites camera.axiomid.app root to /camera", () => {
    const req = makeRequest("https://camera.axiomid.app/", {
      headers: { host: "camera.axiomid.app" },
    });
    const res = middleware(req);
    expect(res.status).not.toBe(403);
    expect(res.status).not.toBe(404);
    expect(res.headers.get("x-middleware-rewrite")).toContain("/camera");
  });

  it("passes through /api/, /mcp.json, and /camera paths on camera.axiomid.app without rewrite", () => {
    for (const pathname of ["/api/telemetry", "/mcp.json", "/camera"]) {
      const req = makeRequest(`https://camera.axiomid.app${pathname}`, {
        headers: { host: "camera.axiomid.app" },
      });
      const res = middleware(req);
      expect(res.headers.get("x-middleware-rewrite")).toBeNull();
      expect(res.status).not.toBe(403);
    }
  });
});

describe("middleware — legacy /passport/ subdomain 308 redirects", () => {
  it("rewrites trade.axiomid.app root to /trade and passes through /api/", () => {
    const req = makeRequest("https://trade.axiomid.app/", {
      headers: { host: "trade.axiomid.app" },
    });
    const res = middleware(req);
    expect(res.status).not.toBe(404);
    expect(res.headers.get("x-middleware-rewrite")).toContain("/trade");

    const apiReq = makeRequest("https://trade.axiomid.app/api/trade/market", {
      headers: { host: "trade.axiomid.app" },
    });
    const apiRes = middleware(apiReq);
    expect(apiRes.headers.get("x-middleware-rewrite")).toBeNull();

    for (const pathname of ["/.well-known/mcp.json", "/manifest.webmanifest", "/trade"]) {
      const passReq = makeRequest(`https://trade.axiomid.app${pathname}`, {
        headers: { host: "trade.axiomid.app" },
      });
      const passRes = middleware(passReq);
      expect(passRes.headers.get("x-middleware-rewrite")).toBeNull();
      expect(passRes.status).not.toBe(403);
    }
  });

  it("redirects /passport/camera permanently (308) to https://camera.axiomid.app/", () => {
    for (const pathname of ["/passport/camera", "/PASSPORT/CAMERA", "/passport/camera/"]) {
      const req = makeRequest(`https://www.axiomid.app${pathname}`, {
        headers: { host: "www.axiomid.app" },
      });
      const res = middleware(req);
      expect(res.status).toBe(308);
      expect(res.headers.get("location")).toBe("https://camera.axiomid.app/");
    }
  });

  it("redirects /camera on apex & www permanently (308) to https://camera.axiomid.app/ while keeping embed and localhost intact", () => {
    for (const [host, pathname] of [
      ["www.axiomid.app", "/camera"],
      ["www.axiomid.app", "/camera/"],
      ["www.axiomid.app", "/CAMERA"],
      ["axiomid.app", "/camera"],
    ] as const) {
      const req = makeRequest(`https://${host}${pathname}`, {
        headers: { host },
      });
      const res = middleware(req);
      expect(res.status).toBe(308);
      expect(res.headers.get("location")).toBe("https://camera.axiomid.app/");
    }

    const queryReq = makeRequest("https://www.axiomid.app/camera?lang=ar", {
      headers: { host: "www.axiomid.app" },
    });
    const queryRes = middleware(queryReq);
    expect(queryRes.status).toBe(308);
    expect(queryRes.headers.get("location")).toBe("https://camera.axiomid.app/?lang=ar");

    const embedReq = makeRequest("https://www.axiomid.app/camera?embed=aura", {
      headers: { host: "www.axiomid.app" },
    });
    expect(middleware(embedReq).status).not.toBe(308);

    const localReq = makeRequest("http://localhost:3000/camera", {
      headers: { host: "localhost:3000" },
    });
    expect(middleware(localReq).status).not.toBe(308);
  });

  it("redirects /trade on apex & www permanently (308) to https://trade.axiomid.app/ while keeping embed and localhost intact", () => {
    for (const [host, pathname] of [
      ["www.axiomid.app", "/trade"],
      ["www.axiomid.app", "/trade/"],
      ["www.axiomid.app", "/TRADE"],
      ["axiomid.app", "/trade"],
    ] as const) {
      const req = makeRequest(`https://${host}${pathname}`, {
        headers: { host },
      });
      const res = middleware(req);
      expect(res.status).toBe(308);
      expect(res.headers.get("location")).toBe("https://trade.axiomid.app/");
    }

    const queryReq = makeRequest("https://www.axiomid.app/trade?lang=ar", {
      headers: { host: "www.axiomid.app" },
    });
    const queryRes = middleware(queryReq);
    expect(queryRes.status).toBe(308);
    expect(queryRes.headers.get("location")).toBe("https://trade.axiomid.app/?lang=ar");

    const embedReq = makeRequest("https://www.axiomid.app/trade?embed=aura", {
      headers: { host: "www.axiomid.app" },
    });
    expect(middleware(embedReq).status).not.toBe(308);

    const localReq = makeRequest("http://localhost:3000/trade", {
      headers: { host: "localhost:3000" },
    });
    expect(middleware(localReq).status).not.toBe(308);
  });

  it("rewrites agency.axiomid.app root to /agency and passes through /api/, /.well-known/, and /agency paths", () => {
    const req = makeRequest("https://agency.axiomid.app/", {
      headers: { host: "agency.axiomid.app" },
    });
    const res = middleware(req);
    expect(res.status).not.toBe(404);
    expect(res.headers.get("x-middleware-rewrite")).toContain("/agency");

    for (const pathname of ["/api/explorer", "/api/agent/orchestrate", "/.well-known/mcp.json", "/mcp.json", "/agency"]) {
      const passReq = makeRequest(`https://agency.axiomid.app${pathname}`, {
        headers: { host: "agency.axiomid.app" },
      });
      const passRes = middleware(passReq);
      expect(passRes.headers.get("x-middleware-rewrite")).toBeNull();
      expect(passRes.status).not.toBe(403);
    }
  });

  it("redirects /agency on apex & www permanently (308) to https://agency.axiomid.app/ while keeping embed and localhost intact", () => {
    for (const [host, pathname] of [
      ["www.axiomid.app", "/agency"],
      ["www.axiomid.app", "/agency/"],
      ["www.axiomid.app", "/AGENCY"],
      ["axiomid.app", "/agency"],
    ] as const) {
      const req = makeRequest(`https://${host}${pathname}`, {
        headers: { host },
      });
      const res = middleware(req);
      expect(res.status).toBe(308);
      expect(res.headers.get("location")).toBe("https://agency.axiomid.app/");
    }

    const queryReq = makeRequest("https://www.axiomid.app/agency?lang=ar", {
      headers: { host: "www.axiomid.app" },
    });
    const queryRes = middleware(queryReq);
    expect(queryRes.status).toBe(308);
    expect(queryRes.headers.get("location")).toBe("https://agency.axiomid.app/?lang=ar");

    const embedReq = makeRequest("https://www.axiomid.app/agency?embed=aura", {
      headers: { host: "www.axiomid.app" },
    });
    expect(middleware(embedReq).status).not.toBe(308);

    const localReq = makeRequest("http://localhost:3000/agency", {
      headers: { host: "localhost:3000" },
    });
    expect(middleware(localReq).status).not.toBe(308);
  });

  it("redirects /passport/pai and /passport/eve permanently (308) to https://pai.axiomid.app/", () => {
    for (const pathname of ["/passport/pai", "/passport/eve", "/PASSPORT/PAI", "/passport/eve/"]) {
      const req = makeRequest(`https://www.axiomid.app${pathname}`, {
        headers: { host: "www.axiomid.app" },
      });
      const res = middleware(req);
      expect(res.status).toBe(308);
      expect(res.headers.get("location")).toBe("https://pai.axiomid.app/");
    }
  });

  it("redirects travel.axiomid.app (root, subpaths & query params) permanently (308) to https://axiomid.app/alpha-travel", () => {
    for (const [host, pathAndQuery, expected] of [
      ["travel.axiomid.app", "/", "https://axiomid.app/alpha-travel"],
      ["travel.axiomid.app", "/login", "https://axiomid.app/alpha-travel"],
      ["TRAVEL.axiomid.app", "/flights?origin=KWI&city=DXB", "https://axiomid.app/alpha-travel?origin=KWI&city=DXB"],
      ["www.axiomid.app", "/passport/travel", "https://axiomid.app/alpha-travel"],
      ["axiomid.app", "/passport/stayx?lang=ar", "https://axiomid.app/alpha-travel?lang=ar"],
      ["axiomid.app", "/passport/alpha-travel/", "https://axiomid.app/alpha-travel"],
    ] as const) {
      const req = makeRequest(`https://${host}${pathAndQuery}`, {
        headers: { host },
      });
      const res = middleware(req);
      expect(res.status).toBe(308);
      expect(res.headers.get("location")).toBe(expected);
    }
  });
});