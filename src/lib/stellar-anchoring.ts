import { createHash } from "crypto";
import * as StellarSdk from "stellar-sdk";
import { canonicalize } from "./sanitize";

export const SOROBAN_PROTOCOL_VERSION = 28;
export const MAX_SOROBAN_BATCH_SIZE = 50;
const BASE_FEE_STROOPS = 100;

/**
 * Computes a deterministic SHA-256 hash of a signed Verifiable Credential.
 * The VC is canonicalized (sorted keys) before hashing to ensure determinism.
 */
export function computeVcHash(signedVc: Record<string, unknown>): string {
  const canonical = canonicalize(signedVc);
  const json = JSON.stringify(canonical, null, 0);
  return createHash("sha256").update(json).digest("hex");
}

export interface DidBatchAnchorEntry {
  did: string;
  vcHash: string;
  trustScore?: number;
}

export interface SorobanBatchAnchorPlan {
  protocolVersion: typeof SOROBAN_PROTOCOL_VERSION;
  contractId: string;
  functionName: "anchor_did_batch";
  merkleRoot: string;
  entryCount: number;
  estimatedFeeStroops: number;
  savingsVsSingleMemosPct: number;
  entries: DidBatchAnchorEntry[];
}

/**
 * Normalizes a Pi UID or DID into canonical `did:axiom:pi:<uid>` form.
 */
export function toCanonicalPiDid(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("did:axiom:pi:")) return trimmed;
  if (trimmed.startsWith("pi:")) return `did:axiom:pi:${trimmed.slice(3)}`;
  if (trimmed.startsWith("did:")) return trimmed;
  return `did:axiom:pi:${trimmed}`;
}

/**
 * Computes a deterministic SHA-256 Merkle root over sorted DID + VC-hash entries
 * for Soroban Protocol 28 grouped/batch smart-contract updates.
 */
export function computeDidBatchMerkleRoot(entries: DidBatchAnchorEntry[]): string {
  if (entries.length === 0) return "";
  const sorted = [...entries]
    .map((e) => ({
      did: toCanonicalPiDid(e.did),
      vcHash: e.vcHash.trim().toLowerCase(),
      trustScore: e.trustScore ?? 0,
    }))
    .sort((a, b) => (a.did === b.did ? a.vcHash.localeCompare(b.vcHash) : a.did.localeCompare(b.did)));

  let level = sorted.map((e) =>
    createHash("sha256")
      .update(`v28|${e.did}|${e.vcHash}|${e.trustScore}`)
      .digest("hex"),
  );

  while (level.length > 1) {
    const next: string[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i];
      const right = level[i + 1] ?? left;
      next.push(createHash("sha256").update(`${left}${right}`).digest("hex"));
    }
    level = next;
  }
  return level[0];
}

/**
 * Prepares a Protocol 28 Soroban batch contract anchor plan for multiple agent DIDs.
 * Amortizes N separate Horizon text-memo payment transactions into 1 Soroban contract call.
 */
export function buildSorobanDidBatchPlan(
  entries: DidBatchAnchorEntry[],
  contractId = process.env.SOROBAN_IDENTITY_CONTRACT_ID || "",
): SorobanBatchAnchorPlan {
  if (entries.length === 0) {
    throw new Error("At least one DID entry is required for Soroban batch anchoring");
  }
  if (entries.length > MAX_SOROBAN_BATCH_SIZE) {
    throw new Error(`Batch size ${entries.length} exceeds limit of ${MAX_SOROBAN_BATCH_SIZE}`);
  }
  if (contractId && !StellarSdk.StrKey.isValidContract(contractId)) {
    throw new Error("Invalid Soroban contract ID");
  }

  const normalized = entries
    .map((e) => ({
      did: toCanonicalPiDid(e.did),
      vcHash: e.vcHash.trim().toLowerCase(),
      trustScore: e.trustScore ?? 0,
    }))
    .sort((a, b) => (a.did === b.did ? a.vcHash.localeCompare(b.vcHash) : a.did.localeCompare(b.did)));

  for (const e of normalized) {
    if (!e.did || !/^[a-f0-9]{64}$/.test(e.vcHash)) {
      throw new Error(`Invalid DID or 64-char SHA-256 vcHash for entry ${e.did || "<empty>"}`);
    }
  }

  const singleCost = normalized.length * BASE_FEE_STROOPS;
  const savingsPct =
    normalized.length > 1
      ? Math.round(((singleCost - BASE_FEE_STROOPS) / singleCost) * 10000) / 100
      : 0;

  return {
    protocolVersion: SOROBAN_PROTOCOL_VERSION,
    contractId,
    functionName: "anchor_did_batch",
    merkleRoot: computeDidBatchMerkleRoot(normalized),
    entryCount: normalized.length,
    estimatedFeeStroops: BASE_FEE_STROOPS,
    savingsVsSingleMemosPct: savingsPct,
    entries: normalized,
  };
}

