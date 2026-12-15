import { createHash } from "crypto";
import { createPiDid } from "@/lib/did";

export const PI_DATALAB_BASE_URL = "https://datalab.minepi.com";
export const EARN_EXCHANGE_BASE_URL = "https://earn.axiomid.app";

export type DataLabTaskCategory =
  | "truth_check"
  | "agent_eval_ranking"
  | "kya_safety_audit";

export interface DataLabEvalTask {
  id: string;
  category: DataLabTaskCategory;
  title: string;
  description: string;
  rewardPi: number;
  xpBonus: number;
  requiresKyaVerified: true;
  source: "pi_datalab" | "axiomid_evals";
  earnUrl: string;
  dataLabUrl: string;
  specUrl: string;
}

export const DATALAB_EVAL_CATALOG: readonly DataLabEvalTask[] = [
  {
    id: "datalab_truth_check_201",
    category: "truth_check",
    title: "Truth-Check & Hallucination Audit (Pi DataLab)",
    description:
      "Verify AI agent responses against live /llms.txt, /agent.json, and MCP tool schemas; flag unverified claims.",
    rewardPi: 2.5,
    xpBonus: 75,
    requiresKyaVerified: true,
    source: "pi_datalab",
    earnUrl: `${EARN_EXCHANGE_BASE_URL}/api/bounties`,
    dataLabUrl: PI_DATALAB_BASE_URL,
    specUrl: "https://axiomid.app/api/evals",
  },
  {
    id: "datalab_agent_rank_202",
    category: "agent_eval_ranking",
    title: "Agent Preference Ranking & Safety Eval",
    description:
      "Compare two autonomous agent outputs for Muraqabah honesty, quad-lingual clarity, and zero-raw-key compliance.",
    rewardPi: 1.75,
    xpBonus: 50,
    requiresKyaVerified: true,
    source: "axiomid_evals",
    earnUrl: `${EARN_EXCHANGE_BASE_URL}/api/bounties`,
    dataLabUrl: PI_DATALAB_BASE_URL,
    specUrl: "https://axiomid.app/api/evals",
  },
  {
    id: "datalab_kya_audit_203",
    category: "kya_safety_audit",
    title: "KYA Pioneer Identity & Passport Consistency Check",
    description:
      "Audit agent-to-human delegation records and verify canonical did:axiom:pi:<uid> binding before Soroban batch anchoring.",
    rewardPi: 3.0,
    xpBonus: 100,
    requiresKyaVerified: true,
    source: "pi_datalab",
    earnUrl: `${EARN_EXCHANGE_BASE_URL}/api/bounties`,
    dataLabUrl: PI_DATALAB_BASE_URL,
    specUrl: "https://axiomid.app/api/evals",
  },
] as const;

export function getDataLabEvalTask(taskId: string): DataLabEvalTask | undefined {
  return DATALAB_EVAL_CATALOG.find((t) => t.id === taskId);
}

export interface DataLabSettlementSummary {
  taskId: string;
  pioneerDid: string;
  piUid: string;
  rewardPi: number;
  xpBonus: number;
  verdictHash: string;
  settlementChannel: "earn.axiomid.app" | "pi_datalab";
  settledAt: string;
}

/**
 * Computes a deterministic, auditable SHA-256 settlement digest for a Pioneer's DataLab evaluation submission.
 */
export function buildDataLabSettlement(params: {
  task: DataLabEvalTask;
  piUid: string;
  verdict: "pass" | "fail" | "needs_review";
  notes: string;
  evalScore?: number;
}): DataLabSettlementSummary {
  const pioneerDid = createPiDid(params.piUid);
  const settledAt = new Date().toISOString();
  const canonicalPayload = JSON.stringify({
    taskId: params.task.id,
    pioneerDid,
    verdict: params.verdict,
    evalScore: params.evalScore ?? null,
    notes: params.notes.trim(),
  });
  const verdictHash = createHash("sha256").update(canonicalPayload).digest("hex");

  return {
    taskId: params.task.id,
    pioneerDid,
    piUid: params.piUid,
    rewardPi: params.task.rewardPi,
    xpBonus: params.task.xpBonus,
    verdictHash,
    settlementChannel: "earn.axiomid.app",
    settledAt,
  };
}
