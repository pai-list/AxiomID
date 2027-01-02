import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { apiError } from "@/lib/errors";
import {
  fliSearchDatesMcp,
  isKnownIataAirport,
  sanitizeGoogleFlightsUrl,
  type FliDateTierEntry,
} from "@/lib/fli";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const CACHE_TTL_MS = 600_000; // 10 minutes
const MAX_CACHE_ENTRIES = 80;
const FALLBACK_TIMEOUT_MS = 4_500;

export interface FlightDatesPayload {
  origin: string;
  destination: string;
  departureDate: string;
  startDate: string;
  endDate: string;
  tripDuration: number;
  oneWay: boolean;
  cheapestDate: string | null;
  cheapestPriceUsd: number | null;
  source: string;
  dates: FliDateTierEntry[];
}

const flightDatesCache = new Map<string, { expiresAt: number; payload: FlightDatesPayload }>();

const FlightDatesQuerySchema = z.object({
  origin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Valid 3-letter origin IATA code required"),
  destination: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Valid 3-letter destination IATA code required"),
  departureDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  tripDuration: z.coerce.number().int().min(1).max(30).default(3),
  adults: z.coerce.number().int().min(1).max(9).default(1),
  cabin: z.enum(["economy", "premium_economy", "business", "first"]).default("economy"),
  oneWay: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

function addDaysUtcIso(isoDate: string, deltaDays: number): string {
  const ms = Date.parse(`${isoDate}T00:00:00Z`);
  return new Date(ms + deltaDays * 86_400_000).toISOString().slice(0, 10);
}

function buildDateWindow(rawDeparture?: string): {
  departureDate: string;
  startDate: string;
  endDate: string;
} {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const tomorrowIso = new Date(today.getTime() + 86_400_000).toISOString().slice(0, 10);
  const defaultDep = new Date(today.getTime() + 7 * 86_400_000).toISOString().slice(0, 10);

  const departureDate = rawDeparture && rawDeparture >= tomorrowIso ? rawDeparture : defaultDep;
  const candidateStart = addDaysUtcIso(departureDate, -3);
  const startDate = candidateStart >= tomorrowIso ? candidateStart : tomorrowIso;
  const endDate = addDaysUtcIso(startDate, 8); // 9-day responsive window
  return { departureDate, startDate, endDate };
}

interface WhenToFlyFallbackItem {
  departure_date?: string;
  return_date?: string;
  price?: { amount?: number };
  book_url?: string;
}

async function fetchFallbackDateCalendar(
  origin: string,
  destination: string,
  startDate: string,
  endDate: string,
  tripDuration: number,
  adults: number,
  cabin: string,
  oneWay: boolean,
): Promise<FliDateTierEntry[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FALLBACK_TIMEOUT_MS);
  try {
    const gdsCabin = cabin === "business" || cabin === "first" ? "business" : "economy";
    const latestReturnDate = addDaysUtcIso(
      endDate,
      oneWay ? 14 : Math.max(14, tripDuration + 14),
    );
    const minDays = oneWay ? 1 : Math.max(1, tripDuration - 1);
    const maxDays = oneWay ? 1 : Math.min(30, tripDuration + 3);
    const url = `https://whentofly.io/search?from=airport:${encodeURIComponent(
      origin,
    )}&to=airport:${encodeURIComponent(destination)}&earliest=${encodeURIComponent(
      startDate,
    )}&latest=${encodeURIComponent(latestReturnDate)}&min_days=${minDays}&max_days=${maxDays}&one_way=${String(
      oneWay,
    )}&cabin=${gdsCabin}&adults=${adults}&currency=USD&top_n=24&ch=alpha-travel-dates`;

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "AxiomID-AlphaTravel/1.0 (+https://axiomid.app/alpha-travel)",
      },
      cache: "no-store",
    });
    if (!res.ok) return [];

    const json = (await res.json()) as { results?: WhenToFlyFallbackItem[] };
    const list = Array.isArray(json?.results) ? json.results : [];
    const byDate = new Map<string, { price: number; returnDate: string | null; bookingUrl?: string }>();

    for (const item of list) {
      const dep = item.departure_date;
      const amt = item.price?.amount;
      if (
        typeof dep !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(dep) ||
        typeof amt !== "number" ||
        !Number.isFinite(amt) ||
        amt <= 0
      ) {
        continue;
      }
      const rounded = Math.round(amt);
      const existing = byDate.get(dep);
      if (!existing || rounded < existing.price) {
        byDate.set(dep, {
          price: rounded,
          returnDate: oneWay ? null : item.return_date ?? null,
          bookingUrl: sanitizeGoogleFlightsUrl(item.book_url),
        });
      }
    }

    if (byDate.size === 0) return [];
    const entries = [...byDate.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    const prices = entries.map(([, v]) => v.price).sort((a, b) => a - b);
    const minP = prices[0]!;
    const maxP = prices[prices.length - 1]!;
    const span = maxP - minP;
    const cheapCut = span <= 4 ? minP : minP + span * 0.33;
    const highCut = span <= 4 ? maxP + 1 : minP + span * 0.72;

    return entries.map(([date, info]) => ({
      date,
      return_date: info.returnDate,
      price: info.price * Math.max(1, adults),
      per_passenger_price: info.price,
      currency: "USD",
      tier:
        info.price <= cheapCut
          ? "cheap"
          : info.price >= highCut
            ? "high"
            : "average",
      ...(info.bookingUrl ? { booking_url: info.bookingUrl } : {}),
    }));
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(request: NextRequest) {
  const rawParams = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = FlightDatesQuerySchema.safeParse(rawParams);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid flight dates parameters",
      parsed.error.issues,
    );
  }

  const { origin, destination, tripDuration, adults, cabin, oneWay } = parsed.data;
  if (origin === destination) {
    return apiError("VALIDATION_ERROR", "Origin and destination airports must differ");
  }
  if (!isKnownIataAirport(origin) || !isKnownIataAirport(destination)) {
    return apiError("VALIDATION_ERROR", "Unknown IATA airport code");
  }

  const { departureDate, startDate, endDate } = buildDateWindow(parsed.data.departureDate);
  const cacheKey = `${origin}:${destination}:${startDate}:${endDate}:${tripDuration}:${adults}:${cabin}:${String(oneWay)}`;
  const now = Date.now();
  const cached = flightDatesCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return NextResponse.json(cached.payload, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1200",
        "X-Alpha-Flight-Dates-Cache": "HIT",
      },
    });
  }

  const fliRes = await fliSearchDatesMcp({
    origin,
    destination,
    start_date: startDate,
    end_date: endDate,
    trip_duration: tripDuration,
    is_round_trip: !oneWay,
    cabin_class: cabin.toUpperCase(),
    passengers: adults,
    currency: "USD",
    sort_by_price: false,
  });

  let dates = fliRes.success ? fliRes.dates : [];
  let source = "Google Flights (fli MCP)";

  if (dates.length === 0) {
    logger.warn("[ALPHA-TRAVEL-FLIGHT-DATES] fli SearchDates empty/throttled, trying GDS fallback", {
      origin,
      destination,
      error: fliRes.error,
    });
    dates = await fetchFallbackDateCalendar(
      origin,
      destination,
      startDate,
      endDate,
      tripDuration,
      adults,
      cabin,
      oneWay,
    );
    if (dates.length > 0) {
      source = "Aviasales GDS";
    }
  }

  if (dates.length === 0) {
    return NextResponse.json(
      { error: "Flight price calendar temporarily unavailable", code: "UPSTREAM_UNAVAILABLE" },
      { status: 503 },
    );
  }

  const cheapest = [...dates].sort((a, b) => a.per_passenger_price - b.per_passenger_price)[0];
  const payload: FlightDatesPayload = {
    origin,
    destination,
    departureDate,
    startDate,
    endDate,
    tripDuration,
    oneWay,
    cheapestDate: cheapest?.date ?? null,
    cheapestPriceUsd: cheapest?.per_passenger_price ?? null,
    source,
    dates,
  };

  if (flightDatesCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = flightDatesCache.keys().next().value;
    if (oldestKey) flightDatesCache.delete(oldestKey);
  }
  flightDatesCache.set(cacheKey, { expiresAt: now + CACHE_TTL_MS, payload });

  return NextResponse.json(payload, {
    status: 200,
    headers: {
      "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1200",
      "X-Alpha-Flight-Dates-Cache": "MISS",
    },
  });
}
