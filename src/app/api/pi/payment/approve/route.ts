import { logger } from '@/lib/logger';
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { PaymentApproveSchema } from '@/lib/validators';
import { apiError, apiSuccess, rateLimitHeaders } from '@/lib/errors';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limiter';
import { getClientIp } from '@/lib/ip';
import { requireAuth } from '@/lib/auth-middleware';
import { safeJsonStringify } from '@/lib/sanitize';
import { PimaticApiError, pimaticApprovePayment } from '@/lib/pimatic';
import { resolvePiPaymentNetwork } from '@/lib/pi-network';

export const maxDuration = 30;

/**
 * Handle an authenticated Pi Network payment approval request, enforcing rate limits, verifying payer ownership, approving the payment with Pi's API, and persisting the result.
 *
 * Performs input validation, prevents IDOR by confirming the Pi payer UID matches the authenticated user, calls Pi's payment approve endpoint, and upserts the payment record in the database.
 *
 * @returns An HTTP API response representing either a success (e.g., `{ status: 'approved', paymentId }`) or an error response containing a code and message.
 */
export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = await checkRateLimit(`pi-payment-approve:${ip}`, RATE_LIMITS.payment);
  if (!rateLimit.allowed) {
    return apiError('RATE_LIMITED', 'Too many payment requests. Try again later.', undefined, rateLimitHeaders(rateLimit));
  }

  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError('VALIDATION_ERROR', 'Invalid JSON body');
  }

  const parsed = PaymentApproveSchema.safeParse(body);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', parsed.error.issues[0].message, parsed.error.issues);
  }

  const { paymentId } = parsed.data;

  const PI_API_KEY = process.env.PI_API_KEY;
  if (!PI_API_KEY) {
    logger.error('[PI-PAYMENT] PI_API_KEY not configured');
    return apiError('INTERNAL_ERROR', 'Payment system not configured');
  }

  try {
    const existing = await prisma.piPayment.findUnique({
      where: { paymentId },
    });

    if (existing) {
      if (existing.userId !== auth.user.id) {
        return apiError('FORBIDDEN', 'Payment does not belong to authenticated user');
      }
      if (existing.status === 'ESCROWED' || existing.status === 'RELEASED') {
        const clientStatus = existing.status === 'ESCROWED' ? 'approved' : 'completed';
        return apiSuccess({ status: clientStatus, paymentId });
      }
    }

    // 1–3. Idempotent Pimatic approval (fetch + IDOR UID check + approve if needed)
    const { paymentData } = await pimaticApprovePayment({
      paymentId,
      apiKey: PI_API_KEY,
      expectedPiUid: auth.user.piUid ?? '',
    });

    // Persist the canonical payment fields from the verified GET response
    // (paymentData), not the approve response — Pi's approve payload may omit
    // amount/memo/metadata, which would otherwise store amount: 0 and break the
    // downstream install payment gate (amount >= price).
    const paymentNetwork = resolvePiPaymentNetwork(paymentData.network);

    await prisma.piPayment.upsert({
      where: { paymentId },
      update: {
        status: 'ESCROWED',
        amount: paymentData.amount || 0,
        memo: paymentData.memo || null,
        metadata: safeJsonStringify(paymentData.metadata),
        network: paymentNetwork,
      },
      create: {
        paymentId,
        userId: auth.user.id,
        amount: paymentData.amount || 0,
        memo: paymentData.memo || null,
        metadata: safeJsonStringify(paymentData.metadata),
        status: 'ESCROWED',
        network: paymentNetwork,
      },
    });

    return apiSuccess({ status: 'approved', paymentId });
  } catch (error) {
    if (error instanceof PimaticApiError) {
      if (error.status === 403) {
        return apiError('FORBIDDEN', error.message);
      }
      return apiError('PI_PAYMENT_FAILED', error.message);
    }
    logger.error('[PI-PAYMENT] Approve error:', error);
    return apiError('INTERNAL_ERROR', 'Failed to approve payment');
  }
}
