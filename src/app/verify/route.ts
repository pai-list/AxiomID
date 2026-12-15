import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { checkRateLimit } from "@/lib/rate-limiter";
import { getClientIp } from "@/lib/ip";
import { logger } from "@/lib/logger";
import { canonicalize } from "@/lib/sanitize";
import { rateLimitHeaders } from "@/lib/errors";
import { getIssuerPrivateKey } from "@/lib/crypto";
import { resolveDid } from "@/lib/did-resolver";
import { deriveUserRootKey } from "@/lib/sovereign-keys";

const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

// PAI Verification Request Schema
const PaiVerifyRequestSchema = z.object({
  did: z.string().min(1, "DID is required"),
  credential: z.object({
    "@context": z.array(z.string()).optional(),
    id: z.string().optional(),
    type: z.array(z.string()).min(1),
    issuer: z.string().min(1, "Issuer is required"),
    issuanceDate: z.string().datetime("Invalid issuance date"),
    expirationDate: z.string().datetime().optional(),
    credentialSubject: z
      .object({
        id: z.string().min(1),
        paiHandle: z.string().optional(),
        verified: z.boolean().optional(),
      })
      .passthrough(),
    proof: z.object({
      type: z.string(),
      created: z.string().datetime(),
      verificationMethod: z.string().min(1),
      proofPurpose: z.string(),
      proofValue: z.string().min(1),
      challenge: z.string().optional(),
    }),
  }),
  challenge: z.string().optional(),
});

type PaiVerifyRequest = z.infer<typeof PaiVerifyRequestSchema>;

/**
 * POST /verify
 * Handle PAI verification requests — accepts pai:// protocol payloads
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const startTime = Date.now();
  const clientIp = getClientIp(request);

  try {
    // Rate limiting (10 req/min per IP)
    const rateResult = await checkRateLimit(clientIp, { maxRequests: 10, windowMs: 60_000 });
    if (!rateResult.allowed) {
      return NextResponse.json(
        { success: false, verified: false, did: "", timestamp: new Date().toISOString(), message: "Rate limit exceeded" },
        { status: 429, headers: rateLimitHeaders(rateResult) }
      );
    }

    // Parse and validate request body
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, verified: false, did: "", timestamp: new Date().toISOString(), message: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const validationResult = PaiVerifyRequestSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        { success: false, verified: false, did: "", timestamp: new Date().toISOString(), errors: validationResult.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { did, credential, challenge } = validationResult.data;

    // Optional auth — if Authorization header is provided, enforce valid token & DID ownership
    let authenticated = false;
    if (request.headers.get("authorization")) {
      const auth = await requireAuth(request);
      if (auth.error) {
        return NextResponse.json(
          { success: false, verified: false, did, timestamp: new Date().toISOString(), message: "Invalid authentication token" },
          { status: 401 }
        );
      }
      authenticated = true;
      if (!auth.user.did || auth.user.did !== did) {
        return NextResponse.json(
          { success: false, verified: false, did, timestamp: new Date().toISOString(), message: "DID mismatch" },
          { status: 403 }
        );
      }
    }

    // Perform PAI credential verification
    const verificationResult = await verifyPaiCredential(credential, did, challenge);

    // Store verification record via Prisma
    const verificationId = crypto.randomUUID();
    try {
      await prisma.paiVerification.create({
        data: {
          id: verificationId,
          did,
          credential: credential as object,
          challenge: challenge ?? null,
          verified: verificationResult.verified,
          message: verificationResult.message,
          errors: verificationResult.errors ?? [],
          clientIp,
          authenticated,
          durationMs: Date.now() - startTime,
        },
      });
    } catch (dbErr) {
      logger.error("[PAI Verify] DB store failed:", dbErr);
    }

    return NextResponse.json({
      success: true,
      verified: verificationResult.verified,
      did,
      timestamp: new Date().toISOString(),
      verificationId,
      message: verificationResult.message,
      errors: verificationResult.errors,
    });
  } catch (error) {
    logger.error("[PAI Verify] Error:", error);
    return NextResponse.json(
      { success: false, verified: false, did: "", timestamp: new Date().toISOString(), message: "Internal verification error" },
      { status: 500 }
    );
  }
}

/**
 * Verify PAI credential — checks DID match, expiry, proof, challenge, issuer trust
 */
