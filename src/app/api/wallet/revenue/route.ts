import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-middleware";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limiter";
import { getClientIp } from "@/lib/ip";
import { apiError, apiSuccess, rateLimitHeaders } from "@/lib/errors";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

/**
 * GET /api/wallet/revenue
 *
 * Returns canonical Pi payment totals and recent transaction ledger for the
 * authenticated Pioneer directly from Prisma's PiPayment table (zero mocks).
 */
export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const ip = getClientIp(request);
  const rateLimit = await checkRateLimit(`wallet-revenue:${ip}`, RATE_LIMITS.authenticated);
  if (!rateLimit.allowed) {
    return apiError(
      "RATE_LIMITED",
      "Too many requests. Try again later.",
      undefined,
      rateLimitHeaders(rateLimit),
    );
  }

  try {
    const payments = await prisma.piPayment.findMany({
      where: { userId: auth.user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        paymentId: true,
        txid: true,
        amount: true,
        memo: true,
        status: true,
        network: true,
        createdAt: true,
      },
    });

    let totalReleasedPi = 0;
    let totalEscrowedPi = 0;
    let totalPendingPi = 0;

    for (const p of payments) {
      if (p.status === "RELEASED") totalReleasedPi += p.amount;
      else if (p.status === "ESCROWED") totalEscrowedPi += p.amount;
      else if (p.status === "PENDING") totalPendingPi += p.amount;
    }

    return apiSuccess(
      {
        walletAddress: auth.user.walletAddress,
        totalReleasedPi,
        totalEscrowedPi,
        totalPendingPi,
        totalTransactions: payments.length,
        transactions: payments.map((p) => ({
          id: p.id,
          paymentId: p.paymentId,
          txid: p.txid,
          amount: p.amount,
          memo: p.memo,
          status: p.status,
          network: p.network,
          createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : String(p.createdAt),
        })),
      },
      200,
      { "Cache-Control": "no-store, max-age=0" },
    );
  } catch (err) {
    logger.error("[WALLET-REVENUE] Database error:", err);
    return apiError("INTERNAL_ERROR", "Failed to load payment revenue");
  }
}
