import { NextRequest } from "next/server";
import { captureDiagnostic } from "@/lib/diagnostics/capture";
import { apiError, apiSuccess, rateLimitHeaders } from "@/lib/errors";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limiter";
import { getClientIp } from "@/lib/ip";
import { logger } from "@/lib/logger";
import { z } from "zod";

const MAX_CAPTURE_BYTES = 8192;
const MAX_DETAILS_BYTES = 4096;
const MAX_DETAILS_KEYS = 20;

const CaptureSchema = z.object({
  level: z.enum(["error", "warn", "info"]).default("error"),
  source: z.enum(["pi-sdk", "api", "auth", "payment", "client", "network"]),
  message: z.string().min(1, "message is required").max(2000),
  details: z
    .record(z.string(), z.unknown())
    .refine((obj) => Object.keys(obj).length <= MAX_DETAILS_KEYS, "Too many detail keys")
    .refine(
      (obj) => {
        try {
          return JSON.stringify(obj).length <= MAX_DETAILS_BYTES;
        } catch {
          return false;
        }
      },
      "details payload too large",
    )
    .optional(),
  url: z.string().max(2000).optional(),
});

/** ponytail: no requireAuth — diagnostics must capture pre-auth errors (Pi.init, Pi.authenticate failures) */
export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rateLimit = await checkRateLimit(`diagnostics-capture:${ip}`, RATE_LIMITS.anonymous);
  if (!rateLimit.allowed) {
    return apiError("RATE_LIMITED", "Too many requests.", undefined, rateLimitHeaders(rateLimit));
  }

  let body: unknown;
  try {
    const raw = await req.text();
    if (raw.length > MAX_CAPTURE_BYTES) {
      return apiError("VALIDATION_ERROR", "Diagnostic payload exceeds size limit");
    }
    body = JSON.parse(raw);
  } catch (err) {
    logger.error("[DIAG-CAPTURE] Invalid JSON body", err);
    return apiError("VALIDATION_ERROR", "Invalid JSON body");
  }

  const parsed = CaptureSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("VALIDATION_ERROR", parsed.error.issues[0].message, parsed.error.issues);
  }

  try {
    const entry = captureDiagnostic({
      ...parsed.data,
      url: parsed.data.url || req.headers.get("referer") || undefined,
      userAgent: req.headers.get("user-agent") || undefined,
    });

    return apiSuccess({ ok: true, id: entry.id });
  } catch (err) {
    logger.error("[DIAG-CAPTURE] Failed to capture diagnostic", err);
    return apiError("INTERNAL_ERROR", "Failed to capture diagnostic");
  }
}
