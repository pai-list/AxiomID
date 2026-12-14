import { NextRequest } from 'next/server';
import { apiError, apiSuccess, rateLimitHeaders } from '@/lib/errors';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limiter';
import { getClientIp } from '@/lib/ip';
import { requireAuth } from '@/lib/auth-middleware';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { hashPiUid } from '@/lib/crypto';
import { deriveUserRootKey, signPayload } from '@axiomid/crypto';
import { canonicalize } from '@/lib/sanitize';
import { calculateActionHash, GENESIS_HASH } from '@/lib/trust-chain';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const KYARegisterSchema = z.object({
  agentId: z.string().min(1, 'agentId is required'),
  agentType: z.enum(['autonomous', 'assistive', 'hybrid']).optional(),
  capabilities: z.array(z.string()).optional(),
});

interface KYAResult {
  kyaDid: string;
  agentId: string;
  piUid: string;
  status: 'verified';
  trustScore: number;
  stamps: string[];
  proof: {
    type: string;
    created: string;
    verificationMethod: string;
    proofPurpose: string;
    proofValue: string;
  };
  trustChainAnchor: string;
  expiresAt: string;
}

/**
 * Registers a KYA (Know Your Agent) credential for a Pi-verified user's agent.
 *
 * The agent inherits the human's AIP identity (did:axiom:pi:<uid> + Ed25519 keypair)
 * and is anchored on the TrustChain. Agents holding a KYA credential are eligible to
 * claim bounties on earn.axiomid.app.
 */
export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = await checkRateLimit(`kya-register:${ip}`, RATE_LIMITS.authenticated);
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

  const parsed = KYARegisterSchema.safeParse(body);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', parsed.error.issues[0].message, parsed.error.issues);
  }

  const { agentId, agentType = 'autonomous', capabilities = [] } = parsed.data;

  try {
    const user = await prisma.user.findUnique({
      where: { id: auth.user.id },
      include: { agent: true, stamps: { select: { type: true } } },
    });
    if (!user || !user.piUid) {
      return apiError('NOT_FOUND', 'User not found or not linked to Pi Network');
    }

    // Enforce real Pi KYC verification before issuing a verified KYA credential.
    if (user.kycStatus !== 'VERIFIED') {
      return apiError(
        'FORBIDDEN',
        'Verified Pi Network KYC status is required before registering a KYA credential',
      );
    }

    const agent = await prisma.userAgent.findUnique({ where: { id: agentId } });
    if (!agent || agent.userId !== user.id) {
      return apiError('FORBIDDEN', 'Agent does not belong to this user');
    }

    const salt = process.env.SOVEREIGN_KEY_SALT;
    if (!salt) {
      logger.error('[KYA-REGISTER] SOVEREIGN_KEY_SALT not set');
      return apiError('INTERNAL_ERROR', 'Identity service not configured');
    }

    const did = user.did || `did:axiom:pi:${encodeURIComponent(user.piUid)}`;
    const kyaDid = `did:axiom:kya:${agent.publicId}`;
    const keypair = deriveUserRootKey(user.piUid, salt);

    const created = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
    const userStampTypes = Array.isArray(user.stamps) ? user.stamps.map((s) => s.type) : [];
    const verifiedStamps = Array.from(new Set(['pi_kyc_verified', 'human_verified', ...userStampTypes]));
    const trustScore = Math.min(100, 40 + verifiedStamps.length * 10);

    const signingDoc = JSON.stringify(
      canonicalize({
        type: 'KYAAgentCredential',
        kyaDid,
        aipDid: did,
        agentId,
        agentType,
        capabilities,
        kycUidHash: hashPiUid(user.piUid),
        stamps: verifiedStamps,
        created,
        expiresAt,
      }),
      null,
      0,
    );
    const proofValue = signPayload(signingDoc, keypair.privateKey);

    let anchorHash: string;
    try {
      await prisma.$transaction(async (tx) => {
        const existingKyaAction = await tx.action.findFirst({
          where: { userId: user.id, type: 'kya_register' },
          select: { id: true },
        });
        const lastAction = await tx.action.findFirst({
          where: { userId: user.id },
          orderBy: { timestamp: 'desc' },
          select: { hash: true },
        });
        const parentHash = lastAction?.hash || GENESIS_HASH;
        const timestamp = new Date();
        const metadata = JSON.stringify({ agentId, kyaDid, agentType, capabilities, proofCreated: created });
        const hash = calculateActionHash(parentHash, {
          type: 'kya_register',
          xp: 0,
          metadata,
          userId: user.id,
          timestamp,
        });

        if (existingKyaAction) {
          await tx.action.update({
            where: { id: existingKyaAction.id },
            data: { metadata, hash, parentHash, timestamp },
          });
        } else {
          await tx.action.create({
            data: { userId: user.id, type: 'kya_register', xp: 0, metadata, hash, parentHash, timestamp },
          });
        }

        await tx.userAgent.update({
          where: { id: agent.id },
          data: { did: kyaDid },
        });

        anchorHash = hash;
      });
    } catch (txErr) {
      const message = txErr instanceof Error ? txErr.message : String(txErr);
      logger.error('[KYA-REGISTER] TrustChain append failed', message);
      return apiError('INTERNAL_ERROR', 'Failed to anchor KYA credential');
    }

    const result: KYAResult = {
      kyaDid,
      agentId,
      piUid: user.piUid,
      status: 'verified',
      trustScore,
      stamps: verifiedStamps,
      proof: {
        type: 'Ed25519Signature2020',
        created,
        verificationMethod: `${kyaDid}#keys-1`,
        proofPurpose: 'assertionMethod',
        proofValue,
      },
      trustChainAnchor: anchorHash!,
      expiresAt,
    };

    return apiSuccess({
      success: true,
      kya: result,
      aipDid: did,
      agentPublicKey: keypair.publicKey,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('[KYA-REGISTER] Error', message);
    return apiError('INTERNAL_ERROR', 'Failed to complete KYA registration');
  }
}

/** Resolves KYA credential status from the trust chain (public, rate-limited, PII-redacted). */
export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = await checkRateLimit(`kya-resolve:${ip}`, RATE_LIMITS.public);
  if (!rateLimit.allowed) {
    return apiError('RATE_LIMITED', 'Too many requests. Try again later.', undefined, rateLimitHeaders(rateLimit));
  }

  const { searchParams } = new URL(request.url);
  const agentId = searchParams.get('agentId');
  if (!agentId) {
    return apiError('VALIDATION_ERROR', 'agentId required');
  }

  const agent = await prisma.userAgent.findUnique({
    where: { id: agentId },
    include: { user: true },
  });
  if (!agent) {
    return apiError('NOT_FOUND', 'Agent not found');
  }

  const action = await prisma.action.findFirst({
    where: { userId: agent.userId, type: 'kya_register', metadata: { contains: agentId } },
    orderBy: { timestamp: 'desc' },
  });

  return apiSuccess({
    kyaDid: agent.did || `did:axiom:kya:${agent.publicId}`,
    agentId,
    kycUidHash: agent.user.piUid ? hashPiUid(agent.user.piUid) : null,
    status: action ? 'verified' : 'none',
    trustChainAnchor: action?.hash ?? null,
    anchoredAt: action?.timestamp ?? null,
    name: agent.name,
    publicId: agent.publicId,
  });
}