import { NextRequest } from "next/server";
import { z } from "zod";
import { logger } from "@/lib/logger";
import { apiError, apiSuccess, rateLimitHeaders } from "@/lib/errors";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limiter";
import { getClientIp } from "@/lib/ip";
import { DATALAB_EVAL_CATALOG, EARN_EXCHANGE_BASE_URL, PI_DATALAB_BASE_URL } from "@/lib/pi-datalab";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const EvalsRequestSchema = z.object({
  targets: z
    .array(z.enum(["llms", "agent_json", "agentic_txt", "mcp", "skills"]))
    .optional(),
  publishToDataLab: z.boolean().optional(),
});

/**
 * Lists Pi DataLab Truth-Check & Agent Eval tasks bridged with earn.axiomid.app.
 */
export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = await checkRateLimit(`evals-get:${ip}`, RATE_LIMITS.anonymous);
  if (!rateLimit.allowed) {
    return apiError("RATE_LIMITED", "Too many requests", undefined, rateLimitHeaders(rateLimit));
  }

  return apiSuccess({
    bridge: "pi-datalab-earn",
    dataLabUrl: PI_DATALAB_BASE_URL,
    earnExchangeUrl: EARN_EXCHANGE_BASE_URL,
    requiresKyaVerified: true,
    tasks: DATALAB_EVAL_CATALOG,
  });
}

interface EvalTargetResult {
  id: string;
  url: string;
  status: number;
  ok: boolean;
  latencyMs: number;
  schemaValid: boolean;
  summary: string;
}

async function runProbe(
  id: string,
  url: string,
  validate: (body: string, contentType: string) => { valid: boolean; summary: string },
  init?: RequestInit
): Promise<EvalTargetResult> {
  const start = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(url, {
      ...init,
      cache: "no-store",
      signal: controller.signal,
    });
    const latencyMs = Math.round(performance.now() - start);
    const contentType = response.headers.get("content-type") || "";
    const text = await response.text();
    const check = validate(text, contentType);
    return {
      id,
      url,
      status: response.status,
      ok: response.ok && check.valid,
      latencyMs,
      schemaValid: check.valid,
      summary: check.summary,
    };
  } catch (error) {
    const latencyMs = Math.round(performance.now() - start);
    return {
      id,
      url,
      status: 0,
      ok: false,
      latencyMs,
      schemaValid: false,
      summary: error instanceof Error ? error.message : "Network error",
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = await checkRateLimit(`evals-post:${ip}`, RATE_LIMITS.authenticated);
  if (!rateLimit.allowed) {
    return apiError("RATE_LIMITED", "Too many eval requests. Try again later.", undefined, rateLimitHeaders(rateLimit));
  }

  let body: unknown = {};
  try {
    const text = await request.text();
    if (text.trim()) {
      body = JSON.parse(text);
    }
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid JSON body");
  }

  const parsed = EvalsRequestSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid request");
  }

  try {
    const origin = request.nextUrl.origin;
    const requested = new Set(
      parsed.data.targets ?? ["llms", "agent_json", "agentic_txt", "mcp", "skills"]
    );

    const probes: Promise<EvalTargetResult>[] = [];

    if (requested.has("llms")) {
      probes.push(
        runProbe("llms", `${origin}/llms.txt`, (text) => ({
          valid: text.includes("AxiomID") && text.length > 50,
          summary: `${text.length} chars`,
        }))
      );
    }

    if (requested.has("agent_json")) {
      probes.push(
        runProbe("agent_json", `${origin}/agent.json`, (text) => {
          try {
            const data: unknown = JSON.parse(text);
            const ok = Boolean(data && typeof data === "object" && "name" in data);
            return { valid: ok, summary: ok ? "Valid agent.json manifest" : "Missing name field" };
          } catch {
            return { valid: false, summary: "Invalid JSON" };
          }
        })
      );
    }

    if (requested.has("agentic_txt")) {
      probes.push(
        runProbe("agentic_txt", `${origin}/agentic.txt`, (text) => ({
          valid: text.trim().length > 20,
          summary: `${text.split("\n").length} lines`,
        }))
      );
    }

    if (requested.has("mcp")) {
      probes.push(
        runProbe(
          "mcp",
          "https://mcp.axiomid.app/mcp",
          (text) => {
            try {
              const data: unknown = JSON.parse(text);
              const ok = Boolean(
                data &&
                  typeof data === "object" &&
                  "result" in data
              );
              return { valid: ok, summary: ok ? "JSON-RPC tools/list OK" : "Unexpected MCP payload" };
            } catch {
              return { valid: false, summary: "Non-JSON response" };
            }
          },
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
          }
        )
      );
    }

    if (requested.has("skills")) {
      probes.push(
        runProbe("skills", "https://skills.axiomid.app/api/skills", (text) => {
          try {
            const data: unknown = JSON.parse(text);
            const ok = Boolean(data && typeof data === "object" && ("skills" in data || Array.isArray(data)));
            return { valid: ok, summary: ok ? "Skills registry JSON OK" : "Unexpected skills payload" };
          } catch {
            return { valid: false, summary: "Non-JSON response" };
          }
        })
      );
    }

    const results = await Promise.all(probes);
    const passed = results.filter((r) => r.ok).length;
    const total = results.length;
    const score = total > 0 ? Math.round((passed / total) * 100) : 0;

    return apiSuccess({
      score,
      passed,
      total,
      results,
      evaluatedAt: new Date().toISOString(),
      ...(parsed.data.publishToDataLab
        ? {
            dataLabBridge: {
              earnUrl: `${EARN_EXCHANGE_BASE_URL}/api/bounties`,
              dataLabUrl: PI_DATALAB_BASE_URL,
              eligibleTasks: DATALAB_EVAL_CATALOG.map((t) => ({
                id: t.id,
                title: t.title,
                rewardPi: t.rewardPi,
                requiresKyaVerified: t.requiresKyaVerified,
              })),
            },
          }
        : {}),
    });
  } catch (error) {
    logger.error("[EVALS-POST] Evaluation failed:", error);
    return apiError("INTERNAL_ERROR", "Failed to run live evaluations");
  }
}