/**
 * Builds a Soroban Protocol 28 `anchor_did_batch` transaction ready for simulation/signing.
 */
export async function buildSorobanBatchAnchorTransaction(
  sourcePublicKey: string,
  entries: DidBatchAnchorEntry[],
  contractId = process.env.SOROBAN_IDENTITY_CONTRACT_ID || "",
): Promise<{ transaction: StellarSdk.Transaction; plan: SorobanBatchAnchorPlan }> {
  if (!contractId || !StellarSdk.StrKey.isValidContract(contractId)) {
    throw new Error("SOROBAN_IDENTITY_CONTRACT_ID must be a valid Soroban C-address");
  }
  const plan = buildSorobanDidBatchPlan(entries, contractId);
  const server = getStellarServer();
  const account = await server.loadAccount(sourcePublicKey);
  const contract = new StellarSdk.Contract(contractId);

  const scEntries = plan.entries.map((e) =>
    StellarSdk.nativeToScVal({
      did: e.did,
      vc_hash: e.vcHash,
      trust_score: e.trustScore ?? 0,
    }),
  );

  const transaction = new StellarSdk.TransactionBuilder(account, {
    fee: StellarSdk.BASE_FEE,
    networkPassphrase: getNetworkPassphrase(),
  })
    .addOperation(
      contract.call(
        "anchor_did_batch",
        StellarSdk.nativeToScVal(plan.merkleRoot, { type: "string" }),
        StellarSdk.xdr.ScVal.scvVec(scEntries),
      ),
    )
    .setTimeout(180)
    .build();

  return { transaction, plan };
}

const HORIZON_URLS = {
  testnet: "https://horizon-testnet.stellar.org",
  mainnet: "https://horizon.stellar.org",
} as const;

function getNetworkPassphrase(): string {
  return process.env.STELLAR_NETWORK === "mainnet"
    ? StellarSdk.Networks.PUBLIC
    : StellarSdk.Networks.TESTNET;
}

export function getStellarServer(): StellarSdk.Horizon.Server {
  const network = process.env.STELLAR_NETWORK === "mainnet" ? "mainnet" : "testnet";
  return new StellarSdk.Horizon.Server(HORIZON_URLS[network]);
}

/**
 * Builds a minimum-XLM transaction with the VC hash as a text memo.
 * The transaction must be signed by the user's Stellar keypair before submission.
 */
export async function buildAnchorTransaction(
  stellarAddress: string,
  vcHash: string,
): Promise<StellarSdk.Transaction> {
  const server = getStellarServer();
  const account = await server.loadAccount(stellarAddress);
  const passphrase = getNetworkPassphrase();

  // Stellar memo max 28 bytes — truncate if needed
  const memoText = vcHash.slice(0, 28);

  const transaction = new StellarSdk.TransactionBuilder(account, {
    fee: StellarSdk.BASE_FEE,
    networkPassphrase: passphrase,
  })
    .addOperation(
      StellarSdk.Operation.payment({
        destination: stellarAddress,
        asset: StellarSdk.Asset.native(),
        amount: "0.00001",
      }),
    )
    .addMemo(StellarSdk.Memo.text(memoText))
    .setTimeout(180)
    .build();

  return transaction;
}

/**
 * Submits a signed Stellar transaction to the network.
 * Returns the transaction hash and memo.
 */
export async function submitAnchorTransaction(
  signedTx: StellarSdk.Transaction,
): Promise<{ stellarTxId: string; memo: string }> {
  const server = getStellarServer();
  const result = await server.submitTransaction(signedTx);
  const memo =
    signedTx.memo.type === "text" && typeof signedTx.memo.value === "string"
      ? signedTx.memo.value
      : "";
  return { stellarTxId: result.hash, memo };
}

