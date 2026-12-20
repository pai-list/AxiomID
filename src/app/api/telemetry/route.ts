import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    // Query live upstream gspace telemetry with a short 2.5s timeout
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);

    const upstream = await fetch("https://gspace.axiomid.app/api/telemetry", {
      cache: "no-store",
      signal: controller.signal,
    }).catch((err: unknown) => {
      logger.error("[TELEMETRY API] Upstream fetch failed:", err);
      return null;
    });

    clearTimeout(timer);

    if (upstream && upstream.ok) {
      const data = await upstream.json().catch(() => null);
      if (data) {
        return NextResponse.json(data, {
          headers: { "Cache-Control": "no-store, max-age=0" },
        });
      }
    }
  } catch (err: unknown) {
    logger.error("[TELEMETRY API] Unexpected error:", err);
  }

  return NextResponse.json(
    {
      error: "Upstream telemetry (gspace.axiomid.app) is unreachable",
      degraded: true,
      fallback: false,
      timestamp: new Date().toISOString(),
    },
    {
      status: 503,
      headers: { "Cache-Control": "no-store, max-age=0" },
    },
  );
}
