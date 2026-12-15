/**
 * @jest-environment node
 *
 * Tests for src/app/api/stellar/anchor/route.ts
 */

jest.mock("@/lib/auth-middleware", () => ({
  requireAuth: jest.fn(),
}));

jest.mock("@/lib/prisma", () => ({
  prisma: {
    stamp: {
      updateMany: jest.fn(),
      create: jest.fn(),
    },
  },
}));

jest.mock("@/lib/rate-limiter", () => ({
  checkRateLimit: jest.fn(),
  RATE_LIMITS: {
    authenticated: { windowMs: 60_000, maxRequests: 100 },
  },
}));

jest.mock("@/lib/ip", () => ({
  getClientIp: jest.fn(() => "127.0.0.1"),
}));

jest.mock("@/lib/logger", () => ({
  logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn() },
}));

jest.mock("@/lib/stellar-anchoring", () => ({
  buildAnchorTransaction: jest.fn(),
  computeVcHash: jest.fn(() => "a".repeat(64)),
  submitSignedAnchorXdr: jest.fn(),
}));

jest.mock("@/lib/vc", () => ({
  verifyIssuedCredential: jest.fn(),
}));

import { POST } from "@/app/api/stellar/anchor/route";
import { requireAuth } from "@/lib/auth-middleware";
import { checkRateLimit } from "@/lib/rate-limiter";
import { buildAnchorTransaction, submitSignedAnchorXdr } from "@/lib/stellar-anchoring";
import { verifyIssuedCredential } from "@/lib/vc";
import { prisma } from "@/lib/prisma";

const mockRequireAuth = requireAuth as jest.Mock;
const mockCheckRateLimit = checkRateLimit as jest.Mock;
const mockBuildAnchor = buildAnchorTransaction as jest.Mock;
const mockSubmitSignedXdr = submitSignedAnchorXdr as jest.Mock;
const mockVerifyVc = verifyIssuedCredential as jest.Mock;
const mockPrisma = prisma as jest.Mocked<typeof prisma>;

const mockUser = {
  id: "user-123",
  did: "did:axiom:pi:user123",
  walletAddress: "G" + "A".repeat(55),
  piUid: "pi-123",
  piUsername: "testuser",
  xp: 100,
  tier: "citizen",
};

const VALID_STELLAR_ADDRESS = "G" + "A".repeat(55);
const VALID_SIGNED_XDR = "AAAAAgAAAABvalidSignedStellarTransactionXdrBase64Payload==";

function mockRequest(body?: unknown) {
  return new Request("http://localhost/api/stellar/anchor", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  }) as never;
}

