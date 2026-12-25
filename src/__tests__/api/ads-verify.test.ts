/**
 * @jest-environment node
 */
import { POST } from "@/app/api/pi/ads/verify/route";

jest.mock("@/lib/auth-middleware", () => ({
  requireAuth: jest.fn().mockResolvedValue({ user: { id: "user-1" }, error: null }),
}));

jest.mock("@/lib/rate-limiter", () => ({
  checkRateLimit: jest.fn().mockResolvedValue({ allowed: true, remaining: 9, resetAt: Date.now() + 60000 }),
  RATE_LIMITS: { payment: { limit: 10, windowMs: 60000 } },
}));

jest.mock("@/lib/ip", () => ({
  getClientIp: jest.fn().mockReturnValue("127.0.0.1"),
}));

jest.mock("@/lib/prisma", () => ({
  prisma: {
    $queryRaw: jest.fn().mockResolvedValue([]),
    $transaction: jest.fn(),
  },
}));

describe("POST /api/pi/ads/verify input validation", () => {
  it.each(["../payments/123", "abc%def", "ad with spaces", "a", "../../secret"])(
    "rejects unsafe adId %s with 400",
    async (badAdId) => {
      const req = new Request("https://axiomid.app/api/pi/ads/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ adId: badAdId }),
      });

      const res = await POST(req as never);
      expect(res.status).toBe(400);
    },
  );
});
