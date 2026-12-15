/**
 * @jest-environment node
 */

const mockRunCommand = jest.fn();
const mockStop = jest.fn();
const mockSandboxCreate = jest.fn();

jest.mock("@vercel/sandbox", () => ({
  Sandbox: {
    create: (...args: unknown[]) => mockSandboxCreate(...args),
  },
}));

jest.mock("@/lib/rate-limiter", () => ({
  checkRateLimit: jest.fn(),
  RATE_LIMITS: { authenticated: { windowMs: 60_000, maxRequests: 100 } },
}));

jest.mock("@/lib/logger", () => ({
  logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn() },
}));

import { NextRequest } from "next/server";
import { POST } from "@/app/api/sandbox/run/route";
import { checkRateLimit } from "@/lib/rate-limiter";
import { requireAuth } from "@/lib/auth-middleware";

const mockCheckRateLimit = checkRateLimit as jest.Mock;
const mockRequireAuth = requireAuth as jest.Mock;

function makeRequest(body: unknown): NextRequest {
  return new NextRequest("https://axiomid.app/api/sandbox/run", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/sandbox/run (security hardening)", () => {
  beforeEach(() => {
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
    mockStop.mockResolvedValue(undefined);
    mockRunCommand.mockResolvedValue({
      exitCode: 0,
      stdout: async () => "ok\n",
      stderr: async () => "",
    });
    mockSandboxCreate.mockResolvedValue({
      name: "sbx_123",
      runCommand: mockRunCommand,
      stop: mockStop,
    });
  });

  it("creates sandbox with deny-all networkPolicy and ZERO aiGateway credentials", async () => {
    const res = await POST(makeRequest({ command: "echo", args: ["hello"] }));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.networkIsolated).toBe(true);
    expect(mockSandboxCreate).toHaveBeenCalledWith({
      networkPolicy: "deny-all",
      persistent: false,
      timeout: 15_000,
    });
    const createOpts = mockSandboxCreate.mock.calls[0][0] as Record<string, unknown>;
    expect(createOpts.credentials).toBeUndefined();
    expect(mockStop).toHaveBeenCalled();
  });

  it("blocks Python __import__ and /proc/self/environ escapes before spawning sandbox", async () => {
    const res1 = await POST(
      makeRequest({ command: "python3", args: ["-c", "__import__('os').system('id')"] }),
    );
    expect(res1.status).toBe(403);

    const res2 = await POST(
      makeRequest({ command: "python3", args: ["-c", "open('/proc/self/environ').read()"] }),
    );
    expect(res2.status).toBe(403);

    expect(mockSandboxCreate).not.toHaveBeenCalled();
  });

  it("blocks JS constructor escape and forbidden node flags", async () => {
    const res1 = await POST(
      makeRequest({ command: "node", args: ["-e", "this.constructor.constructor('return 1')()"] }),
    );
    expect(res1.status).toBe(403);

    const res2 = await POST(
      makeRequest({ command: "node", args: ["--env-file=.env", "index.js"] }),
    );
    expect(res2.status).toBe(403);

    expect(mockSandboxCreate).not.toHaveBeenCalled();
  });
});
