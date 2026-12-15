import { randomUUID } from "crypto";
import { logger } from "@/lib/logger";
import { NextRequest } from "next/server";
import { apiError, apiSuccess, rateLimitHeaders } from "@/lib/errors";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limiter";
import { getClientIp } from "@/lib/ip";
import { requireAuth } from "@/lib/auth-middleware";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { ghostApiKeyConfigured, provisionGhostDatabase, type GhostPlan } from "@/lib/ghost";

const CheckoutQuerySchema = z.object({
  plan: z.enum(["creator", "power"]),
  paymentId: z.string().trim().min(1).max(200).optional(),
});

const CheckoutBodySchema = z
  .object({
    paymentId: z.string().trim().min(1).max(200).optional(),
  })
  .optional();

export const PLAN_PRICE_PI: Record<GhostPlan, number> = {
  creator: 15,
  power: 75,
};

export const dynamic = "force-dynamic";

function matchesPlanMetadata(metadata: string | null, plan: GhostPlan): boolean {
  if (!metadata) return false;
  try {
    const parsed = JSON.parse(metadata) as Record<string, unknown>;
    return parsed.plan === plan || parsed.purpose === `plan:${plan}`;
  } catch {
    return false;
  }
}

/**
 * Provisions the Ghost database deliverable for a paid Aura OS plan.
 *
 * Security boundary:
 * - Requires authenticated user (`requireAuth`).
 * - Requires a verified, unconsumed RELEASED PiPayment owned by that user
 *   covering the plan price and explicitly targeting the requested plan.
 * - Atomically claims the payment before provisioning and releases the claim
 *   if upstream Ghost provisioning fails.
 */
export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = await checkRateLimit(`plans-checkout:${ip}`, RATE_LIMITS.authenticated);
  if (!rateLimit.allowed) {
    return apiError("RATE_LIMITED", "Too many requests. Try again later.", undefined, rateLimitHeaders(rateLimit));
  }

  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  let query: z.infer<typeof CheckoutQuerySchema>;
  try {
    query = CheckoutQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams));
  } catch {
    return apiError("VALIDATION_ERROR", "Plan must be one of: creator, power");
  }

  if (!ghostApiKeyConfigured()) {
    return apiError("INTERNAL_ERROR", "Billing engine not configured. Try again later.");
  }

  let bodyPaymentId: string | undefined;
  const rawBodyText = await request.text().catch(() => "");
  if (rawBodyText.trim().length > 0) {
    try {
      const parsedBody = CheckoutBodySchema.parse(JSON.parse(rawBodyText));
      bodyPaymentId = parsedBody?.paymentId;
    } catch {
      return apiError("VALIDATION_ERROR", "Invalid checkout payload");
    }
  }

  const requestedPaymentId = bodyPaymentId ?? query.paymentId;
  const requiredPricePi = PLAN_PRICE_PI[query.plan];

  let payments: Awaited<ReturnType<typeof prisma.piPayment.findMany>>;
  try {
    payments = await prisma.piPayment.findMany({
      where: {
        userId: auth.user.id,
        status: "RELEASED",
        consumedByInstallationId: null,
        ...(requestedPaymentId ? { paymentId: requestedPaymentId } : {}),
      },
    });
  } catch (dbErr) {
    logger.error("[PLANS-CHECKOUT] Failed to query Pi payments:", dbErr);
    return apiError("INTERNAL_ERROR", "Failed to verify payment status. Try again later.");
  }

  const matchingPayment = payments.find(
    (p) => p.amount >= requiredPricePi && matchesPlanMetadata(p.metadata, query.plan),
  );

  if (!matchingPayment) {
    return apiError(
      "PAYMENT_INVALID",
      `Verified Pi payment of at least ${requiredPricePi} Pi is required for the ${query.plan} plan`,
      { plan: query.plan, pricePi: requiredPricePi },
    );
  }

  // Atomically claim the payment before triggering paid Ghost provisioning
  // to prevent concurrent double-provisioning from a single payment.
  const claimToken = randomUUID();
  let claimed: { count: number };
  try {
    claimed = await prisma.piPayment.updateMany({
      where: {
        id: matchingPayment.id,
        userId: auth.user.id,
        status: "RELEASED",
        consumedByInstallationId: null,
      },
      data: {
        consumedByInstallationId: claimToken,
      },
    });
  } catch (claimErr) {
    logger.error("[PLANS-CHECKOUT] Failed to claim Pi payment:", claimErr);
    return apiError("INTERNAL_ERROR", "Failed to claim payment. Try again later.");
  }

  if (claimed.count !== 1) {
    return apiError("CONFLICT", "Payment has already been consumed");
  }

  try {
    const db = await provisionGhostDatabase(query.plan);
    logger.info(`[PLANS-CHECKOUT] ${query.plan} provisioned for ${auth.user.id}: ${db.id}`);
    return apiSuccess({
      status: "provisioning",
      plan: query.plan,
      database: db,
      message: `${query.plan} storage provisioned — billing reference ${db.id}`,
    }, 202);
  } catch (error) {
    // Release the payment claim so the user is not charged if provisioning fails.
    await prisma.piPayment
      .updateMany({
        where: { id: matchingPayment.id, consumedByInstallationId: claimToken },
        data: { consumedByInstallationId: null },
      })
      .catch((releaseErr: unknown) => {
        logger.error("[PLANS-CHECKOUT] Failed to release payment claim:", releaseErr);
      });
    logger.error("[PLANS-CHECKOUT] Provisioning failed:", error);
    return apiError("INTERNAL_ERROR", "Failed to provision your plan. Contact support.");
  }
}