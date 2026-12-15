import { z } from "zod";
import crypto from "crypto";


const DID_METHOD = "did:axiom";

const UserIdSchema = z.string().min(1);

export function createUserDid(userId: string): string {
  UserIdSchema.parse(userId);
  return `${DID_METHOD}:pi:${userId}`;
}

export function createIssuerDid(): string {
  return `${DID_METHOD}:issuer`;
}

export function createPiDid(uid: string): string {
  UserIdSchema.parse(uid);
  return `${DID_METHOD}:pi:${encodeURIComponent(uid)}`;
}

export function deriveDid(assertion: string): string {
  const parts = assertion.split(".");
  const payload = parts[1] || "";
  const hash = crypto.createHash("sha256").update(payload).digest("hex");
  return `did:axiom:pi:${hash.slice(0, 16)}`;
}

export interface ParsedPiDid {
  canonicalDid: string;
  identifier: string;
  isLegacy: boolean;
}

function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Parses a canonical (`did:axiom:pi:<uid>`) or legacy (`did:axiom:axiomid.app:pi:<uid>`)
 * Pi DID into its decoded identifier and canonical form.
 */
export function parsePiDid(did: string): ParsedPiDid | null {
  if (!did || did.includes("#")) return null;

  const canonicalPrefix = `${DID_METHOD}:pi:`;
  if (did.startsWith(canonicalPrefix)) {
    const rawId = did.slice(canonicalPrefix.length);
    if (!rawId || rawId.includes(":")) return null;
    const identifier = safeDecodeURIComponent(rawId);
    return {
      canonicalDid: createPiDid(identifier),
      identifier,
      isLegacy: false,
    };
  }

  const legacyPrefix = `${DID_METHOD}:axiomid.app:pi:`;
  if (did.startsWith(legacyPrefix)) {
    const rawId = did.slice(legacyPrefix.length);
    if (!rawId || rawId.includes(":")) return null;
    const identifier = safeDecodeURIComponent(rawId);
    return {
      canonicalDid: createPiDid(identifier),
      identifier,
      isLegacy: true,
    };
  }

  return null;
}

/**
 * Normalizes legacy Pi DIDs (`did:axiom:axiomid.app:pi:<uid>`) to the canonical
 * `did:axiom:pi:<uid>` format; leaves non-Pi DIDs unchanged.
 */
export function normalizePiDid(did: string): string {
  const parsed = parsePiDid(did);
  return parsed ? parsed.canonicalDid : did;
}

