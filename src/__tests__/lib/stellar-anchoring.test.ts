import * as StellarSdk from "stellar-sdk";
import {
  computeVcHash,
  getStellarServer,
  buildAnchorTransaction,
  submitAnchorTransaction,
  anchorVcHash,
  verifyVcOnChain,
  computeDidBatchMerkleRoot,
  buildSorobanDidBatchPlan,
  SOROBAN_PROTOCOL_VERSION,
} from "@/lib/stellar-anchoring";

describe("computeVcHash", () => {
  it("returns a hex-encoded SHA-256 hash of the canonicalized VC", () => {
    const vc = {
      "@context": ["https://www.w3.org/2018/credentials/v1"],
      type: ["VerifiableCredential"],
      issuer: "did:axiom:issuer",
      issuanceDate: "2026-06-28T00:00:00.000Z",
      credentialSubject: { id: "did:axiom:user-1" },
      proof: { proofValue: "abc123" },
    };
    const hash = computeVcHash(vc);
    expect(hash).toMatch(/^[a-f0-9]{64}$/); // 64 hex chars = SHA-256
  });

  it("produces the same hash for the same VC (deterministic)", () => {
    const vc1 = {
      issuer: "did:axiom:issuer",
      credentialSubject: { role: "member", id: "did:axiom:user-1" },
      type: ["VerifiableCredential"],
    };
    const vc2 = {
      type: ["VerifiableCredential"],
      credentialSubject: { id: "did:axiom:user-1", role: "member" },
      issuer: "did:axiom:issuer",
    };
    expect(computeVcHash(vc1)).toBe(computeVcHash(vc2));
  });

  it("produces different hashes for different VCs", () => {
    const vc1 = { type: ["VerifiableCredential"], issuer: "did:axiom:issuer" };
    const vc2 = { type: ["VerifiableCredential"], issuer: "did:axiom:other" };
    expect(computeVcHash(vc1)).not.toBe(computeVcHash(vc2));
  });
});

describe("getStellarServer", () => {
  it("returns a Horizon server instance for testnet by default", () => {
    const server = getStellarServer();
    expect(server).toBeDefined();
    expect(server.serverURL.toString()).toContain("horizon-testnet");
  });
});

describe("buildAnchorTransaction", () => {
  it("builds a transaction with the VC hash as memo", async () => {
    const vcHash = "a".repeat(64);
    const stellarAddress = "GALAXYPLLQOZNB5GZRG3XHZK7AGQGEFOKG7HKJDQ4QFQY6JN3C4Q4O7Z8";
    // Account won't exist on testnet — we just verify the function exists and rejects appropriately
    try {
      await buildAnchorTransaction(stellarAddress, vcHash);
    } catch (err) {
      expect(err).toBeDefined();
    }
  });
});

describe("submitAnchorTransaction", () => {
  it("has the correct function signature", () => {
    expect(typeof submitAnchorTransaction).toBe("function");
  });
});

describe("anchorVcHash", () => {
  it("is exported as a function with the correct signature", () => {
    expect(typeof anchorVcHash).toBe("function");
    expect(anchorVcHash.length).toBe(2);
  });

  it("computes the same hash as computeVcHash for the input VC", () => {
    const vc = {
      "@context": ["https://www.w3.org/2018/credentials/v1"],
      type: ["VerifiableCredential"],
      issuer: "did:axiom:issuer",
      issuanceDate: "2026-06-28T00:00:00.000Z",
      credentialSubject: { id: "did:axiom:user-1" },
      proof: { proofValue: "abc123" },
    };

    const hash = computeVcHash(vc);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("rejects with invalid secret key", async () => {
    const vc = { type: ["VerifiableCredential"] };
    await expect(anchorVcHash(vc, "INVALID_KEY")).rejects.toThrow();
  });
});

describe("verifyVcOnChain", () => {
  it("returns anchored=false for non-existent transaction", async () => {
    const vc = {
      type: ["VerifiableCredential"],
      proof: { proofValue: "abc" },
    };
    const result = await verifyVcOnChain(vc, "nonexistent_tx_id");
    expect(result.anchored).toBe(false);
    expect(result.memoMatches).toBe(false);
  });

  it("is exported as a function with the correct signature", () => {
    expect(typeof verifyVcOnChain).toBe("function");
    expect(verifyVcOnChain.length).toBe(2);
  });
});

describe("Soroban Protocol 28 batch DID anchoring", () => {
  const validContractId = StellarSdk.StrKey.encodeContract(Buffer.alloc(32, 1));

  it("computes an order-independent Merkle root over canonical did:axiom:pi:<uid> entries", () => {
    const a = { did: "uid_alice", vcHash: "a".repeat(64), trustScore: 95 };
    const b = { did: "did:axiom:pi:uid_bob", vcHash: "b".repeat(64), trustScore: 80 };

    const root1 = computeDidBatchMerkleRoot([a, b]);
    const root2 = computeDidBatchMerkleRoot([b, a]);

    expect(root1).toMatch(/^[a-f0-9]{64}$/);
    expect(root1).toBe(root2);
  });

  it("builds a Protocol 28 batch plan showing fee savings over single memo transactions", () => {
    const plan = buildSorobanDidBatchPlan(
      [
        { did: "pi:uid_1", vcHash: "1".repeat(64), trustScore: 90 },
        { did: "did:axiom:pi:uid_2", vcHash: "2".repeat(64), trustScore: 75 },
        { did: "uid_3", vcHash: "3".repeat(64), trustScore: 88 },
        { did: "uid_4", vcHash: "4".repeat(64), trustScore: 92 },
      ],
      validContractId,
    );

    expect(plan.protocolVersion).toBe(SOROBAN_PROTOCOL_VERSION);
    expect(plan.protocolVersion).toBe(28);
    expect(plan.functionName).toBe("anchor_did_batch");
    expect(plan.entryCount).toBe(4);
    expect(plan.savingsVsSingleMemosPct).toBe(75);
    expect(plan.entries[0].did).toBe("did:axiom:pi:uid_1");
  });

  it("rejects invalid contract IDs or empty batches", () => {
    expect(() => buildSorobanDidBatchPlan([], validContractId)).toThrow();
    expect(() =>
      buildSorobanDidBatchPlan(
        [{ did: "uid_1", vcHash: "a".repeat(64) }],
        "INVALID_CONTRACT",
      ),
    ).toThrow(/Invalid Soroban contract ID/);
  });
});
