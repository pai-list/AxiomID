/**
 * @jest-environment node
 */
import { GET } from "@/app/.well-known/did.json/route";
import { generateKeyPairSync } from "crypto";

jest.mock("@/lib/rate-limiter", () => ({
  checkRateLimit: jest.fn().mockResolvedValue({ allowed: true, resetAt: Date.now() + 60000 }),
  RATE_LIMITS: { public: { limit: 100, windowMs: 60000 } },
}));

jest.mock("@/lib/ip", () => ({
  getClientIp: jest.fn().mockReturnValue("127.0.0.1"),
}));

describe("GET /.well-known/did.json", () => {
  const originalKey = process.env.ISSUER_PUBLIC_KEY;

  afterEach(() => {
    if (originalKey === undefined) delete process.env.ISSUER_PUBLIC_KEY;
    else process.env.ISSUER_PUBLIC_KEY = originalKey;
  });

  it("converts PEM ISSUER_PUBLIC_KEY to W3C publicKeyMultibase starting with z", async () => {
    const { publicKey } = generateKeyPairSync("ed25519");
    process.env.ISSUER_PUBLIC_KEY = publicKey.export({ type: "spki", format: "pem" }).toString();

    const req = new Request("https://axiomid.app/.well-known/did.json");
    const res = await GET(req as never);
    expect(res.status).toBe(200);

    const body = await res.json();
    const vm = body.verificationMethod?.[0];
    expect(vm).toBeDefined();
    expect(vm.publicKeyMultibase).toMatch(/^z/);
    expect(vm.publicKeyMultibase).not.toContain("BEGIN PUBLIC KEY");
  });
});
