import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { apiError, apiSuccess, rateLimitHeaders } from "@/lib/errors";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limiter";
import { getClientIp } from "@/lib/ip";
import { requireAuth } from "@/lib/auth-middleware";
import { calculateTrustScore, TOTAL_STAMPS } from "@/lib/trust";
import { calculateTier, getLevelProgress, getNextLevelXP } from "@/lib/tiers";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = await checkRateLimit(`passport-get:${ip}`, RATE_LIMITS.authenticated);
  if (!rateLimit.allowed) {
    return apiError("RATE_LIMITED", "Too many requests. Try again later.", undefined, rateLimitHeaders(rateLimit));
  }

  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  try {
    const user = await prisma.user.findUnique({
      where: { id: auth.user.id },
      select: {
        id: true,
        walletAddress: true,
        piUid: true,
        piUsername: true,
        did: true,
        kycStatus: true,
        xp: true,
        passportUrl: true,
        subdomain: true,
        lastActive: true,
        createdAt: true,
        stamps: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            type: true,
            provider: true,
            xpAwarded: true,
            createdAt: true,
          },
        },
      },
    });

    if (!user) {
      return apiError("NOT_FOUND", "User not found");
    }

    const tier = calculateTier(user.xp);
    const levelProgress = getLevelProgress(user.xp, tier);
    const nextLevelXP = getNextLevelXP(tier);
    const xpToGo = nextLevelXP !== null ? Math.max(0, nextLevelXP - user.xp) : 0;
    const claimedStampsCount = user.stamps.length;
    const trustScore = calculateTrustScore(user.xp, claimedStampsCount);

    return apiSuccess({
      userId: user.id,
      walletAddress: user.walletAddress,
      piUid: user.piUid,
      piUsername: user.piUsername,
      did: user.did,
      kycStatus: user.kycStatus,
      xp: user.xp,
      tier,
      levelProgress,
      nextLevelXP,
      xpToGo,
      trustScore,
      claimedStampsCount,
      totalStampsCount: TOTAL_STAMPS,
      stamps: user.stamps,
      passportUrl: user.passportUrl,
      subdomain: user.subdomain,
      lastActive: user.lastActive?.toISOString() ?? null,
      createdAt: user.createdAt.toISOString(),
    });
  } catch (error) {
    logger.error("[PASSPORT-GET] Database error:", error);
    return apiError("INTERNAL_ERROR", "Failed to load passport data");
  }
}
