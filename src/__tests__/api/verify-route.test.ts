/**
 * @jest-environment node
 */

jest.mock("@/lib/rate-limiter", () => ({
  checkRateLimit: jest.fn(),
}));

jest.mock("@/lib/prisma", () => ({
  prisma: {
    paiVerification: { create: jest.fn() },
    user: { findFirst: jest.fn() },
  },
}));

import crypto from "crypto";
import { NextRequest } from "next/server";
import { POST } from "@/app/verify/route";
import { checkRateLimit } from "@/lib/rate-limiter";
import { canonicalize } from "@/lib/sanitize";
import { prisma } from "@/lib/prisma";

const mockCheckRateLimit = checkRateLimit as jest.Mock;
const mockCreateVerification = prisma.paiVerification.create as jest.Mock;

function signWithTestIssuer(unsignedCredential: Record<string, unknown>): string {
  const privateKey = crypto.createPrivateKey({
    key: process.env.ISSUER_PRIVATE_KEY!,
    format: "pem",
    type: "pkcs8",
  });
  const canonicalDoc = JSON.stringify(canonicalize(unsignedCredential), null, 0);
  return crypto.sign(null, Buffer.from(canonicalDoc, "utf8"), privateKey).toString("hex");
}

function makeRequest(body: unknown): NextRequest {
  return new NextRequest("https://axiomid.app/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /verify (cryptographic verification & security boundaries)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCheckRateLimit.mockResolvedValue({ allowed: true, remaining: 9, resetAt: Date.now() + 60_000 });
    mockCreateVerification.mockResolvedValue({ id: "ver-1" });
  });

  it("verifies a genuinely Ed25519-signed credential from trusted issuer", async () => {
    const unsigned = {
      type: ["VerifiableCredential", "AxiomPassportCredential"],
      issuer: "https://axiomid.app",
      issuanceDate: "2026-01-01T00:00:00.000Z",
      expirationDate: "2030-01-01T00:00:00.000Z",
      credentialSubject: {
        id: "did:axiom:pi:user-1",
        verified: true,
      },
    };
    const proofValue = signWithTestIssuer(unsigned);

    const res = await POST(
      makeRequest({
        did: "did:axiom:pi:user-1",
        credential: {
          ...unsigned,
          proof: {
            type: "Ed25519Signature2020",
            created: "2026-01-01T00:00:00.000Z",
            verificationMethod: "did:axiom:issuer#key-1",
            proofPurpose: "assertionMethod",
            proofValue,
          },
        },
      }),
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.verified).toBe(true);
    expect(data.errors).toBeUndefined();
  });

  it("rejects tampered credential payload", async () => {
    const unsigned = {
      type: ["VerifiableCredential", "AxiomPassportCredential"],
      issuer: "https://axiomid.app",
      issuanceDate: "2026-01-01T00:00:00.000Z",
      credentialSubject: { id: "did:axiom:pi:user-1", verified: false },
    };
    const proofValue = signWithTestIssuer(unsigned);

    const res = await POST(
      makeRequest({
        did: "did:axiom:pi:user-1",
        credential: {
          ...unsigned,
          credentialSubject: { id: "did:axiom:pi:user-1", verified: true }, // tampered
          proof: {
            type: "Ed25519Signature2020",
            created: "2026-01-01T00:00:00.000Z",
            verificationMethod: "did:axiom:issuer#key-1",
            proofPurpose: "assertionMethod",
            proofValue,
          },
        },
      }),
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.verified).toBe(false);
    expect(data.errors).toContain("Cryptographic proof verification failed");
  });

  it("rejects spoofed issuer URL https://evil.com/.pai.network", async () => {
    const unsigned = {
      type: ["VerifiableCredential"],
      issuer: "https://evil.com/.pai.network",
      issuanceDate: "2026-01-01T00:00:00.000Z",
      credentialSubject: { id: "did:axiom:pi:user-1" },
    };
    const proofValue = signWithTestIssuer(unsigned);

    const res = await POST(
      makeRequest({
        did: "did:axiom:pi:user-1",
        credential: {
          ...unsigned,
          proof: {
            type: "Ed25519Signature2020",
            created: "2026-01-01T00:00:00.000Z",
            verificationMethod: "https://evil.com/.pai.network#key-1",
            proofPurpose: "assertionMethod",
            proofValue,
          },
        },
      }),
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.verified).toBe(false);
    expect(data.errors).toContain("Issuer is not trusted");
  });

  it("enforces challenge binding instead of unconditionally returning true", async () => {
    const unsigned = {
      type: ["VerifiableCredential"],
      issuer: "https://axiomid.app",
      issuanceDate: "2026-01-01T00:00:00.000Z",
      credentialSubject: { id: "did:axiom:pi:user-1" },
    };
    const challenge = "nonce-99887766";
    const proofValue = signWithTestIssuer({ ...unsigned, challenge });

    // Missing proof.challenge fails
    const failRes = await POST(
      makeRequest({
        did: "did:axiom:pi:user-1",
        challenge,
        credential: {
          ...unsigned,
          proof: {
            type: "Ed25519Signature2020",
            created: "2026-01-01T00:00:00.000Z",
            verificationMethod: "did:axiom:issuer#key-1",
            proofPurpose: "assertionMethod",
            proofValue,
          },
        },
      }),
    );
    const failData = await failRes.json();
    expect(failData.verified).toBe(false);
    expect(failData.errors).toContain("Challenge verification failed");

    // Matching proof.challenge passes
    const okRes = await POST(
      makeRequest({
        did: "did:axiom:pi:user-1",
        challenge,
        credential: {
          ...unsigned,
          proof: {
            type: "Ed25519Signature2020",
            created: "2026-01-01T00:00:00.000Z",
            verificationMethod: "did:axiom:issuer#key-1",
            proofPurpose: "assertionMethod",
            proofValue,
            challenge,
          },
        },
      }),
    );
    const okData = await okRes.json();
    expect(okData.verified).toBe(true);
  });
});
