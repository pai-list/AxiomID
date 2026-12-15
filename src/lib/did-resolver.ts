import { prisma } from "@/lib/prisma";
import { parsePiDid } from "@/lib/did";

const DID_SELECT = { id: true, did: true, piUid: true, kycStatus: true } as const;

export async function resolveDid(did: string) {
  const exact = await prisma.user.findFirst({
    where: { did: did },
    select: DID_SELECT,
  });

  if (exact) {
    return exact.did ? exact : null;
  }

  // Backwards-compatible resolution across canonical `did:axiom:pi:<uid>` and
  // legacy `did:axiom:axiomid.app:pi:<uid>` / username-based rows.
  const parsed = parsePiDid(did);
  if (!parsed) {
    return null;
  }

  const fallback = await prisma.user.findFirst({
    where: {
      OR: [
        { did: parsed.canonicalDid },
        { piUid: parsed.identifier },
        { piUsername: parsed.identifier },
      ],
    },
    select: DID_SELECT,
  });

  if (!fallback || !fallback.did) {
    return null;
  }

  return fallback;
}