export interface VerifyResult {
  anchored: boolean;
  memoMatches: boolean;
  onChainHash: string;
  stellarTxId: string;
}

/**
 * Verifies a VC's on-chain anchor by:
 * 1. Fetching the transaction from Horizon
 * 2. Extracting the memo (VC hash)
 * 3. Comparing with freshly computed hash of the presented VC
 */
export async function verifyVcOnChain(
  signedVc: Record<string, unknown>,
  stellarTxId: string,
): Promise<VerifyResult> {
  const server = getStellarServer();

  try {
    const transaction = await server.transactions().transaction(stellarTxId).call();
    await server.operations().forTransaction(stellarTxId).call();

    const onChainHash = transaction.memo || "";
    const presentedHash = computeVcHash(signedVc);

    return {
      anchored: true,
      memoMatches: onChainHash === presentedHash.slice(0, 28),
      onChainHash,
      stellarTxId,
    };
  } catch {
    return {
      anchored: false,
      memoMatches: false,
      onChainHash: "",
      stellarTxId,
    };
  }
}

export interface AnchorResult {
  txHash: string;
  stellarTxId: string;
  memo: string;
  timestamp: string;
}

/**
 * Submits a client-signed Stellar XDR anchor transaction without ever touching
 * a user's raw Stellar secret key on the server (Zero Raw Keys Policy).
 *
 * Verifies:
 * 1. The XDR decodes to a valid Stellar Transaction on the active network.
 * 2. The transaction carries at least one cryptographic signature.
 * 3. The transaction's text memo matches the canonical SHA-256 hash prefix of `signedVc`.
 */
export async function submitSignedAnchorXdr(
  signedVc: Record<string, unknown>,
  signedXdr: string,
): Promise<AnchorResult> {
  const passphrase = getNetworkPassphrase();
  const parsedTx = StellarSdk.TransactionBuilder.fromXDR(signedXdr, passphrase);

  if (!(parsedTx instanceof StellarSdk.Transaction)) {
    throw new Error("Expected a standard Stellar Transaction XDR");
  }
  if (!parsedTx.signatures || parsedTx.signatures.length === 0) {
    throw new Error("Stellar transaction must be signed client-side before submission");
  }

  const vcHash = computeVcHash(signedVc);
  const expectedMemo = vcHash.slice(0, 28);
  const actualMemo =
    parsedTx.memo.type === "text" && typeof parsedTx.memo.value === "string"
      ? parsedTx.memo.value
      : "";

  if (actualMemo !== expectedMemo) {
    throw new Error("Transaction memo does not match Verifiable Credential hash");
  }

  // Enforce expected anchor operation shape: 1 native self-payment of 0.00001 XLM
  if (parsedTx.operations.length !== 1) {
    throw new Error("Anchor transaction must contain exactly one self-payment operation");
  }
  const op = parsedTx.operations[0];
  if (
    op.type !== "payment" ||
    !op.asset.isNative() ||
    Number(op.amount) !== 0.00001 ||
    (op.source || parsedTx.source) !== op.destination
  ) {
    throw new Error("Anchor operation must be a 0.00001 native XLM self-payment");
  }

  const { stellarTxId } = await submitAnchorTransaction(parsedTx);

  return {
    txHash: vcHash,
    stellarTxId,
    memo: expectedMemo,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Anchors a signed VC on the Stellar blockchain.
 * @deprecated Violates Zero Raw Keys Policy if called server-side. Prefer
 * `buildAnchorTransaction` (prepare unsigned XDR) + client signing + `submitSignedAnchorXdr`.
 */
export async function anchorVcHash(
  signedVc: Record<string, unknown>,
  userSecretKey: string,
): Promise<AnchorResult> {
  const keypair = StellarSdk.Keypair.fromSecret(userSecretKey);
  const vcHash = computeVcHash(signedVc);

  const transaction = await buildAnchorTransaction(keypair.publicKey(), vcHash);
  transaction.sign(keypair);

  const { stellarTxId } = await submitAnchorTransaction(transaction);

  return {
    txHash: vcHash,
    stellarTxId,
    memo: vcHash.slice(0, 28),
    timestamp: new Date().toISOString(),
  };
}
