/**
 * Unit tests for POST & GET /api/stayx/bookings
 */

import { NextRequest } from "next/server";

jest.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      upsert: jest.fn().mockResolvedValue({ id: "usr-stayx-guest" }),
    },
    agentLog: {
      create: jest.fn().mockResolvedValue({
        id: "log-1",
        createdAt: new Date("2026-12-31T12:00:00.000Z"),
      }),
      findMany: jest.fn().mockResolvedValue([
        {
          id: "log-1",
          createdAt: new Date("2026-12-31T12:00:00.000Z"),
          metadata: JSON.stringify({
            bookingRef: "STX-20261231-ABCDEF",
            bookingType: "stay",
            itemTitle: "Downtown Burj View Sky Residence",
            guestName: "Mohamed",
            guestEmail: "traveler@example.com",
            checkInDate: "2027-01-10",
            checkOutDate: "2027-01-14",
            guests: 2,
            totalAmount: 1280,
            currency: "USD",
            emailDispatch: {
              delivered: true,
              fromAddress: "hotels@travel.axiomid.app",
              routedVia: "travel@axiomid.app",
              messageId: "cf-msg-123",
            },
          }),
        },
      ]),
    },
  },
}));

jest.mock("@/lib/auth-middleware", () => ({
  requireAuth: jest.fn().mockResolvedValue({ error: new Response("unauth", { status: 401 }) }),
}));

jest.mock("@/lib/rate-limiter", () => ({
  RATE_LIMITS: { authenticated: { limit: 30, windowSeconds: 60 } },
  checkRateLimit: jest.fn().mockResolvedValue({
    allowed: true,
    remaining: 29,
    resetAt: Date.now() + 60_000,
  }),
}));

jest.mock("@/lib/ip", () => ({
  getClientIp: jest.fn().mockReturnValue("127.0.0.1"),
}));

jest.mock("@/lib/logger", () => ({
  logger: {
    error: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
  },
}));

import { GET, POST } from "@/app/api/stayx/bookings/route";
import { checkRateLimit } from "@/lib/rate-limiter";

describe("/api/stayx/bookings", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = {
      ...originalEnv,
      STAYX_EMAIL_DOMAIN: "axiomid.app",
      CLOUDFLARE_BACKEND_URL: "https://axiomid-backend.example.workers.dev",
      SHARED_SECRET_TOKEN_VERCEL_CF: "test-shared-secret-token",
    };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("creates a hotel booking and dispatches Cloudflare Email alert via hotels@travel.axiomid.app", async () => {
    const fetchSpy = jest.spyOn(global, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          delivered: true,
          fromAddress: "hotels@travel.axiomid.app",
          routedVia: "travel@axiomid.app",
          messageId: "cf-email-001",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const req = new NextRequest("https://axiomid.app/api/stayx/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookingType: "stay",
        itemId: "stay-dxb-downtown",
        itemTitle: "Downtown Burj View Sky Residence",
        destination: "Dubai, UAE",
        guestName: "Mohamed Abdelaziz",
        guestEmail: "guest@example.com",
        guestPhone: "+96599506334",
        checkInDate: "2027-01-10",
        checkOutDate: "2027-01-13",
        guests: 2,
        nights: 3,
        totalUsd: 960,
        totalAmount: 960,
        currency: "USD",
        paymentMethod: "pay_at_property",
        locale: "ar",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      booking: {
        bookingRef: string;
        emailDispatch: { delivered: boolean; fromAddress: string; messageId?: string };
      };
    };

    expect(body.booking.bookingRef).toMatch(/^STX-\d{8}-[A-Z0-9]{6}$/);
    expect(body.booking.emailDispatch.delivered).toBe(true);
    expect(body.booking.emailDispatch.fromAddress).toBe("hotels@travel.axiomid.app");
    expect(body.booking.emailDispatch.messageId).toBe("cf-email-001");

    expect(fetchSpy).toHaveBeenCalledWith(
      "https://axiomid-backend.example.workers.dev/api/travel/booking-alert",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "X-Shared-Secret": "test-shared-secret-token",
        }),
      }),
    );
    fetchSpy.mockRestore();
  });

  it("rejects invalid payloads with 400 VALIDATION_ERROR", async () => {
    const req = new NextRequest("https://axiomid.app/api/stayx/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bookingType: "flight",
        guestName: "A",
        guestEmail: "not-an-email",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("returns 429 when rate limited", async () => {
    (checkRateLimit as jest.Mock).mockResolvedValueOnce({
      allowed: false,
      remaining: 0,
      resetAt: Date.now() + 30_000,
    });

    const req = new NextRequest("https://axiomid.app/api/stayx/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });

    const res = await POST(req);
    expect(res.status).toBe(429);
  });

  it("lists persisted StayX bookings via GET", async () => {
    const req = new NextRequest("https://axiomid.app/api/stayx/bookings", {
      method: "GET",
    });

    const res = await GET(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      bookings: Array<{ bookingRef: string }>;
    };
    expect(body.bookings).toHaveLength(1);
    expect(body.bookings[0].bookingRef).toBe("STX-20261231-ABCDEF");
  });
});
