import { NextRequest } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { apiError, apiSuccess, rateLimitHeaders } from "@/lib/errors";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limiter";
import { getClientIp } from "@/lib/ip";
import { calculateTier } from "@/lib/tiers";
import { logger } from "@/lib/logger";
import { buildDataLabSettlement, getDataLabEvalTask } from "@/lib/pi-datalab";

export const maxDuration = 30;

const DataLabSubmitSchema = z.object({
  taskId: z.string().min(1),
  verdict: z.enum(["pass", "fail", "needs_review"]),
  notes: z.string().trim().min(5, "Evaluation notes must be at least 5 characters").max(2000),
  evalScore: z.number().int().min(0).max(100).optional(),
});

/**
 * Allows KYA-verified Pioneers (`kycStatus === "VERIFIED"`) to submit
 * Pi DataLab Truth-Check & Agent Eval verdicts with transparent PI reward
 * metadata and atomic XP settlement.
 */
export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = await checkRateLimit(`datalab-submit:${ip}`, RATE_LIMITS.authenticated);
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

  const parsed = DataLabSubmitSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0].message, parsed.error.issues);
  }

  const task = getDataLabEvalTask(parsed.data.taskId);
  if (!task) {
    return apiError("NOT_FOUND", `Unknown Pi DataLab evaluation task: ${parsed.data.taskId}`);
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: auth.user.id },
      select: { id: true, piUid: true, kycStatus: true, xp: true, tier: true },
    });

    if (!user || !user.piUid) {
      return apiError("NOT_FOUND", "Authenticated Pioneer record not found");
    }

    if (user.kycStatus !== "VERIFIED") {
      return apiError(
        "FORBIDDEN",
        "KYA verification (Pi KYC / PiVerify) is required before claiming Pi DataLab rewards",
      );
    }

    const settlement = buildDataLabSettlement({
      task,
      piUid: user.piUid,
      verdict: parsed.data.verdict,
      notes: parsed.data.notes,
      evalScore: parsed.data.evalScore,
    });

    const existing = await prisma.xpLedger.findFirst({
      where: {
        userId: user.id,
        reason: "datalab_eval",
        reference: { contains: settlement.verdictHash },
      },
      select: { id: true },
    });
    if (existing) {
      return apiError("CONFLICT", "Duplicate DataLab evaluation submission");
    }

    const updated = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const nextXp = user.xp + settlement.xpBonus;
      const nextTier = calculateTier(nextXp);

      await tx.xpLedger.create({
        data: {
          userId: user.id,
          amount: settlement.xpBonus,
          reason: "datalab_eval",
          reference: JSON.stringify({
            taskId: settlement.taskId,
            pioneerDid: settlement.pioneerDid,
            rewardPi: settlement.rewardPi,
            verdictHash: settlement.verdictHash,
            settlementChannel: settlement.settlementChannel,
          }),
          balance: nextXp,
        },
      });

      await tx.user.update({
        where: { id: user.id },
        data: { xp: nextXp, tier: nextTier, lastActive: new Date() },
      });

      return { nextXp, nextTier };
    });

    return apiSuccess({
      status: "settled",
      settlement,
      xpEarned: settlement.xpBonus,
      newBalance: updated.nextXp,
      tier: updated.nextTier,
    });
  } catch (err) {
    logger.error("[PI-DATALAB] Submit error:", err);
    return apiError("INTERNAL_ERROR", "Failed to settle Pi DataLab evaluation");
  }
}
