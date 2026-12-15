import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth-middleware";
import { apiError, apiSuccess, rateLimitHeaders } from "@/lib/errors";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limiter";
import { getClientIp } from "@/lib/ip";
import {
  buildAnchorTransaction,
  computeVcHash,
  submitSignedAnchorXdr,
} from "@/lib/stellar-anchoring";
import { verifyIssuedCredential } from "@/lib/vc";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const PrepareAnchorSchema = z.object({
  signedVc: z.record(z.string(), z.unknown()),
  stellarAddress: z
    .string()
    .regex(/^G[A-Z2-7]{55}$/, "stellarAddress must be a valid Stellar public key (G...)"),
  signedXdr: z.undefined().optional(),
});

const SubmitAnchorSchema = z.object({
  signedVc: z.record(z.string(), z.unknown()),
  signedXdr: z.string().min(20, "signedXdr must be a valid base64-encoded Stellar transaction XDR"),
  stellarAddress: z.undefined().optional(),
});

const AnchorRequestSchema = z.union([SubmitAnchorSchema, PrepareAnchorSchema]);

/**
 * POST /api/stellar/anchor
 *
 * Enforces Zero Raw Keys Policy:
 * - Explicitly rejects any payload containing `userSecretKey`.
 * - Mode 1 (`{ signedVc, stellarAddress }`): verifies VC ownership + issuer
 *   cryptographic signature and returns an unsigned XDR for client-side signing.
 * - Mode 2 (`{ signedVc, signedXdr }`): verifies VC ownership + issuer
 *   cryptographic signature + XDR memo binding, submits to Stellar Horizon,
 *   and atomically records/updates the `vc_anchored` stamp.
 */
export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = await checkRateLimit(`vc-anchor:${ip}`, RATE_LIMITS.authenticated);
  if (!rateLimit.allowed) {
    return apiError("RATE_LIMITED", "Too many requests", undefined, rateLimitHeaders(rateLimit));
  }

  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid JSON body");
  }

  // Zero Raw Keys Policy: never accept raw Stellar secret keys over HTTP.
  if (
    typeof body === "object" &&
    body !== null &&
    "userSecretKey" in body &&
    (body as Record<string, unknown>).userSecretKey !== undefined
  ) {
    return apiError(
      "VALIDATION_ERROR",
      "Raw secret keys are forbidden (Zero Raw Keys Policy). Prepare an unsigned XDR and submit a client-signed signedXdr instead.",
    );
  }

  const parsed = AnchorRequestSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0].message, parsed.error.issues);
  }

  const { signedVc } = parsed.data;

  // Reject if authenticated user has no DID or VC subject does not strictly match.
  const cs = signedVc.credentialSubject as Record<string, unknown> | undefined;
  const vcSubject = typeof cs === "object" && cs !== null ? cs.id : undefined;
  if (!auth.user.did || typeof vcSubject !== "string" || vcSubject !== auth.user.did) {
    return apiError("FORBIDDEN", "VC subject does not match authenticated user");
  }

  // Cryptographically verify that the VC was genuinely issued by AxiomID.
  if (!verifyIssuedCredential(signedVc)) {
    return apiError("FORBIDDEN", "Verifiable Credential signature is invalid or untrusted");
  }

  try {
    // Mode 1: Prepare unsigned Stellar XDR for client-side wallet signing
    if ("stellarAddress" in parsed.data && parsed.data.stellarAddress) {
      const vcHash = computeVcHash(signedVc);
      const tx = await buildAnchorTransaction(parsed.data.stellarAddress, vcHash);
      return apiSuccess({
        status: "unsigned",
        unsignedXdr: tx.toXDR(),
        vcHash,
        memo: vcHash.slice(0, 28),
      });
    }

    // Mode 2: Submit client-signed XDR and persist vc_anchored stamp
    const result = await submitSignedAnchorXdr(signedVc, parsed.data.signedXdr as string);

    const updated = await prisma.stamp.updateMany({
      where: { userId: auth.user.id, type: "vc_anchored" },
      data: { metadata: JSON.stringify(result) },
    });

    if (updated.count === 0) {
      await prisma.stamp.create({
        data: {
          userId: auth.user.id,
          type: "vc_anchored",
          provider: "stellar",
          xpAwarded: 50,
          metadata: JSON.stringify(result),
        },
      });
    }

    return apiSuccess(result);
  } catch (err) {
    logger.error("VC anchor failed", { error: err });
    return apiError("INTERNAL_ERROR", "Failed to anchor VC on Stellar");
  }
}
