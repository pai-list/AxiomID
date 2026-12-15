import { NextRequest } from "next/server";
import { apiError, apiSuccess, rateLimitHeaders } from "@/lib/errors";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limiter";
import { getClientIp } from "@/lib/ip";
import { AgentSignSchema } from "@/lib/validators";
import { signPayloadWithAgentKey, deriveSovereignAgentKeypair, ROOT_AGENT_ID } from "@/lib/sovereign-keys";
import { logger } from "@/lib/logger";
import { requireAuth } from "@/lib/auth-middleware";
import { prisma } from "@/lib/prisma";

/**
 * Signs an authenticated agent payload.
 *
 * @param request - The HTTP request containing the DID and payload to sign
 * @returns A JSON response with the signature, DID, and key version
 */
export async function POST(request: NextRequest) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const ip = getClientIp(request);
  const rateLimit = await checkRateLimit(`agent-sign:${ip}`, RATE_LIMITS.authenticated);
  if (!rateLimit.allowed) {
    return apiError("RATE_LIMITED", "Too many requests.", undefined, rateLimitHeaders(rateLimit));
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid JSON body");
  }

  const parsed = AgentSignSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0].message, parsed.error.issues);
  }

  try {
    const requestedDid = parsed.data.did;

    // Never allow user-supplied requests to sign as the protocol issuer.
    if (requestedDid === "did:axiom:issuer") {
      return apiError("FORBIDDEN", "Cannot sign payloads as the protocol issuer");
    }

    // Look up ONLY the authenticated user's own record — never look up or
    // derive keys for an arbitrary caller-supplied DID.
    const dbUser = await prisma.user.findFirst({
      where: { id: auth.user.id },
      select: { id: true, did: true, piUid: true, piUsername: true },
    });

    const ownerDid = dbUser?.did ?? auth.user.did;
    const ownerPiUid = dbUser?.piUid ?? auth.user.piUid;
    const ownerUsername = dbUser?.piUsername ?? auth.user.piUsername;

    const allowedDids = new Set<string>();
    if (ownerDid) {
      allowedDids.add(ownerDid);
    }
    if (ownerPiUid) {
      allowedDids.add(`did:axiom:${ownerPiUid}`);
      allowedDids.add(`did:axiom:pi:${ownerPiUid}`);
      allowedDids.add(`did:axiom:pi:${encodeURIComponent(ownerPiUid)}`);
      allowedDids.add(`did:axiom:axiomid.app:pi:${ownerPiUid}`);
      allowedDids.add(`did:axiom:axiomid.app:pi:${encodeURIComponent(ownerPiUid)}`);
    }
    if (ownerUsername) {
      allowedDids.add(`did:axiom:pi:${ownerUsername}`);
      allowedDids.add(`did:axiom:pi:${encodeURIComponent(ownerUsername)}`);
      allowedDids.add(`did:axiom:axiomid.app:pi:${ownerUsername}`);
      allowedDids.add(`did:axiom:axiomid.app:pi:${encodeURIComponent(ownerUsername)}`);
    }

    if (!allowedDids.has(requestedDid)) {
      return apiError("FORBIDDEN", "DID does not belong to authenticated user");
    }

    // Derive keypair strictly from the authenticated user's identity.
    const signingUid = ownerPiUid || auth.user.id;

    const keys = deriveSovereignAgentKeypair(signingUid, ROOT_AGENT_ID);
    const signature = signPayloadWithAgentKey(parsed.data.payload, keys.privateKey);

    return apiSuccess({
      signature,
      did: requestedDid,
      keyVersion: 1,
    });
  } catch (error) {
    logger.error("[AGENT-SIGN] Error:", error);
    return apiError("INTERNAL_ERROR", "Failed to sign payload");
  }
}
