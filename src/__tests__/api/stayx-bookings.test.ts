/**
 * Unit tests for POST & GET /api/stayx/bookings (Alpha Travel)
 */

import { NextRequest } from "next/server";

const TEST_SID = "test-guest-session-id-123456";

jest.mock("@/lib/prisma", () => {
  const cryptoMod = jest.requireActual<typeof import("node:crypto")>("node:crypto");
  const mockSidHash = cryptoMod
    .createHash("sha256")
    .update("test-guest-session-id-123456")
    .digest("hex");

  return {
    prisma: {
      user: {
        upsert: jest.fn().mockResolvedValue({ id: "usr-stayx-guest" }),
      },
      agentLog: {
        create: jest.fn().mockResolvedValue({
          id: "log-1",
          createdAt: new Date("2027-01-01T00:00:00.000Z"),
        }),
        findMany: jest.fn().mockResolvedValue([
          {
            id: "log-1",
            createdAt: new Date("2027-01-01T00:00:00.000Z"),
            metadata: JSON.stringify({
              bookingRef: "ALP-20270101-ABCDEF",
              bookingType: "stay",
              itemTitle: "Atlantis, The Palm (Dubai)",
              guestName: "Mohamed",
              guestEmail: "traveler@example.com",
              guestPhone: "+17706160211",
              checkInDate: "2027-01-10",
              checkOutDate: "2027-01-14",
              guests: 2,
              totalAmount: 1944,
              currency: "USD",
              paymentMethod: "zelle",
              sessionHash: mockSidHash,
              emailDispatch: {
                delivered: true,
                fromAddress: "hotels@travel.axiomid.app",
                routedVia: "travel@axiomid.app",
                messageId: "cf-msg-123",
              },
            }),
          },
          {
            id: "log-2",
            createdAt: new Date("2027-01-01T00:00:00.000Z"),
            metadata: JSON.stringify({
              bookingRef: "ALP-20270101-OTHER1",
              bookingType: "flight",
              itemTitle: "Private Guest Booking",
              guestName: "Other Guest",
              guestEmail: "other@example.com",
              guestPhone: "+96599999999",
              sessionHash: "other-hash",
            }),
          },
        ]),
      },
    },
  };
});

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

const VALID_PAYLOAD = {
  bookingType: "stay",
  itemId: "xotelo-g295424-d1022759",
  itemTitle: "Atlantis, The Palm (Dubai)",
  destination: "Dubai, UAE",
  guestName: "Mohamed Abdelaziz",
  guestEmail: "guest@example.com",
  guestPhone: "+17706160211",
  checkInDate: "2027-01-10",
  checkOutDate: "2027-01-13",
  guests: 2,
  nights: 3,
  totalUsd: 1341,
  totalAmount: 1341,
  currency: "USD",
  paymentMethod: "zelle",
  zelleSender: "Mohamed Abdelaziz",
  liveSource: "Booking.com via Xotelo",
  locale: "ar",
};

describe("/api/stayx/bookings (Alpha Travel)", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = {
      ...originalEnv,
      STAYX_EMAIL_DOMAIN: "axiomid.app",
      CLOUDFLARE_BACKEND_URL: "https://backend.axiomid.app",
      SHARED_SECRET_TOKEN_VERCEL_CF: "test-shared-secret-token",
      RESEND_API_KEY: "re_test_key",
    };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("creates an ALP booking and dispatches Cloudflare Email alert", async () => {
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

    const req = new NextRequest("https://axiomid.app/api/alpha-travel/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(VALID_PAYLOAD),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(res.cookies.get("alpha_travel_sid")?.value).toBeTruthy();

    const body = (await res.json()) as {
      booking: {
        bookingRef: string;
        emailDispatch: { delivered: boolean; fromAddress: string; messageId?: string };
      };
    };

    expect(body.booking.bookingRef).toMatch(/^ALP-\d{8}-[A-Z0-9]{6}$/);
    expect(body.booking.emailDispatch.delivered).toBe(true);
    expect(body.booking.emailDispatch.fromAddress).toBe("hotels@travel.axiomid.app");
    expect(body.booking.emailDispatch.messageId).toBe("cf-email-001");

    expect(fetchSpy).toHaveBeenCalledWith(
      "https://backend.axiomid.app/api/travel/booking-alert",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "X-Shared-Secret": "test-shared-secret-token",
        }),
      }),
    );
    fetchSpy.mockRestore();
  });

  it("falls back to Resend API when Cloudflare Worker returns HTTP 403", async () => {
    const fetchSpy = jest
      .spyOn(global, "fetch")
      .mockResolvedValueOnce(new Response("error code: 1050", { status: 403 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "resend-msg-789" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const req = new NextRequest("https://axiomid.app/api/alpha-travel/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...VALID_PAYLOAD,
        paymentMethod: "credit_card",
        cardBrand: "visa",
        cardholderName: "Mohamed Abdelaziz",
        cardLast4: "4242",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      booking: {
        emailDispatch: { delivered: boolean; routedVia: string; messageId?: string };
      };
    };
    expect(body.booking.emailDispatch.delivered).toBe(true);
    expect(body.booking.emailDispatch.routedVia).toBe("Resend API");
    expect(body.booking.emailDispatch.messageId).toBe("resend-msg-789");
    fetchSpy.mockRestore();
  });

  it("rejects missing WhatsApp phone number with 400", async () => {
    const req = new NextRequest("https://axiomid.app/api/alpha-travel/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...VALID_PAYLOAD,
        guestPhone: "",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("rejects raw 16-digit credit card numbers inside notes (PCI-DSS guard)", async () => {
    const req = new NextRequest("https://axiomid.app/api/alpha-travel/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...VALID_PAYLOAD,
        paymentMethod: "credit_card",
        notes: "My card is 4111 1111 1111 1111 exp 12/29",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error?: string };
    expect(body.error).toContain("PCI-DSS");
  });

  it("returns 429 when rate limited", async () => {
    (checkRateLimit as jest.Mock).mockResolvedValueOnce({
      allowed: false,
      remaining: 0,
      resetAt: Date.now() + 30_000,
    });

    const req = new NextRequest("https://axiomid.app/api/alpha-travel/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });

    const res = await POST(req);
    expect(res.status).toBe(429);
  });

  it("returns empty array for unauthenticated GET without alpha_travel_sid cookie (no PII leak)", async () => {
    const req = new NextRequest("https://axiomid.app/api/alpha-travel/bookings", {
      method: "GET",
    });

    const res = await GET(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { bookings: unknown[] };
    expect(body.bookings).toEqual([]);
  });

  it("returns only matching session bookings and strips sessionHash when cookie is set", async () => {
    const req = new NextRequest("https://axiomid.app/api/alpha-travel/bookings", {
      method: "GET",
      headers: { cookie: `alpha_travel_sid=${TEST_SID}` },
    });

    const res = await GET(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      bookings: Array<{ bookingRef: string; sessionHash?: string }>;
    };
    expect(body.bookings).toHaveLength(1);
    expect(body.bookings[0].bookingRef).toBe("ALP-20270101-ABCDEF");
    expect(body.bookings[0].sessionHash).toBeUndefined();
  });
});
