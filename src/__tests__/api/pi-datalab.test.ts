/**
 * @jest-environment node
 */

jest.mock("@/lib/auth-middleware", () => ({
  requireAuth: jest.fn(),
}));

jest.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    xpLedger: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

jest.mock("@/lib/rate-limiter", () => ({
  checkRateLimit: jest.fn(),
  RATE_LIMITS: {
    anonymous: { windowMs: 60_000, maxRequests: 100 },
    authenticated: { windowMs: 60_000, maxRequests: 100 },
  },
}));

jest.mock("@/lib/ip", () => ({
  getClientIp: jest.fn(() => "127.0.0.1"),
}));

jest.mock("@/lib/logger", () => ({
  logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn() },
}));

import { NextRequest } from "next/server";
import { GET as getEvals } from "@/app/api/evals/route";
import { POST as submitDataLab } from "@/app/api/pi/datalab/submit/route";
import { requireAuth } from "@/lib/auth-middleware";
import { checkRateLimit } from "@/lib/rate-limiter";
import { prisma } from "@/lib/prisma";

const mockRequireAuth = requireAuth as jest.Mock;
const mockCheckRateLimit = checkRateLimit as jest.Mock;
const mockPrisma = prisma as jest.Mocked<typeof prisma>;

describe("Pi DataLab <-> earn.axiomid.app <-> /api/evals bridge", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCheckRateLimit.mockResolvedValue({
      allowed: true,
      remaining: 99,
      resetAt: Date.now() + 60_000,
    });
  });

  it("GET /api/evals lists KYA-gated Pi DataLab Truth-Check & Agent Eval tasks bridged with earn.axiomid.app", async () => {
    const req = new NextRequest("http://localhost/api/evals");
    const res = await getEvals(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.bridge).toBe("pi-datalab-earn");
    expect(data.earnExchangeUrl).toBe("https://earn.axiomid.app");
    expect(data.dataLabUrl).toBe("https://datalab.minepi.com");
    expect(data.requiresKyaVerified).toBe(true);
    expect(data.tasks.some((t: { id: string }) => t.id === "datalab_truth_check_201")).toBe(true);
  });

  it("POST /api/pi/datalab/submit rejects non-KYA-verified users with 403", async () => {
    mockRequireAuth.mockResolvedValue({
      error: null,
      user: { id: "u-pending", piUid: "uid-pending" },
    });
    (mockPrisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: "u-pending",
      piUid: "uid-pending",
      kycStatus: "PENDING",
      xp: 0,
      tier: "Visitor",
    });

    const req = new NextRequest("http://localhost/api/pi/datalab/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        taskId: "datalab_truth_check_201",
        verdict: "pass",
        notes: "Verified /llms.txt and /agent.json claims match.",
      }),
    });
    const res = await submitDataLab(req);
    const data = await res.json();

    expect(res.status).toBe(403);
    expect(data.code).toBe("FORBIDDEN");
  });

  it("POST /api/pi/datalab/submit settles transparent PI/XP rewards for KYA-verified Pioneers", async () => {
    mockRequireAuth.mockResolvedValue({
      error: null,
      user: { id: "u-verified", piUid: "uid-verified-42" },
    });
    (mockPrisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: "u-verified",
      piUid: "uid-verified-42",
      kycStatus: "VERIFIED",
      xp: 120,
      tier: "Citizen",
    });
    (mockPrisma.xpLedger.findFirst as jest.Mock).mockResolvedValue(null);
    (mockPrisma.$transaction as jest.Mock).mockImplementation(async (cb) => {
      return cb({
        xpLedger: { create: jest.fn().mockResolvedValue({ id: "led-1" }) },
        user: { update: jest.fn().mockResolvedValue({}) },
      });
    });

    const req = new NextRequest("http://localhost/api/pi/datalab/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        taskId: "datalab_truth_check_201",
        verdict: "pass",
        notes: "Truth-check passed with 100% schema fidelity.",
        evalScore: 100,
      }),
    });
    const res = await submitDataLab(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.status).toBe("settled");
    expect(data.settlement.pioneerDid).toBe("did:axiom:pi:uid-verified-42");
    expect(data.settlement.rewardPi).toBe(2.5);
    expect(data.settlement.settlementChannel).toBe("earn.axiomid.app");
    expect(data.xpEarned).toBe(75);
    expect(data.newBalance).toBe(195);
  });
});
