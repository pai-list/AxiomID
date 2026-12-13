import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { apiError, apiSuccess, rateLimitHeaders } from "@/lib/errors";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limiter";
import { getClientIp } from "@/lib/ip";
import { requireAuth } from "@/lib/auth-middleware";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = await checkRateLimit(`wallet-spend-req:${ip}`, RATE_LIMITS.authenticated);
  if (!rateLimit.allowed) {
    return apiError("RATE_LIMITED", "Too many requests. Try again later.", undefined, rateLimitHeaders(rateLimit));
  }

  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  const statusFilter = request.nextUrl.searchParams.get("status") || "pending";

  try {
    const requests = await prisma.spendRequest.findMany({
      where: {
        userId: auth.user.id,
        ...(statusFilter === "all" ? {} : { status: statusFilter }),
      },
      orderBy: { createdAt: "desc" },
      take: 25,
      include: {
        agent: {
          select: { name: true, publicId: true },
        },
      },
    });

    return apiSuccess({
      requests: requests.map((req) => ({
        id: req.id,
        agentId: req.agentId,
        agent: req.agent,
        amount: req.amount.toString(),
        currency: req.currency,
        description: req.description,
        context: req.context,
        items: req.items,
        status: req.status,
        createdAt: req.createdAt.toISOString(),
        expiresAt: req.expiresAt.toISOString(),
      })),
    });
  } catch (error) {
    logger.error("[WALLET-SPEND-REQUESTS] Database error:", error);
    return apiError("INTERNAL_ERROR", "Failed to load spend requests");
  }
}
