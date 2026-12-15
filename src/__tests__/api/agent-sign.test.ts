/**
 * @jest-environment node
 */

jest.mock("@/lib/rate-limiter", () => ({
  checkRateLimit: jest.fn(),
  RATE_LIMITS: { authenticated: { windowMs: 60000, maxRequests: 100 } },
}));
jest.mock("@/lib/logger", () => ({
  logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn() },
}));
jest.mock("@/lib/sovereign-keys", () => ({
  signPayloadWithAgentKey: jest.fn(),
  deriveSovereignAgentKeypair: jest.fn(),
  ROOT_AGENT_ID: "axiom-root",
}));
jest.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findFirst: jest.fn(),
    },
  },
}));

import { NextRequest } from "next/server";
import { POST } from "@/app/api/agent/sign/route";
import { checkRateLimit } from "@/lib/rate-limiter";
import { deriveSovereignAgentKeypair, signPayloadWithAgentKey } from "@/lib/sovereign-keys";
import { requireAuth } from "@/lib/auth-middleware";
import { prisma } from "@/lib/prisma";

const mockCheckRateLimit = checkRateLimit as jest.Mock;
const mockDerive = deriveSovereignAgentKeypair as jest.Mock;
const mockSign = signPayloadWithAgentKey as jest.Mock;
const mockRequireAuth = requireAuth as jest.Mock;
const mockFindFirst = prisma.user.findFirst as jest.Mock;

const AUTH_USER = {
  id: "mock-user-id",
  walletAddress: "pi:mockuser",
  piUid: "mock-pi-uid",
  piUsername: "mockuser",
  did: "did:axiom:axiomid.app:pi:mock-pi-uid",
  xp: 0,
  tier: "Beginner",
};

function mockPostRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/agent/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/agent/sign", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRequireAuth.mockResolvedValue({ error: null, user: AUTH_USER });
    mockCheckRateLimit.mockResolvedValue({ allowed: true, remaining: 99, resetAt: Date.now() + 60000 });
    mockDerive.mockReturnValue({ privateKey: "mock-private-key", publicKey: "mock-public-key" });
    mockSign.mockReturnValue("0x3a8fsignature");
    mockFindFirst.mockResolvedValue(null);
  });

  it("returns signature for authenticated user's own DID", async () => {
    const req = mockPostRequest({ payload: "hello world", did: "did:axiom:axiomid.app:pi:mock-pi-uid" });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.signature).toBe("0x3a8fsignature");
    expect(data.did).toBe("did:axiom:axiomid.app:pi:mock-pi-uid");
    expect(data.keyVersion).toBe(1);
    expect(mockDerive).toHaveBeenCalledWith("mock-pi-uid", "axiom-root");
    expect(mockSign).toHaveBeenCalledWith("hello world", "mock-private-key");
  });

  it("rejects signing for another user's DID with 403 FORBIDDEN (prevents signing oracle)", async () => {
    const req = mockPostRequest({ payload: "forged", did: "did:axiom:axiomid.app:pi:victim-uid" });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(403);
    expect(data.code).toBe("FORBIDDEN");
    expect(mockDerive).not.toHaveBeenCalled();
    expect(mockSign).not.toHaveBeenCalled();
  });

  it("rejects signing as did:axiom:issuer with 403 FORBIDDEN", async () => {
    const req = mockPostRequest({ payload: "forged issuer vc", did: "did:axiom:issuer" });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(403);
    expect(data.code).toBe("FORBIDDEN");
    expect(mockDerive).not.toHaveBeenCalled();
    expect(mockSign).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated requests with 401", async () => {
    mockRequireAuth.mockResolvedValue({
      error: new Response(JSON.stringify({ code: "UNAUTHORIZED" }), { status: 401 }),
      user: null,
    });

    const req = mockPostRequest({ payload: "hello", did: "did:axiom:axiomid.app:pi:mock-pi-uid" });
    const res = await POST(req);

    expect(res.status).toBe(401);
    expect(mockDerive).not.toHaveBeenCalled();
  });

  it("returns 400 for invalid DID format", async () => {
    const req = mockPostRequest({ payload: "hello", did: "invalid-did" });
    const res = await POST(req);

    expect(res.status).toBe(400);
  });

  it("returns 429 when rate limited", async () => {
    mockCheckRateLimit.mockResolvedValue({ allowed: false, remaining: 0, resetAt: Date.now() + 60000 });

    const req = mockPostRequest({ payload: "hello", did: "did:axiom:axiomid.app:pi:mock-pi-uid" });
    const res = await POST(req);

    expect(res.status).toBe(429);
  });

  it("returns 400 for missing payload", async () => {
    const req = mockPostRequest({ did: "did:axiom:axiomid.app:pi:mock-pi-uid" });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.code).toBe("VALIDATION_ERROR");
  });

  it("returns 400 for empty payload", async () => {
    const req = mockPostRequest({ payload: "", did: "did:axiom:axiomid.app:pi:mock-pi-uid" });
    const res = await POST(req);

    expect(res.status).toBe(400);
  });

  it("returns 400 for missing DID", async () => {
    const req = mockPostRequest({ payload: "hello" });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.code).toBe("VALIDATION_ERROR");
  });

  it("returns 400 for invalid JSON body", async () => {
    const req = new NextRequest("http://localhost/api/agent/sign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "not-json",
    });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.code).toBe("VALIDATION_ERROR");
  });

  it("returns 500 when signPayloadWithAgentKey throws", async () => {
    mockSign.mockImplementation(() => {
      throw new Error("Signing failed");
    });

    const req = mockPostRequest({ payload: "hello", did: "did:axiom:axiomid.app:pi:mock-pi-uid" });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(500);
    expect(data.code).toBe("INTERNAL_ERROR");
  });

  it("accepts user's persisted DB DID and derives key using DB user's piUid", async () => {
    mockFindFirst.mockResolvedValue({
      id: "mock-user-id",
      did: "did:axiom:pi:myusername",
      piUid: "db-pi-uid",
      piUsername: "myusername",
    });
    const req = mockPostRequest({ payload: "hello world", did: "did:axiom:pi:myusername" });
    const res = await POST(req);

    expect(res.status).toBe(200);
    expect(mockFindFirst).toHaveBeenCalledWith({
      where: { id: "mock-user-id" },
      select: { id: true, did: true, piUid: true, piUsername: true },
    });
    expect(mockDerive).toHaveBeenCalledWith("db-pi-uid", "axiom-root");
  });
});
