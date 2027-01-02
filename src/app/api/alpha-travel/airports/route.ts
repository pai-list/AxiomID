import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/errors";
import { fliFindAirports } from "@/lib/fli";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const AirportQuerySchema = z.object({
  q: z.string().trim().max(80).default(""),
  limit: z.coerce.number().int().min(1).max(30).default(10),
});

export async function GET(request: NextRequest) {
  const rawParams = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = AirportQuerySchema.safeParse(rawParams);
  if (!parsed.success) {
    logger.warn("[ALPHA-TRAVEL-AIRPORTS] Invalid airport query parameters", {
      error: parsed.error.issues[0]?.message,
    });
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid airport query parameters",
      parsed.error.issues,
    );
  }

  const result = fliFindAirports(parsed.data.q, parsed.data.limit);
  return NextResponse.json(result, {
    status: 200,
    headers: {
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