async function verifyPaiCredential(
  credential: PaiVerifyRequest["credential"],
  expectedDid: string,
  challenge?: string
): Promise<{ verified: boolean; message?: string; errors?: string[] }> {
  const errors: string[] = [];

  // 1. DID match
  if (credential.credentialSubject.id !== expectedDid) {
    errors.push("Credential subject DID mismatch");
  }

  // 2. Expiration
  if (credential.expirationDate && new Date(credential.expirationDate) < new Date()) {
    errors.push("Credential has expired");
  }

  // 3. Future issuance
  if (new Date(credential.issuanceDate) > new Date()) {
    errors.push("Credential issuance date is in the future");
  }

  // 4. Proof structure
  if (!credential.proof?.proofValue || !credential.proof?.verificationMethod) {
    errors.push("Missing proofValue or verificationMethod");
  }

  // 5. Trusted issuer (evaluated strictly by parsed hostname or canonical DID)
  if (!isTrustedPaiIssuer(credential.issuer)) {
    errors.push("Issuer is not trusted");
  }

  // 6. Challenge freshness & cryptographic binding
  if (challenge !== undefined && !verifyChallenge(credential, challenge)) {
    errors.push("Challenge verification failed");
  }

  // 7. Cryptographic proof (deterministic Ed25519 verification)
  if (!(await verifyProof(credential))) {
    errors.push("Cryptographic proof verification failed");
  }

  const verified = errors.length === 0;
  return {
    verified,
    message: verified ? "PAI credential verified" : "PAI credential verification failed",
    errors: errors.length > 0 ? errors : undefined,
  };
}

function base58Decode(input: string): Buffer | null {
  if (!input || input.length > 64) return null;
  let num = BigInt(0);
  for (const ch of input) {
    const idx = BASE58_ALPHABET.indexOf(ch);
    if (idx === -1) return null;
    num = num * BigInt(58) + BigInt(idx);
  }
  const hex = num === BigInt(0) ? "" : num.toString(16);
  const paddedHex = hex.length % 2 === 1 ? `0${hex}` : hex;
  const decoded = paddedHex ? Buffer.from(paddedHex, "hex") : Buffer.alloc(0);

  let leadingZeros = 0;
  for (const ch of input) {
    if (ch === "1") leadingZeros++;
    else break;
  }
  return Buffer.concat([Buffer.alloc(leadingZeros), decoded]);
}

function getAxiomIssuerPublicKey(): crypto.KeyObject | null {
  try {
    if (process.env.ISSUER_PUBLIC_KEY) {
      return crypto.createPublicKey({
        key: process.env.ISSUER_PUBLIC_KEY,
        format: "pem",
        type: "spki",
      });
    }
    const { key: pemKey } = getIssuerPrivateKey();
    return crypto.createPublicKey({ key: pemKey, format: "pem" });
  } catch {
    return null;
  }
}

