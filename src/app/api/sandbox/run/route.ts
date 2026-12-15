import { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiSuccess, rateLimitHeaders } from "@/lib/errors";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limiter";
import { getClientIp } from "@/lib/ip";
import { requireAuth } from "@/lib/auth-middleware";
import { scanCommandArgs } from "@/lib/sandbox/ast-scanner";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ALLOWED_COMMANDS = new Set(["node", "python3", "echo", "ls", "pwd"]);

const SandboxRunSchema = z.object({
  command: z.string().trim().min(1, "Command is required").max(64),
  args: z.array(z.string().max(2048)).max(20).default([]),
});

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = await checkRateLimit(`sandbox-run:${ip}`, RATE_LIMITS.authenticated);
  if (!rateLimit.allowed) {
    return apiError(
      "RATE_LIMITED",
      "Too many sandbox requests. Try again later.",
      undefined,
      rateLimitHeaders(rateLimit),
    );
  }

  const auth = await requireAuth(request);
  if (auth.error) return auth.error;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Invalid JSON body");
  }

  const parsed = SandboxRunSchema.safeParse(rawBody);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid sandbox request",
      parsed.error.issues,
    );
  }

  const { command, args } = parsed.data;
  if (!ALLOWED_COMMANDS.has(command)) {
    return apiError(
      "FORBIDDEN",
      `Command "${command}" is not in the sandbox allowlist`,
    );
  }

  const scan = scanCommandArgs(command, args);
  if (!scan.allowed) {
    return apiError("FORBIDDEN", `Sandbox execution blocked: ${scan.reason}`);
  }

  let sandbox: Awaited<ReturnType<typeof import("@vercel/sandbox").Sandbox.create>> | null = null;
  const startedAt = Date.now();

  try {
    const { Sandbox } = await import("@vercel/sandbox");
    // Defense-in-depth: never inject platform AI Gateway credentials into
    // user-supplied sandbox executions, enforce deny-all egress networking,
    // and bound execution lifetime to 15 seconds.
    sandbox = await Sandbox.create({
      networkPolicy: "deny-all",
      persistent: false,
      timeout: 15_000,
    });

    const result = await sandbox.runCommand(command, args);
    const stdout = await result.stdout();
    const stderr = await result.stderr();

    return apiSuccess({
      sandboxId: sandbox.name,
      exitCode: result.exitCode,
      stdout,
      stderr,
      durationMs: Math.max(1, Date.now() - startedAt),
      zeroRawKeys: true,
      networkIsolated: true,
    });
  } catch (error) {
    logger.error("[SANDBOX-RUN] Execution error:", error);
    return apiError("INTERNAL_ERROR", "Sandbox execution failed");
  } finally {
    if (sandbox) {
      await sandbox.stop().catch((stopErr: unknown) => {
        logger.error("[SANDBOX-RUN] Failed to stop sandbox:", stopErr);
      });
    }
  }
}
