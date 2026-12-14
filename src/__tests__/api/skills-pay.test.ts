/**
 * @jest-environment node
 */

jest.mock("@/lib/rate-limiter", () => ({
  checkRateLimit: jest.fn(),
  RATE_LIMITS: { authenticated: { windowMs: 60_000, maxRequests: 100 } },
}));

jest.mock("@/lib/logger", () => ({
  logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn() },
}));

jest.mock("@/lib/prisma", () => ({
  prisma: {
    skill: { findUnique: jest.fn() },
    piPayment: { findFirst: jest.fn() },
  },
}));

import { NextRequest } from "next/server";
import { POST } from "@/app/api/skills/[slug]/pay/route";
import { checkRateLimit } from "@/lib/rate-limiter";
import { requireAuth } from "@/lib/auth-middleware";
import { prisma } from "@/lib/prisma";

const mockCheckRateLimit = checkRateLimit as jest.Mock;
const mockRequireAuth = requireAuth as jest.Mock;
const mockFindSkill = prisma.skill.findUnique as jest.Mock;
const mockFindPayment = prisma.piPayment.findFirst as jest.Mock;

function makeRequest(body: unknown): NextRequest {
  return new NextRequest("https://axiomid.app/api/skills/pro-skill/pay", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/skills/[slug]/pay", () => {
  const paidSkill = {
    id: "skill-uuid-1",
    slug: "pro-skill",
    name: "Pro Skill",
    pricePi: 5,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockCheckRateLimit.mockResolvedValue({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 });
    mockRequireAuth.mockResolvedValue({
      error: null,
      user: {
        id: "user-owner",
        walletAddress: "pi:owner",
        piUid: "pi-owner",
        piUsername: "owner",
        did: "did:axiom:pi:pi-owner",
        xp: 0,
        tier: "Citizen",
      },
    });
    mockFindSkill.mockResolvedValue(paidSkill);
  });

  it("queries piPayment scoped to authenticated userId, RELEASED status, and unconsumed payment", async () => {
    mockFindPayment.mockResolvedValue({
      id: "row-1",
      paymentId: "pay-123",
      userId: "user-owner",
      amount: 5,
      status: "RELEASED",
      consumedByInstallationId: null,
      metadata: JSON.stringify({ skillId: "skill-uuid-1" }),
    });

    const res = await POST(makeRequest({ paymentId: "pay-123" }), {
      params: Promise.resolve({ slug: "pro-skill" }),
    });
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.access).toBe("granted");
    expect(mockFindPayment).toHaveBeenCalledWith({
      where: {
        paymentId: "pay-123",
        userId: "user-owner",
        status: "RELEASED",
        consumedByInstallationId: null,
      },
    });
  });

  it("accepts metadata matching skillSlug", async () => {
    mockFindPayment.mockResolvedValue({
      id: "row-2",
      paymentId: "pay-456",
      userId: "user-owner",
      amount: 10,
      status: "RELEASED",
      consumedByInstallationId: null,
      metadata: JSON.stringify({ skillSlug: "pro-skill" }),
    });

    const res = await POST(makeRequest({ paymentId: "pay-456" }), {
      params: Promise.resolve({ slug: "pro-skill" }),
    });
    expect(res.status).toBe(200);
  });

  it("rejects underpaid payment (amount < skill.pricePi) with 402", async () => {
    mockFindPayment.mockResolvedValue({
      id: "row-3",
      paymentId: "pay-cheap",
      userId: "user-owner",
      amount: 1,
      status: "RELEASED",
      consumedByInstallationId: null,
      metadata: JSON.stringify({ skillId: "skill-uuid-1" }),
    });

    const res = await POST(makeRequest({ paymentId: "pay-cheap" }), {
      params: Promise.resolve({ slug: "pro-skill" }),
    });
    const data = await res.json();
    expect(res.status).toBe(402);
    expect(data.code).toBe("PAYMENT_INVALID");
  });

  it("rejects payment with missing or corrupt metadata with 402 PAYMENT_MISMATCH", async () => {
    for (const badMeta of [null, "not-json", "{}", JSON.stringify({ skillId: "other-id" }), JSON.stringify({ skillSlug: "other-slug" })]) {
      mockFindPayment.mockResolvedValue({
        id: "row-bad",
        paymentId: "pay-bad",
        userId: "user-owner",
        amount: 5,
        status: "RELEASED",
        consumedByInstallationId: null,
        metadata: badMeta,
      });

      const res = await POST(makeRequest({ paymentId: "pay-bad" }), {
        params: Promise.resolve({ slug: "pro-skill" }),
      });
      const data = await res.json();
      expect(res.status).toBe(402);
      expect(data.code).toBe("PAYMENT_MISMATCH");
    }
  });

  it("rejects payment owned by another user or already consumed when findFirst returns null", async () => {
    mockFindPayment.mockResolvedValue(null);

    const res = await POST(makeRequest({ paymentId: "stolen-or-consumed" }), {
      params: Promise.resolve({ slug: "pro-skill" }),
    });
    const data = await res.json();
    expect(res.status).toBe(402);
    expect(data.code).toBe("PAYMENT_VERIFICATION_FAILED");
  });

  it("returns 402 payment details when paymentId is omitted", async () => {
    const res = await POST(makeRequest({}), {
      params: Promise.resolve({ slug: "pro-skill" }),
    });
    const data = await res.json();
    expect(res.status).toBe(402);
    expect(data.pricePi).toBe(5);
  });
});
