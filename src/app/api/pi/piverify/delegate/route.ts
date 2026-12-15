import { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiSuccess, rateLimitHeaders } from "@/lib/errors";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limiter";
import { getClientIp } from "@/lib/ip";
import { requireAuth } from "@/lib/auth-middleware";
import { prisma } from "@/lib/prisma";
import { createPiDid } from "@/lib/did";
import { isPiMainnetPayment } from "@/lib/pi-network";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const ALLOWED_PIVERIFY_HOSTS = new Set(["piverify.axiomid.app", "localhost", "127.0.0.1"]);

function resolveSafePiVerifyOrigin(): string {
  const configured = process.env.PIVERIFY_WORKER_URL?.trim();
  if (!configured) return "https://piverify.axiomid.app";
  try {
    const parsed = new URL(configured);
    const isLocal = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    if (
      ALLOWED_PIVERIFY_HOSTS.has(parsed.hostname.toLowerCase()) &&
      (parsed.protocol === "https:" || (parsed.protocol === "http:" && isLocal))
    ) {
      return parsed.origin;
    }
  } catch {
    // Fall back to canonical production piverify origin
  }
  return "https://piverify.axiomid.app";
}

const ExternalAppSchema = z.object({
  name: z.string().trim().min(1).max(80),
  origin: z
    .string()
    .trim()
    .refine((val) => {
      try {
        const u = new URL(val);
        const isLocal = u.hostname === "localhost" || u.hostname === "127.0.0.1";
        return u.protocol === "https:" || (u.protocol === "http:" && isLocal);
      } catch {
        return false;
      }
    }, "externalApp.origin must be a valid https:// origin")
    .transform((val) => new URL(val).origin),
});

const DelegateSchema = z.object({
  agentName: z.string().trim().min(1).max(80),
  agentRole: z.string().trim().min(1).max(80).optional().default("sovereign-delegate"),
  agentCapabilities: z.array(z.string().trim().min(1).max(64)).max(20).optional().default(["mcp:tools", "kya:verify"]),
  authChannel: z.enum(["pi_signin", "pi_browser"]).optional().default("pi_signin"),
  externalApp: ExternalAppSchema.optional(),
  accessToken: z.string().trim().min(1).optional(),
});

function extractBearerToken(request: NextRequest, bodyToken?: string): string | null {
  if (bodyToken) return bodyToken;
  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  return null;
}

/**
 * Bridges AxiomID `/claim` and external Web2/Web3 applications directly to
 * `piverify.axiomid.app/api/v1/kya/issue` so any PiVerify / Pi Sign-In verified
 * human receives a canonical `did:axiom:pi:<uid>` KYA delegation passport for their AI agent.
 */
export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = await checkRateLimit(`piverify-delegate:${ip}`, RATE_LIMITS.authenticated);
  if (!rateLimit.allowed) {
    return apiError(
      "RATE_LIMITED",
      "Too many delegation requests. Try again later.",
      undefined,
      rateLimitHeaders(rateLimit),
    );
  }

  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid JSON body");
  }

  const parsed = DelegateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0].message, parsed.error.issues);
  }

  const { agentName, agentRole, agentCapabilities, authChannel, externalApp, accessToken } = parsed.data;

  try {
    const user = await prisma.user.findUnique({
      where: { id: auth.user.id },
      include: {
        agent: true,
        payments: {
          where: { status: "RELEASED" },
          select: { id: true, network: true },
        },
      },
    });

    if (!user || !user.piUid) {
      return apiError("NOT_FOUND", "User not found or not linked to Pi Network");
    }

    const hasMainnetPayment = user.payments.some((p) => isPiMainnetPayment(p.network));
    const isKycVerified = user.kycStatus === "VERIFIED" || hasMainnetPayment;
    if (!isKycVerified) {
      return apiError(
        "FORBIDDEN",
        "Verified Pi KYC via PiVerify or a completed Mainnet payment proof is required before delegating an agent",
      );
    }

    const humanDid = user.did || createPiDid(user.piUid);
    const piVerifyOrigin = resolveSafePiVerifyOrigin();
    const bearerToken = extractBearerToken(request, accessToken);

    if (bearerToken) {
      try {
        const upstreamRes = await fetch(`${piVerifyOrigin}/api/v1/kya/issue`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${bearerToken}`,
          },
          body: JSON.stringify({
            agentName,
            agentRole,
            agentCapabilities,
            authChannel,
            ...(externalApp ? { externalApp } : {}),
          }),
          signal: AbortSignal.timeout(8000),
        });

        if (upstreamRes.ok) {
          const issued = (await upstreamRes.json()) as {
            success?: boolean;
            humanDID?: string;
            agentDID?: string;
            kycProvider?: string;
            authChannel?: string;
            passport?: Record<string, unknown>;
          };
          if (issued.success && issued.agentDID) {
            return apiSuccess({
              success: true,
              source: "piverify.axiomid.app",
              humanDid: issued.humanDID || humanDid,
              agentDid: issued.agentDID,
              kycProvider: issued.kycProvider || user.kycProvider || "PiVerify",
              authChannel: issued.authChannel || authChannel,
              ...(externalApp ? { externalApp } : {}),
              passport: issued.passport ?? null,
              verifyUrl: `${piVerifyOrigin}/${encodeURIComponent(issued.agentDID)}`,
            });
          }
        } else {
          logger.warn(`[PIVERIFY-DELEGATE] Upstream piverify returned ${upstreamRes.status}`);
        }
      } catch (upstreamErr) {
        logger.warn(
          "[PIVERIFY-DELEGATE] Upstream piverify unreachable, using local TrustChain attestation:",
          upstreamErr instanceof Error ? upstreamErr.message : String(upstreamErr),
        );
      }
    }

    const fallbackAgentDid = user.agent?.did || `${humanDid}:agent`;
    return apiSuccess({
      success: true,
      source: "axiomid-trustchain",
      humanDid,
      agentDid: fallbackAgentDid,
      kycProvider: user.kycProvider || (hasMainnetPayment ? "pi_mainnet_payment" : "pi_network"),
      authChannel,
      ...(externalApp ? { externalApp } : {}),
      passport: null,
      verifyUrl: `https://axiomid.app/verify?did=${encodeURIComponent(humanDid)}`,
    });
  } catch (err) {
    logger.error(
      "[PIVERIFY-DELEGATE] Error:",
      err instanceof Error ? err.message : String(err),
    );
    return apiError("INTERNAL_ERROR", "Failed to delegate KYA passport");
  }
}