describe("POST /api/stellar/anchor", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCheckRateLimit.mockResolvedValue({
      allowed: true,
      remaining: 99,
      resetAt: Date.now() + 60000,
    });
    mockRequireAuth.mockResolvedValue({ error: null, user: mockUser });
    mockVerifyVc.mockReturnValue(true);
  });

  it("returns 401 without auth", async () => {
    mockRequireAuth.mockResolvedValue({
      error: { status: 401, json: async () => ({ code: "UNAUTHORIZED" }) },
      user: null,
    });

    const req = mockRequest({ signedVc: {}, signedXdr: VALID_SIGNED_XDR });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(401);
    expect(data.code).toBe("UNAUTHORIZED");
  });

  it("returns 429 when rate limited", async () => {
    mockCheckRateLimit.mockResolvedValue({
      allowed: false,
      remaining: 0,
      resetAt: Date.now() + 60000,
    });

    const req = mockRequest({ signedVc: {}, signedXdr: VALID_SIGNED_XDR });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(429);
    expect(data.code).toBe("RATE_LIMITED");
  });

  it("rejects raw userSecretKey payloads with 400 (Zero Raw Keys Policy)", async () => {
    const req = mockRequest({
      signedVc: { credentialSubject: { id: mockUser.did } },
      userSecretKey: "S" + "A".repeat(55),
    });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.code).toBe("VALIDATION_ERROR");
    expect(data.error).toContain("Zero Raw Keys Policy");
    expect(mockSubmitSignedXdr).not.toHaveBeenCalled();
  });

  it("returns 400 for missing fields", async () => {
    const req = mockRequest({});
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.code).toBe("VALIDATION_ERROR");
  });

  it("returns 403 when VC subject does not match authenticated user or user has no DID", async () => {
    const req1 = mockRequest({
      signedVc: { credentialSubject: { id: "did:axiom:pi:other" } },
      signedXdr: VALID_SIGNED_XDR,
    });
    expect((await POST(req1)).status).toBe(403);

    mockRequireAuth.mockResolvedValue({ error: null, user: { ...mockUser, did: null } });
    const req2 = mockRequest({
      signedVc: { credentialSubject: {} },
      signedXdr: VALID_SIGNED_XDR,
    });
    expect((await POST(req2)).status).toBe(403);
  });

  it("returns 403 when VC cryptographic signature fails verification", async () => {
    mockVerifyVc.mockReturnValue(false);
    const req = mockRequest({
      signedVc: { credentialSubject: { id: mockUser.did } },
      signedXdr: VALID_SIGNED_XDR,
    });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(403);
    expect(data.code).toBe("FORBIDDEN");
    expect(mockSubmitSignedXdr).not.toHaveBeenCalled();
  });

  it("prepares an unsigned XDR when stellarAddress is provided (Mode 1)", async () => {
    mockBuildAnchor.mockResolvedValue({ toXDR: () => "UNSIGNED_XDR_BASE64" });

    const req = mockRequest({
      signedVc: { credentialSubject: { id: mockUser.did } },
      stellarAddress: VALID_STELLAR_ADDRESS,
    });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.status).toBe("unsigned");
    expect(data.unsignedXdr).toBe("UNSIGNED_XDR_BASE64");
    expect(data.memo).toBe("a".repeat(28));
  });

  it("submits client-signed XDR and creates vc_anchored stamp when updateMany returns count 0", async () => {
    const mockResult = {
      txHash: "a".repeat(64),
      stellarTxId: "tx123",
      memo: "a".repeat(28),
      timestamp: "2026-01-01T00:00:00.000Z",
    };
    mockSubmitSignedXdr.mockResolvedValue(mockResult);
    (mockPrisma.stamp.updateMany as jest.Mock).mockResolvedValue({ count: 0 });
    (mockPrisma.stamp.create as jest.Mock).mockResolvedValue({ id: "stamp-1" });

    const req = mockRequest({
      signedVc: { credentialSubject: { id: mockUser.did } },
      signedXdr: VALID_SIGNED_XDR,
    });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.stellarTxId).toBe("tx123");
    expect(mockPrisma.stamp.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: mockUser.id,
          type: "vc_anchored",
          provider: "stellar",
          xpAwarded: 50,
        }),
      }),
    );
  });

  it("updates existing vc_anchored stamp without calling create when updateMany returns count 1", async () => {
    const mockResult = {
      txHash: "a".repeat(64),
      stellarTxId: "tx456",
      memo: "a".repeat(28),
      timestamp: "2026-01-01T00:00:00.000Z",
    };
    mockSubmitSignedXdr.mockResolvedValue(mockResult);
    (mockPrisma.stamp.updateMany as jest.Mock).mockResolvedValue({ count: 1 });

    const req = mockRequest({
      signedVc: { credentialSubject: { id: mockUser.did } },
      signedXdr: VALID_SIGNED_XDR,
    });
    const res = await POST(req);

    expect(res.status).toBe(200);
    expect(mockPrisma.stamp.create).not.toHaveBeenCalled();
  });

  it("returns 500 when submitSignedAnchorXdr throws", async () => {
    mockSubmitSignedXdr.mockRejectedValue(new Error("Stellar network error"));

    const req = mockRequest({
      signedVc: { credentialSubject: { id: mockUser.did } },
      signedXdr: VALID_SIGNED_XDR,
    });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(500);
    expect(data.code).toBe("INTERNAL_ERROR");
  });
});
