/**
 * @jest-environment node
 */

jest.mock("@/lib/rate-limiter", () => ({
  checkRateLimit: jest.fn(),
  RATE_LIMITS: {
    authenticated: { windowMs: 60_000, maxRequests: 100 },
    public: { windowMs: 60_000, maxRequests: 60 },
  },
}));

jest.mock("@/lib/logger", () => ({
  logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn() },
}));

const mockTx = {
  action: {
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  user: {
    update: jest.fn(),
  },
  userAgent: {
    update: jest.fn(),
  },
};

jest.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: jest.fn() },
    userAgent: { findUnique: jest.fn() },
    action: { findFirst: jest.fn() },
    $transaction: jest.fn((fn: (tx: typeof mockTx) => unknown) => fn(mockTx)),
  },
}));

import { NextRequest } from "next/server";
import { POST as AipPost, GET as AipGet } from "@/app/api/pi/aip/signin/route";
import { POST as KyaPost, GET as KyaGet } from "@/app/api/pi/kya/register/route";
import { checkRateLimit } from "@/lib/rate-limiter";
import { requireAuth } from "@/lib/auth-middleware";
import { prisma } from "@/lib/prisma";

const mockCheckRateLimit = checkRateLimit as jest.Mock;
const mockRequireAuth = requireAuth as jest.Mock;

const TEST_USER_ID = "11111111-1111-4111-8111-111111111111";
const TEST_PARENT_HASH = "a".repeat(64);

describe("AIP Signin & KYA Register P0 security fixes", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.SOVEREIGN_KEY_SALT = "test-sovereign-salt-123";
    mockCheckRateLimit.mockResolvedValue({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 });
    mockRequireAuth.mockResolvedValue({
      error: null,
      user: {
        id: TEST_USER_ID,
        walletAddress: "pi:pioneer1",
        piUid: "pi-uid-1",
        piUsername: "pioneer1",
        did: "did:axiom:pi:pi-uid-1",
        xp: 100,
        tier: "Citizen",
      },
    });
  });

  it("POST /api/pi/aip/signin produces a real 128-hex Ed25519 signature and updates existing action cleanly without P2002", async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: TEST_USER_ID,
      piUid: "pi-uid-1",
      piUsername: "pioneer1",
      walletAddress: "pi:pioneer1",
      did: "did:axiom:pi:pi-uid-1",
      didMethod: "did:axiom",
      agent: null,
    });
    // Simulate existing action on repeat call (previously crashed with P2002)
    mockTx.action.findFirst
      .mockResolvedValueOnce({ id: "act-existing", hash: TEST_PARENT_HASH, parentHash: "0".repeat(64), timestamp: new Date() })
      .mockResolvedValueOnce({ hash: TEST_PARENT_HASH });
    mockTx.action.update.mockResolvedValue({ hash: "b".repeat(64), timestamp: new Date() });
    mockTx.user.update.mockResolvedValue({});

    const req = new NextRequest("https://axiomid.app/api/pi/aip/signin", { method: "POST" });
    const res = await AipPost(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.aipIdentity.proof.proofValue).toMatch(/^[0-9a-f]{128}$/);
    expect(data.aipIdentity.proof.proofValue).not.toContain("signed-by:");
    expect(mockTx.action.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "act-existing" } }),
    );
    expect(mockTx.action.create).not.toHaveBeenCalled();
  });

  it("GET /api/pi/aip/signin redacts raw piUid and walletAddress", async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: TEST_USER_ID,
      did: "did:axiom:pi:pi-uid-1",
      piUid: "pi-uid-1",
      piUsername: "pioneer1",
      walletAddress: "GSECRETWALLET",
      kycStatus: "VERIFIED",
      agent: null,
    });
    (prisma.action.findFirst as jest.Mock).mockResolvedValue({ hash: "h1", timestamp: new Date() });

    const req = new NextRequest("https://axiomid.app/api/pi/aip/signin?did=did:axiom:pi:pi-uid-1");
    const res = await AipGet(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.piUid).toBeUndefined();
    expect(data.walletAddress).toBeUndefined();
    expect(data.kycUidHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("POST /api/pi/kya/register rejects unverified KYC users with 403 FORBIDDEN", async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: TEST_USER_ID,
      piUid: "pi-uid-1",
      kycStatus: "NONE",
      agent: { id: "agent-1", publicId: "pub-1" },
      stamps: [],
    });

    const req = new NextRequest("https://axiomid.app/api/pi/kya/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agentId: "agent-1" }),
    });
    const res = await KyaPost(req);
    const data = await res.json();

    expect(res.status).toBe(403);
    expect(data.code).toBe("FORBIDDEN");
  });

  it("POST /api/pi/kya/register issues real Ed25519 signature for VERIFIED KYC user and handles repeat call", async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: TEST_USER_ID,
      piUid: "pi-uid-1",
      did: "did:axiom:pi:pi-uid-1",
      kycStatus: "VERIFIED",
      agent: { id: "agent-1", publicId: "pub-1" },
      stamps: [{ type: "vc_anchored" }],
    });
    (prisma.userAgent.findUnique as jest.Mock).mockResolvedValue({
      id: "agent-1",
      userId: TEST_USER_ID,
      publicId: "pub-1",
    });
    mockTx.action.findFirst
      .mockResolvedValueOnce({ id: "kya-existing" })
      .mockResolvedValueOnce({ hash: TEST_PARENT_HASH });
    mockTx.action.update.mockResolvedValue({});
    mockTx.userAgent.update.mockResolvedValue({});

    const req = new NextRequest("https://axiomid.app/api/pi/kya/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agentId: "agent-1" }),
    });
    const res = await KyaPost(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.kya.proof.proofValue).toMatch(/^[0-9a-f]{128}$/);
    expect(data.kya.proof.proofValue).not.toContain("signed-by:");
    expect(data.kya.stamps).toContain("vc_anchored");
    expect(mockTx.action.update).toHaveBeenCalled();
  });

  it("GET /api/pi/kya/register redacts raw piUid", async () => {
    (prisma.userAgent.findUnique as jest.Mock).mockResolvedValue({
      id: "agent-1",
      publicId: "pub-1",
      name: "Agent",
      did: "did:axiom:kya:pub-1",
      userId: "user-1",
      user: { id: "user-1", piUid: "pi-uid-1" },
    });
    (prisma.action.findFirst as jest.Mock).mockResolvedValue(null);

    const req = new NextRequest("https://axiomid.app/api/pi/kya/register?agentId=agent-1");
    const res = await KyaGet(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.piUid).toBeUndefined();
    expect(data.kycUidHash).toMatch(/^[0-9a-f]{64}$/);
  });
});
