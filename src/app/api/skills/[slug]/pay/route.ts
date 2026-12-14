import { logger } from '@/lib/logger';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { apiError, apiSuccess, rateLimitHeaders } from '@/lib/errors';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limiter';
import { getClientIp } from '@/lib/ip';
import { SlugParamSchema } from '@/lib/validators';
import { requireAuth } from '@/lib/auth-middleware';

const SkillPayBodySchema = z.object({
  paymentId: z.string().trim().min(1).max(200).optional(),
});

/**
 * POST /api/skills/[slug]/pay — Verify Pi payment for a paid skill.
 * Returns 402 Payment Required if skill has a price and payment is not verified.
 *
 * Security boundary:
 * - Enforces payment ownership (`userId: auth.user.id`).
 * - Enforces unconsumed RELEASED payment (`consumedByInstallationId: null`).
 * - Enforces `amount >= skill.pricePi`.
 * - Requires valid JSON metadata explicitly matching `skillId` or `skillSlug`
 *   (and rejects any mismatch on either field).
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const parsedParams = SlugParamSchema.safeParse({ slug });
  if (!parsedParams.success) {
    return apiError('VALIDATION_ERROR', parsedParams.error.issues[0].message, parsedParams.error.issues);
  }

  const ip = getClientIp(request);
  const rateLimit = await checkRateLimit(`skill-pay:${ip}`, RATE_LIMITS.authenticated);
  if (!rateLimit.allowed) {
    return apiError('RATE_LIMITED', 'Too many requests. Try again later.', undefined, rateLimitHeaders(rateLimit));
  }

  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError('VALIDATION_ERROR', 'Invalid JSON body');
  }

  const parsedBody = SkillPayBodySchema.safeParse(body);
  if (!parsedBody.success) {
    return apiError('VALIDATION_ERROR', parsedBody.error.issues[0].message, parsedBody.error.issues);
  }

  const { paymentId } = parsedBody.data;

  try {
    const skill = await prisma.skill.findUnique({ where: { slug } });
    if (!skill) {
      return apiError('NOT_FOUND', `Skill "${slug}" not found`);
    }

    // Free skills don't need payment
    if (skill.pricePi === 0) {
      return apiSuccess({ access: 'granted', reason: 'free_skill' });
    }

    // If no paymentId provided, return 402 with payment details
    if (!paymentId) {
      return apiSuccess({
        status: 402,
        message: 'Payment required',
        pricePi: skill.pricePi,
        slug: skill.slug,
        name: skill.name,
      }, 402);
    }

    // Verify payment belongs to authenticated user, is RELEASED, and has not been consumed.
    const payment = await prisma.piPayment.findFirst({
      where: {
        paymentId,
        userId: auth.user.id,
        status: 'RELEASED',
        consumedByInstallationId: null,
      },
    });

    if (!payment) {
      return apiError('PAYMENT_VERIFICATION_FAILED', 'Invalid, already consumed, or incomplete payment');
    }

    // Verify paid amount covers the skill's price.
    if (payment.amount < skill.pricePi) {
      return apiError('PAYMENT_INVALID', 'Payment amount is less than required skill price');
    }

    // Require valid JSON metadata explicitly bound to this skill (by skillId or skillSlug).
    if (!payment.metadata) {
      return apiError('PAYMENT_MISMATCH', 'Payment metadata is missing skill binding');
    }

    let meta: Record<string, unknown>;
    try {
      const parsedMeta: unknown = JSON.parse(payment.metadata);
      if (typeof parsedMeta !== 'object' || parsedMeta === null || Array.isArray(parsedMeta)) {
        return apiError('PAYMENT_MISMATCH', 'Invalid payment metadata format');
      }
      meta = parsedMeta as Record<string, unknown>;
    } catch {
      return apiError('PAYMENT_MISMATCH', 'Corrupted payment metadata');
    }

    const metaSkillId = typeof meta.skillId === 'string' ? meta.skillId : undefined;
    const metaSkillSlug = typeof meta.skillSlug === 'string' ? meta.skillSlug : undefined;

    if (metaSkillId && metaSkillId !== skill.id) {
      return apiError('PAYMENT_MISMATCH', 'Payment is for a different skill');
    }
    if (metaSkillSlug && metaSkillSlug !== skill.slug) {
      return apiError('PAYMENT_MISMATCH', 'Payment is for a different skill');
    }
    if (!metaSkillId && !metaSkillSlug) {
      return apiError('PAYMENT_MISMATCH', 'Payment metadata does not reference this skill');
    }

    return apiSuccess({
      access: 'granted',
      paymentId: payment.id,
      skillId: skill.id,
      skillSlug: slug,
    });
  } catch (error) {
    logger.error('[SKILL-PAY] Database error:', error);
    return apiError('INTERNAL_ERROR', 'Failed to verify payment');
  }
}
