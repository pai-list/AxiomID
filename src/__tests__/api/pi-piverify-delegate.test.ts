/**
 * @jest-environment node
 */

jest.mock("@/lib/rate-limiter", () => ({
  checkRateLimit: jest.fn().mockResolvedValue({ allowed: true, remaining: 99, resetAt: Date.now() + 60000 }),
  RATE_LIMITS: { authenticated: { windowMs: 60000, maxRequests: 100 } },
}));

jest.mock("@/lib/ip", () => ({
  getClientIp: jest.fn(() => "127.0.0.1"),
}));

jest.mock("@/lib/logger", () => ({
  logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn() },
}));

jest.mock("@/lib/auth-middleware", () => ({
  requireAuth: jest.fn(),
}));

jest.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: jest.fn() },
  },
}));

import { NextRequest } from "next/server";
import { POST } from "@/app/api/pi/piverify/delegate/route";
import { requireAuth } from "@/lib/auth-middleware";
import { prisma } from "@/lib/prisma";

const mockRequireAuth = requireAuth as jest.Mock;
const mockFindUser = prisma.user.findUnique as jest.Mock;

function makeRequest(body: unknown, headers: Record<string, string> = {}) {
  return new NextRequest("https://axiomid.app/api/pi/piverify/delegate", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

describe("POST /api/pi/piverify/delegate", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    mockRequireAuth.mockResolvedValue({
      error: null,
      user: { id: "user-1", piUid: "pioneer-710", piUsername: "Pioneer710" },
    });
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("rejects unsafe externalApp origin with 400 VALIDATION_ERROR", async () => {
    const res = await POST(
      makeRequest({
        agentName: "External Copilot",
        externalApp: { name: "BadApp", origin: "javascript:alert(1)" },
      }),
    );
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.code).toBe("VALIDATION_ERROR");
  });

  it("rejects unverified users without Mainnet payment proof with 403 FORBIDDEN", async () => {
    mockFindUser.mockResolvedValue({
      id: "user-1",
      piUid: "pioneer-710",
      kycStatus: "PENDING",
      kycProvider: null,
      did: "did:axiom:pi:pioneer-710",
      agent: null,
      payments: [{ id: "p-test", network: "Pi Testnet" }],
    });

    const res = await POST(makeRequest({ agentName: "Agent Alpha", authChannel: "pi_signin" }));
    expect(res.status).toBe(403);
    const data = await res.json();
    expect(data.code).toBe("FORBIDDEN");
  });

  it("bridges verified Pi Sign-In + PiVerify user to piverify.axiomid.app/api/v1/kya/issue", async () => {
    mockFindUser.mockResolvedValue({
      id: "user-1",
      piUid: "pioneer-710",
      kycStatus: "VERIFIED",
      kycProvider: "pi_verify",
      did: "did:axiom:pi:pioneer-710",
      agent: { id: "ag-1", did: "did:axiom:pi:pioneer-710:agent" },
      payments: [],
    });

    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        humanDID: "did:axiom:pi:pioneer-710",
        agentDID: "did:axiom:agent:abcd1234",
        kycProvider: "PiVerify",
        authChannel: "pi_signin",
        passport: { type: ["VerifiableCredential", "KnowYourAgentPassport"] },
      }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const res = await POST(
      makeRequest(
        {
          agentName: "External Research Agent",
          authChannel: "pi_signin",
          externalApp: { name: "Partner Studio", origin: "https://partner.example/login" },
        },
        { Authorization: "Bearer pi-signin-token" },
      ),
    );

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.source).toBe("piverify.axiomid.app");
    expect(data.humanDid).toBe("did:axiom:pi:pioneer-710");
    expect(data.agentDid).toBe("did:axiom:agent:abcd1234");
    expect(data.externalApp).toEqual({ name: "Partner Studio", origin: "https://partner.example" });
    expect(data.verifyUrl).toBe("https://piverify.axiomid.app/did%3Aaxiom%3Aagent%3Aabcd1234");

    expect(fetchMock).toHaveBeenCalledWith(
      "https://piverify.axiomid.app/api/v1/kya/issue",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ Authorization: "Bearer pi-signin-token" }),
      }),
    );
  });

  it("gracefully falls back to axiomid-trustchain attestation when piverify.axiomid.app is unavailable", async () => {
    mockFindUser.mockResolvedValue({
      id: "user-1",
      piUid: "pioneer-710",
      kycStatus: "VERIFIED",
      kycProvider: "pi_verify",
      did: "did:axiom:pi:pioneer-710",
      agent: { id: "ag-1", did: "did:axiom:pi:pioneer-710:agent" },
      payments: [],
    });

    global.fetch = jest.fn().mockRejectedValue(new Error("upstream timeout")) as unknown as typeof fetch;

    const res = await POST(
      makeRequest(
        { agentName: "Fallback Agent", authChannel: "pi_signin" },
        { Authorization: "Bearer pi-signin-token" },
      ),
    );

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.source).toBe("axiomid-trustchain");
    expect(data.humanDid).toBe("did:axiom:pi:pioneer-710");
    expect(data.agentDid).toBe("did:axiom:pi:pioneer-710:agent");
  });
});
