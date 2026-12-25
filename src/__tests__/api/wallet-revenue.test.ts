/**
 * @jest-environment node
 */
import { GET } from "@/app/api/wallet/revenue/route";
import { prisma } from "@/lib/prisma";

jest.mock("@/lib/auth-middleware", () => ({
  requireAuth: jest.fn().mockResolvedValue({
    user: { id: "user-1", walletAddress: "pi:pioneer1" },
    error: null,
  }),
}));

jest.mock("@/lib/rate-limiter", () => ({
  checkRateLimit: jest.fn().mockResolvedValue({ allowed: true, resetAt: Date.now() + 60000 }),
  RATE_LIMITS: { authenticated: { limit: 100, windowMs: 60000 } },
}));

jest.mock("@/lib/ip", () => ({
  getClientIp: jest.fn().mockReturnValue("127.0.0.1"),
}));

jest.mock("@/lib/prisma", () => ({
  prisma: {
    piPayment: {
      findMany: jest.fn(),
    },
  },
}));

describe("GET /api/wallet/revenue", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    const { requireAuth } = await import("@/lib/auth-middleware");
    (requireAuth as jest.Mock).mockResolvedValueOnce({
      user: null,
      error: new Response("Unauthorized", { status: 401 }),
    });

    const res = await GET(new Request("https://axiomid.app/api/wallet/revenue") as never);
    expect(res.status).toBe(401);
  });

  it("aggregates real PiPayment records honestly (no mocks)", async () => {
    (prisma.piPayment.findMany as jest.Mock).mockResolvedValueOnce([
      {
        id: "p1",
        paymentId: "pay-1",
        txid: "tx-1",
        amount: 1,
        memo: "Activate agent: Navigator",
        status: "RELEASED",
        network: "pi",
        createdAt: new Date("2026-12-25T20:00:00Z"),
      },
      {
        id: "p2",
        paymentId: "pay-2",
        txid: null,
        amount: 2.5,
        memo: "Skill escrow",
        status: "ESCROWED",
        network: "pi",
        createdAt: new Date("2026-12-25T19:00:00Z"),
      },
      {
        id: "p3",
        paymentId: "pay-3",
        txid: null,
        amount: 0.5,
        memo: "Pending",
        status: "PENDING",
        network: "pi",
        createdAt: new Date("2026-12-25T18:00:00Z"),
      },
    ]);

    const res = await GET(new Request("https://axiomid.app/api/wallet/revenue") as never);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.walletAddress).toBe("pi:pioneer1");
    expect(body.totalReleasedPi).toBe(1);
    expect(body.totalEscrowedPi).toBe(2.5);
    expect(body.totalPendingPi).toBe(0.5);
    expect(body.totalTransactions).toBe(3);
    expect(body.transactions).toHaveLength(3);
  });

  it("returns zeroes when the user has no payments", async () => {
    (prisma.piPayment.findMany as jest.Mock).mockResolvedValueOnce([]);
    const res = await GET(new Request("https://axiomid.app/api/wallet/revenue") as never);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.totalReleasedPi).toBe(0);
    expect(body.totalTransactions).toBe(0);
    expect(body.transactions).toEqual([]);
  });
});
