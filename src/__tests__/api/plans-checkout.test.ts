import { POST } from "@/app/api/plans/checkout/route";
import { NextRequest } from "next/server";
import { logger } from "@/lib/logger";
import { requireAuth } from "@/lib/auth-middleware";
import { checkRateLimit } from "@/lib/rate-limiter";
import { prisma } from "@/lib/prisma";

jest.mock("@/lib/logger", () => ({
  logger: { info: jest.fn(), error: jest.fn() },
}));

jest.mock("@/lib/rate-limiter", () => ({
  checkRateLimit: jest.fn(),
  RATE_LIMITS: { authenticated: { windowMs: 60_000, maxRequests: 100 } },
}));

jest.mock("@/lib/prisma", () => ({
  prisma: {
    piPayment: {
      findMany: jest.fn(),
      updateMany: jest.fn(),
    },
  },
}));

const mockRequireAuth = requireAuth as jest.Mock;
const mockCheckRateLimit = checkRateLimit as jest.Mock;
const mockFindMany = prisma.piPayment.findMany as jest.Mock;
const mockUpdateMany = prisma.piPayment.updateMany as jest.Mock;

function makeRequest(plan?: string, body?: unknown, queryExtra = ""): NextRequest {
  const qs = [plan ? `plan=${plan}` : "", queryExtra].filter(Boolean).join("&");
  const url = qs
    ? `https://axiomid.app/api/plans/checkout?${qs}`
    : "https://axiomid.app/api/plans/checkout";
  return new NextRequest(url, {
    method: "POST",
    headers: {
      "x-forwarded-for": "203.0.113.7",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: body !== undefined ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
  });
}

describe("POST /api/plans/checkout", () => {
  const OLD_ENV = { ...process.env };
  let fetchMock: jest.Mock;

  beforeEach(() => {
    process.env = { ...OLD_ENV, GHOST_API_KEY: "ghost_test_key" };
    fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: "db_abc123", name: "aura-creator-1", size: "1x", connection_string: "postgres://secret" }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;
    jest.clearAllMocks();
    mockCheckRateLimit.mockResolvedValue({ allowed: true, remaining: 99, resetAt: Date.now() + 60_000 });
    mockRequireAuth.mockResolvedValue({
      error: null,
      user: {
        id: "user-1",
        walletAddress: "pi:user1",
        piUid: "pi-1",
        piUsername: "user1",
        did: "did:axiom:pi:pi-1",
        xp: 0,
        tier: "Citizen",
      },
    });
    mockFindMany.mockResolvedValue([
      {
        id: "pay-row-1",
        paymentId: "pi-pay-creator",
        userId: "user-1",
        amount: 15,
        status: "RELEASED",
        consumedByInstallationId: null,
        metadata: JSON.stringify({ plan: "creator" }),
      },
    ]);
    mockUpdateMany.mockResolvedValue({ count: 1 });
  });

  afterAll(() => {
    process.env = OLD_ENV;
  });

  it("rejects rate-limited callers with 429", async () => {
    mockCheckRateLimit.mockResolvedValue({ allowed: false, remaining: 0, resetAt: Date.now() + 60_000 });
    const res = await POST(makeRequest("creator"));
    expect(res.status).toBe(429);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated requests with 401 and never calls Ghost", async () => {
    mockRequireAuth.mockResolvedValue({
      error: new Response(JSON.stringify({ code: "UNAUTHORIZED", error: "Missing auth" }), { status: 401 }),
      user: null,
    });
    const res = await POST(makeRequest("power"));
    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects an invalid plan with 400", async () => {
    const res = await POST(makeRequest("hobby"));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.code).toBe("VALIDATION_ERROR");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 500 when GHOST_API_KEY is not configured (secret never leaves the server)", async () => {
    delete process.env.GHOST_API_KEY;
    const res = await POST(makeRequest("creator"));
    expect(res.status).toBe(500);
    expect(fetchMock).not.toHaveBeenCalled();
    const body = await res.json();
    expect(JSON.stringify(body)).not.toContain("ghost_test_key");
  });

  it("rejects invalid JSON body with 400", async () => {
    const res = await POST(makeRequest("creator", "{not-json"));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.code).toBe("VALIDATION_ERROR");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects unpaid or mismatched-plan users with 402 PAYMENT_INVALID", async () => {
    mockFindMany.mockResolvedValue([
      {
        id: "pay-row-bad",
        paymentId: "pi-pay-wrong",
        userId: "user-1",
        amount: 5,
        status: "RELEASED",
        consumedByInstallationId: null,
        metadata: "not-json",
      },
      {
        id: "pay-row-null",
        paymentId: "pi-pay-null",
        userId: "user-1",
        amount: 100,
        status: "RELEASED",
        consumedByInstallationId: null,
        metadata: null,
      },
    ]);
    const res = await POST(makeRequest("power"));
    expect(res.status).toBe(402);
    const body = await res.json();
    expect(body.code).toBe("PAYMENT_INVALID");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 409 CONFLICT when atomic payment claim loses race", async () => {
    mockUpdateMany.mockResolvedValue({ count: 0 });
    const res = await POST(makeRequest("creator"));
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.code).toBe("CONFLICT");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("provisions a shared database for the creator plan with verified payment and never leaks the connection string", async () => {
    const res = await POST(makeRequest("creator", { paymentId: "pi-pay-creator" }));
    expect(res.status).toBe(202);
    const body = await res.json();
    expect(body.plan).toBe("creator");
    expect(body.database.id).toBe("db_abc123");
    expect(body.database.status).toBe("provisioning");
    expect(JSON.stringify(body)).not.toContain("postgres://secret");

    expect(mockFindMany).toHaveBeenCalledWith({
      where: {
        userId: "user-1",
        status: "RELEASED",
        consumedByInstallationId: null,
        paymentId: "pi-pay-creator",
      },
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain("/spaces/personal/databases");
    expect(init.method).toBe("POST");
    expect(init.body).toContain('"wait":false');
    expect(init.headers.Authorization).toBe("Bearer ghost_test_key");
  });

  it("provisions a dedicated 1x database for the power plan when 75 Pi payment is verified", async () => {
    mockFindMany.mockResolvedValue([
      {
        id: "pay-row-power",
        paymentId: "pi-pay-power",
        userId: "user-1",
        amount: 75,
        status: "RELEASED",
        consumedByInstallationId: null,
        metadata: JSON.stringify({ purpose: "plan:power" }),
      },
    ]);
    const res = await POST(makeRequest("power"));
    expect(res.status).toBe(202);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain("/spaces/personal/databases");
    expect(init.body).toContain('"size":"1x"');
    expect(init.body).toContain('"dedicated":true');
  });

  it("releases the payment claim and maps failed ghost API call to 500", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 401, text: async () => "unauthorized" });
    mockUpdateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockRejectedValueOnce(new Error("release fail"));

    const res = await POST(makeRequest("creator"));
    expect(res.status).toBe(500);
    expect(mockUpdateMany).toHaveBeenCalledTimes(2);
    expect(logger.error).toHaveBeenCalledWith("[PLANS-CHECKOUT] Failed to release payment claim:", expect.any(Error));
    expect(logger.error).toHaveBeenCalledWith("[PLANS-CHECKOUT] Provisioning failed:", expect.any(Error));
  });
});