async function resolveVerificationPublicKey(
  credential: PaiVerifyRequest["credential"],
): Promise<crypto.KeyObject | null> {
  const vm = credential.proof.verificationMethod;

  // Case 1: did:key:z... (Ed25519 multicodec 0xed01) — must bind to issuer or subject DID
  if (vm.startsWith("did:key:z")) {
    const baseDid = vm.split("#")[0];
    if (
      credential.issuer !== baseDid &&
      credential.issuer !== credential.credentialSubject.id
    ) {
      return null;
    }
    const multibase = baseDid.slice("did:key:z".length);
    const decoded = base58Decode(multibase);
    if (!decoded || decoded.length !== 34 || decoded[0] !== 0xed || decoded[1] !== 0x01) {
      return null;
    }
    const rawKey = decoded.subarray(2);
    return crypto.createPublicKey({
      key: Buffer.concat([ED25519_SPKI_PREFIX, rawKey]),
      format: "der",
      type: "spki",
    });
  }

  // Case 2: AxiomID protocol issuer (did:axiom:issuer or axiomid.app issuer URL)
  if (
    credential.issuer === "did:axiom:issuer" ||
    isAxiomIssuerUrl(credential.issuer)
  ) {
    if (!vm.startsWith("did:axiom:issuer#") && !isAxiomIssuerUrl(vm.split("#")[0])) {
      return null;
    }
    return getAxiomIssuerPublicKey();
  }

  // Case 3: Registered AxiomID user DID (did:axiom:...) — must belong to credential issuer/subject
  if (vm.startsWith("did:axiom:")) {
    const baseDid = vm.split("#")[0];
    if (credential.issuer !== baseDid && credential.credentialSubject.id !== baseDid) {
      return null;
    }
    const user = await resolveDid(baseDid);
    if (!user) return null;
    const keys = deriveUserRootKey(user.piUid || user.id);
    return crypto.createPublicKey({
      key: keys.publicKey,
      format: "pem",
      type: "spki",
    });
  }

  return null;
}

function decodeEd25519Signature(proofValue: string): Buffer | null {
  if (/^[0-9a-fA-F]{128}$/.test(proofValue)) {
    return Buffer.from(proofValue, "hex");
  }
  const base64Buf = Buffer.from(proofValue, "base64");
  return base64Buf.length === 64 ? base64Buf : null;
}

/** Verify cryptographic proof on credential using deterministic Ed25519 */
async function verifyProof(credential: PaiVerifyRequest["credential"]): Promise<boolean> {
  if (!credential.proof?.proofValue || !credential.proof?.verificationMethod) return false;
  if (credential.proof.type !== "Ed25519Signature2020") return false;

  try {
    const signature = decodeEd25519Signature(credential.proof.proofValue);
    if (!signature) return false;

    const publicKey = await resolveVerificationPublicKey(credential);
    if (!publicKey || publicKey.asymmetricKeyType !== "ed25519") return false;

    // Canonical unsigned credential (matches src/lib/vc.ts signing payload)
    const unsignedCredential: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(credential)) {
      if (key !== "proof" && value !== undefined) {
        unsignedCredential[key] = value;
      }
    }
    const canonicalDoc = JSON.stringify(canonicalize(unsignedCredential), null, 0);

    // When a challenge is attached to proof, enforce challenge-bound signature verification.
    if (credential.proof.challenge) {
      const challengeDoc = JSON.stringify(
        canonicalize({ ...unsignedCredential, challenge: credential.proof.challenge }),
        null,
        0,
      );
      return crypto.verify(null, Buffer.from(challengeDoc, "utf8"), publicKey, signature);
    }

    return crypto.verify(null, Buffer.from(canonicalDoc, "utf8"), publicKey, signature);
  } catch {
    return false;
  }
}

/** Verify challenge binding using constant-time equality */
function verifyChallenge(credential: PaiVerifyRequest["credential"], challenge: string): boolean {
  const proofChallenge = credential.proof?.challenge;
  if (!proofChallenge || !challenge) return false;

  const expectedBuf = Buffer.from(challenge, "utf8");
  const actualBuf = Buffer.from(proofChallenge, "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;

  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

function isAxiomIssuerUrl(issuer: string): boolean {
  try {
    const parsed = new URL(issuer);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return host === "axiomid.app" || host.endsWith(".axiomid.app");
  } catch {
    return false;
  }
}

/** Check if issuer is a trusted PAI / AxiomID issuer using strict URL hostname parsing */
function isTrustedPaiIssuer(issuer: string): boolean {
  if (issuer === "did:axiom:issuer") return true;

  try {
    const parsed = new URL(issuer);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === "axiomid.app" ||
      host.endsWith(".axiomid.app") ||
      host === "pai.network" ||
      host.endsWith(".pai.network")
    );
  } catch {
    return false;
  }
}
