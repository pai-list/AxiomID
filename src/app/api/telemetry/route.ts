import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const CACHE_TTL_MS = 15_000;
const STALE_MAX_AGE_MS = 120_000;
const UPSTREAM_TIMEOUT_MS = 4000;

let cachedSnapshot: { data: Record<string, unknown>; ts: number } | null = null;

export async function GET() {
  const now = Date.now();
  if (cachedSnapshot && now - cachedSnapshot.ts < CACHE_TTL_MS) {
    return NextResponse.json(cachedSnapshot.data, {
      headers: { "Cache-Control": "public, s-maxage=15, stale-while-revalidate=30" },
    });
  }

  try {
    // Query live upstream gspace telemetry with a 4s timeout (> gspace 1.8s probe cap)
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

    const upstream = await fetch("https://gspace.axiomid.app/api/telemetry", {
      cache: "no-store",
      signal: controller.signal,
    }).catch((err: unknown) => {
      if (!(err instanceof Error && err.name === "AbortError")) {
        logger.error("[TELEMETRY API] Upstream fetch failed:", err);
      } else {
        logger.warn("[TELEMETRY API] Upstream fetch timed out after 4000ms");
      }
      return null;
    });

    clearTimeout(timer);

    if (upstream && upstream.ok) {
      const data = (await upstream.json().catch(() => null)) as Record<string, unknown> | null;
      if (data && typeof data === "object") {
        cachedSnapshot = { data, ts: Date.now() };
        return NextResponse.json(data, {
          headers: { "Cache-Control": "public, s-maxage=15, stale-while-revalidate=30" },
        });
      }
    }
  } catch (err: unknown) {
    logger.error("[TELEMETRY API] Unexpected error:", err);
  }

  // Return last genuine live snapshot if still within stale window (zero fabricated values)
  if (cachedSnapshot && Date.now() - cachedSnapshot.ts < STALE_MAX_AGE_MS) {
    return NextResponse.json(
      {
        ...cachedSnapshot.data,
        stale: true,
        cachedAt: new Date(cachedSnapshot.ts).toISOString(),
      },
      {
        headers: { "Cache-Control": "public, s-maxage=5, stale-while-revalidate=15" },
      },
    );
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
