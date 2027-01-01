import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/errors";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const CACHE_TTL_MS = 600_000; // 10 minutes
const MAX_CACHE_ENTRIES = 80;
const UPSTREAM_TIMEOUT_MS = 4_500;

interface HeatmapPayload {
  hotelKey: string;
  checkOut: string;
  cheapDays: string[];
  averageDays: string[];
  highDays: string[];
}

const heatmapCache = new Map<string, { expiresAt: number; payload: HeatmapPayload }>();

const HeatmapQuerySchema = z.object({
  hotelKey: z
    .string()
    .trim()
    .regex(/^g\d+-d\d+$/, "Valid Xotelo hotel key required"),
  checkOut: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Valid YYYY-MM-DD checkOut required")
    .optional(),
});

function defaultCheckOutIso(): string {
  const next = new Date(Date.now() + 14 * 86_400_000);
  return next.toISOString().slice(0, 10);
}

function sanitizeDates(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item));
}

export async function GET(request: NextRequest) {
  const rawParams = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = HeatmapQuerySchema.safeParse(rawParams);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid heatmap query parameters",
      parsed.error.issues,
    );
  }

  const { hotelKey } = parsed.data;
  const checkOut = parsed.data.checkOut || defaultCheckOutIso();
  const cacheKey = `${hotelKey}:${checkOut}`;
  const now = Date.now();
  const cached = heatmapCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return NextResponse.json(cached.payload, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1200",
        "X-Alpha-Heatmap-Cache": "HIT",
      },
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const upstreamUrl = `https://data.xotelo.com/api/heatmap?hotel_key=${encodeURIComponent(
      hotelKey,
    )}&chk_out=${encodeURIComponent(checkOut)}`;

    const res = await fetch(upstreamUrl, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "AxiomID-AlphaTravel/1.0 (+https://axiomid.app/alpha-travel)",
      },
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const json = (await res.json()) as {
      result?: {
        heatmap?: {
          cheap_price_days?: unknown;
          average_price_days?: unknown;
          high_price_days?: unknown;
        };
      };
    };

    const heatmap = json?.result?.heatmap;
    const payload: HeatmapPayload = {
      hotelKey,
      checkOut,
      cheapDays: sanitizeDates(heatmap?.cheap_price_days),
      averageDays: sanitizeDates(heatmap?.average_price_days),
      highDays: sanitizeDates(heatmap?.high_price_days),
    };

    if (heatmapCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = heatmapCache.keys().next().value;
      if (oldestKey) heatmapCache.delete(oldestKey);
    }
    heatmapCache.set(cacheKey, { expiresAt: now + CACHE_TTL_MS, payload });

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1200",
        "X-Alpha-Heatmap-Cache": "MISS",
      },
    });
  } catch (err) {
    logger.warn("[ALPHA-TRAVEL-HEATMAP] Upstream heatmap fetch failed", {
      hotelKey,
      error: err instanceof Error ? err.message : "unknown",
    });
    return NextResponse.json(
      { error: "Price calendar temporarily unavailable", code: "UPSTREAM_UNAVAILABLE" },
      { status: 503 },
    );
  } finally {
    clearTimeout(timer);
  }
}
