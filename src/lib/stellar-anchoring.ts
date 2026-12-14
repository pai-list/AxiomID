import { createHash } from "crypto";
import * as StellarSdk from "stellar-sdk";
import { canonicalize } from "./sanitize";

/**
 * Computes a deterministic SHA-256 hash of a signed Verifiable Credential.
 * The VC is canonicalized (sorted keys) before hashing to ensure determinism.
 */
export function computeVcHash(signedVc: Record<string, unknown>): string {
  const canonical = canonicalize(signedVc);
  const json = JSON.stringify(canonical, null, 0);
  return createHash("sha256").update(json).digest("hex");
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
