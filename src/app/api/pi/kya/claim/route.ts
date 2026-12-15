import { logger } from '@/lib/logger';
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { apiError, apiSuccess, rateLimitHeaders } from '@/lib/errors';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limiter';
import { getClientIp } from '@/lib/ip';
import { requireAuth } from '@/lib/auth-middleware';
import { createPiDid } from '@/lib/did';
import { isPiMainnetPayment } from '@/lib/pi-network';

/**
 * Process a KYA claim request for an authenticated Pi Network user.
 *
 * The user's piUsername (from Pi auth) is used for identity — no client-supplied
 * data is accepted for this field. If the user has completed a Pi payment (which
 * requires Pi KYC), kycStatus is set to VERIFIED. Otherwise it stays PENDING
 * until a payment completes (see complete/route.ts which upgrades to VERIFIED).
 */
export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = await checkRateLimit(`kya-claim:${ip}`, RATE_LIMITS.authenticated);
  if (!rateLimit.allowed) {
    return apiError('RATE_LIMITED', 'Too many requests. Try again later.', undefined, rateLimitHeaders(rateLimit));
  }

  const auth = await requireAuth(request);
  if (auth.error) return auth.error;
  const { user } = auth;

  try {
    const existing = await prisma.user.findUnique({ where: { piUid: user.piUid } });

    if (!existing) {
      return apiError('NOT_FOUND', 'User must authenticate first via POST /api/auth/pi before claiming KYA');
    }

    // Only a completed Mainnet Pi payment proves real Pi KYC (Testnet payments do not).
    const completedPayment = await prisma.piPayment.findFirst({
      where: {
        userId: existing.id,
        status: 'RELEASED',
        NOT: { network: { contains: 'testnet', mode: 'insensitive' } },
      },
      select: { id: true, network: true },
    });
    const hasMainnetPayment = Boolean(completedPayment && isPiMainnetPayment(completedPayment.network));

    const updated = await prisma.user.update({
      where: { id: existing.id },
      data: {
        // Only use the server-verified piUsername from auth, never from client
        piUsername: existing.piUsername || user.piUsername,
        kycStatus: (existing.kycStatus === 'VERIFIED' || hasMainnetPayment) ? 'VERIFIED' : 'PENDING',
        kycProvider: 'pi_network',
        did: existing.did || createPiDid(user.piUid || existing.piUid || existing.id),
      },
    });

    if (updated.did) {
      await prisma.userAgent.updateMany({
        where: { userId: updated.id },
        data: { did: `${updated.did}:agent` },
      });
    }

    return apiSuccess({
      userId: updated.id,
      walletAddress: updated.walletAddress,
      kycStatus: updated.kycStatus,
      did: updated.did,
      tier: updated.tier,
      xp: updated.xp,
    });
  } catch (error) {
    logger.error('[KYA-CLAIM] Database error:', error);
    return apiError('INTERNAL_ERROR', 'Failed to claim KYA');
  }
}
