import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { logger } from "@/lib/logger";
import { apiError } from "@/lib/errors";
import {
  CITY_HUBS,
  CITY_HUB_BY_CODE,
  computeDistanceKm,
  type FlightListing,
  type LiveCurrencyRates,
  type OtaQuote,
  type PackageListing,
  type StayListing,
  type StayXCabin,
} from "@/components/stayx/stayx-catalog";
import {
  fliGetBookingLinkMcp,
  getAirportLocalizedCity,
  isKnownIataAirport,
  sanitizeGoogleFlightsUrl,
  searchGoogleFlightsForAlphaTravel,
} from "@/lib/fli";

export const dynamic = "force-dynamic";

const CACHE_TTL_MS = 180_000;
const MAX_CACHE_ENTRIES = 60;
const UPSTREAM_TIMEOUT_MS = 5_500;

interface LiveTravelPayload {
  rates: LiveCurrencyRates;
  stays: StayListing[];
  flights: FlightListing[];
  packages: PackageListing[];
  meta: {
    fetchedAt: string;
    checkIn: string;
    checkOut: string;
    nights: number;
    origin: string;
    city: string;
    adults: number;
    cabin: StayXCabin;
    oneWay: boolean;
    sort: "best_value" | "popularity" | "distance";
    sources: {
      flights: string;
      hotels: string;
      fx: string;
    };
  };
}

const responseCache = new Map<string, { expiresAt: number; payload: LiveTravelPayload }>();

const LiveQuerySchema = z.object({
  city: z.string().trim().toUpperCase().default("DXB"),
  origin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/)
    .default("KWI"),
  destination: z.string().trim().toUpperCase().optional(),
  checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  adults: z.coerce.number().int().min(1).max(9).default(2),
  cabin: z.enum(["economy", "premium_economy", "business", "first"]).default("economy"),
  oneWay: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  sort: z.enum(["best_value", "popularity", "distance"]).default("best_value"),
});

const GRADIENTS = [
  "from-sky-500/30 via-cyan-500/20 to-amber-500/20",
  "from-emerald-500/30 via-teal-500/20 to-sky-500/20",
  "from-amber-500/30 via-orange-500/20 to-rose-500/20",
  "from-indigo-500/30 via-sky-500/20 to-emerald-500/20",
];

function addDaysIso(baseDate: Date, days: number): string {
  const next = new Date(baseDate.getTime() + days * 86_400_000);
  return next.toISOString().slice(0, 10);
}

function clampDates(rawIn?: string, rawOut?: string): { checkIn: string; checkOut: string; nights: number } {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const minCheckIn = addDaysIso(today, 1);

  let checkIn = rawIn && rawIn >= minCheckIn ? rawIn : addDaysIso(today, 7);
  let checkOut = rawOut && rawOut > checkIn ? rawOut : addDaysIso(new Date(`${checkIn}T00:00:00Z`), 3);

  const startMs = Date.parse(`${checkIn}T00:00:00Z`);
  const endMs = Date.parse(`${checkOut}T00:00:00Z`);
  const diffDays = Number.isNaN(startMs) || Number.isNaN(endMs) ? 3 : Math.round((endMs - startMs) / 86_400_000);
  const nights = Math.max(1, Math.min(30, diffDays));

  if (diffDays > 30) {
    checkOut = addDaysIso(new Date(startMs), 30);
  } else if (diffDays < 1) {
    checkIn = addDaysIso(today, 7);
    checkOut = addDaysIso(today, 10);
  }

  return { checkIn, checkOut, nights };
}

async function fetchJsonWithTimeout(url: string, timeoutMs = UPSTREAM_TIMEOUT_MS): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "AxiomID-AlphaTravel/1.0 (+https://axiomid.app/alpha-travel)",
      },
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} for ${url}`);
    }
    return (await res.json()) as unknown;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLiveRates(): Promise<LiveCurrencyRates> {
  const [fxRes, piRes] = await Promise.allSettled([
    fetchJsonWithTimeout("https://open.er-api.com/v6/latest/USD", 4_000),
    fetchJsonWithTimeout("https://www.okx.com/api/v5/market/ticker?instId=PI-USDT", 4_000),
  ]);

  let kwd: number | null = null;
  if (fxRes.status === "fulfilled" && fxRes.value && typeof fxRes.value === "object") {
    const rates = (fxRes.value as { rates?: Record<string, unknown> }).rates;
    const rawKwd = rates?.KWD;
    if (typeof rawKwd === "number" && Number.isFinite(rawKwd) && rawKwd > 0) {
      kwd = Math.round(rawKwd * 10000) / 10000;
    }
  }

  let piUsd: number | null = null;
  let piPerUsd: number | null = null;
  if (piRes.status === "fulfilled" && piRes.value && typeof piRes.value === "object") {
    const data = (piRes.value as { data?: Array<{ last?: string }> }).data;
    const lastStr = data?.[0]?.last;
    const parsed = lastStr ? Number.parseFloat(lastStr) : NaN;
    if (Number.isFinite(parsed) && parsed > 0) {
      piUsd = parsed;
      piPerUsd = Math.round((1 / parsed) * 100) / 100;
    }
  }

  return {
    usd: 1,
    kwd,
    piUsd,
    piPerUsd,
    updatedAt: new Date().toISOString(),
  };
}

function extractTimeHHMM(isoLocal: unknown): string {
  if (typeof isoLocal !== "string") return "--:--";
  const match = isoLocal.match(/T(\d{2}:\d{2})/);
  return match ? match[1] : "--:--";
}

function computeFlightDuration(
  depIso: unknown,
  arrIso: unknown,
  durationDays: unknown,
): string {
  if (typeof depIso === "string" && typeof arrIso === "string") {
    const start = Date.parse(depIso);
    const end = Date.parse(arrIso);
    if (!Number.isNaN(start) && !Number.isNaN(end) && end > start) {
      const mins = Math.round((end - start) / 60_000);
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      return `${h}h ${m.toString().padStart(2, "0")}m`;
    }
  }
  if (typeof durationDays === "number" && Number.isFinite(durationDays) && durationDays > 0) {
    return `${durationDays}d trip`;
  }
  return "Live fare";
}

interface XoteloHotelRaw {
  name?: string;
  key?: string;
  accommodation_type?: string;
  url?: string;
  geo?: { latitude?: number; longitude?: number };
  review_summary?: { rating?: number; count?: number };
  image?: string;
  merchandising_labels?: string[];
}

async function fetchHotelsForCity(
  cityCode: string,
  checkIn: string,
  checkOut: string,
  adults: number,
  limitPerCity: number,
  sort: "best_value" | "popularity" | "distance",
): Promise<StayListing[]> {
  const hub = CITY_HUB_BY_CODE[cityCode];
  if (!hub) return [];

  const listUrl = `https://data.xotelo.com/api/list?location_key=${encodeURIComponent(
    hub.xoteloLocationKey,
  )}&offset=0&limit=${limitPerCity}&sort=${sort}`;
  const listJson = (await fetchJsonWithTimeout(listUrl)) as {
    result?: { list?: XoteloHotelRaw[] };
  };
  const properties = Array.isArray(listJson?.result?.list) ? listJson.result.list : [];

  const settled = await Promise.allSettled(
    properties
      .filter((prop) => typeof prop.key === "string" && typeof prop.name === "string")
      .map(async (prop, idx): Promise<StayListing | null> => {
        const hotelKey = prop.key as string;
        const ratesUrl = `https://data.xotelo.com/api/rates?hotel_key=${encodeURIComponent(
          hotelKey,
        )}&chk_in=${encodeURIComponent(checkIn)}&chk_out=${encodeURIComponent(
          checkOut,
        )}&currency=USD&adults=${adults}`;
        const ratesJson = (await fetchJsonWithTimeout(ratesUrl)) as {
          result?: { rates?: Array<{ name?: string; code?: string; rate?: number }> };
        };
        const rawRates = Array.isArray(ratesJson?.result?.rates) ? ratesJson.result.rates : [];
        const validQuotes: OtaQuote[] = rawRates
          .filter(
            (r) =>
              typeof r.rate === "number" &&
              Number.isFinite(r.rate) &&
              r.rate > 0 &&
              typeof r.name === "string",
          )
          .map((r) => ({
            provider: (r.name as string).trim(),
            rateUsd: Math.round((r.rate as number) * 100) / 100,
          }))
          .sort((a, b) => a.rateUsd - b.rateUsd);

        if (validQuotes.length === 0) return null;

        const best = validQuotes[0];
        const highest = validQuotes[validQuotes.length - 1];
        const highestOtaRateUsd = Math.round(highest.rateUsd);
        const savingsUsd = Math.max(0, Math.round(highest.rateUsd - best.rateUsd));
        const savingsPercent =
          highest.rateUsd > best.rateUsd
            ? Math.round(((highest.rateUsd - best.rateUsd) / highest.rateUsd) * 100)
            : 0;

        const propType = prop.accommodation_type || "Hotel";
        const rating =
          typeof prop.review_summary?.rating === "number" ? prop.review_summary.rating : 0;
        const reviews =
          typeof prop.review_summary?.count === "number" ? prop.review_summary.count : 0;
        const amenities = [
          ...(Array.isArray(prop.merchandising_labels)
            ? prop.merchandising_labels.filter((m): m is string => typeof m === "string").slice(0, 4)
            : []),
          best.provider,
        ];

        const safeUrl =
          typeof prop.url === "string" && prop.url.startsWith("https://") ? prop.url : undefined;
        const safeImage =
          typeof prop.image === "string" && prop.image.startsWith("https://")
            ? prop.image
            : undefined;

        const rawLat = prop.geo?.latitude;
        const rawLng = prop.geo?.longitude;
        const hasValidGeo =
          typeof rawLat === "number" &&
          typeof rawLng === "number" &&
          Number.isFinite(rawLat) &&
          Number.isFinite(rawLng);
        const geo = hasValidGeo ? { lat: rawLat, lng: rawLng } : undefined;
        const distanceKm = hasValidGeo
          ? computeDistanceKm(rawLat, rawLng, hub.centerLat, hub.centerLng)
          : undefined;

        return {
          id: `xotelo-${hotelKey}`,
          hotelKey,
          kind: "stay",
          cityCode: hub.code,
          country: hub.country,
          city: hub.city,
          title: {
            en: prop.name as string,
            ar: prop.name as string,
            zh: prop.name as string,
            hi: prop.name as string,
          },
          propertyType: {
            en: propType,
            ar: propType,
            zh: propType,
            hi: propType,
          },
          rating,
          reviews,
          maxGuests: Math.max(2, adults),
          bedrooms: 1,
          pricePerNightUsd: Math.round(best.rateUsd),
          superhost: rating >= 4.5,
          instantBook: true,
          accentGradient: GRADIENTS[idx % GRADIENTS.length],
          amenities,
          imageUrl: safeImage,
          tripAdvisorUrl: safeUrl,
          bestOta: best.provider,
          otaQuotes: validQuotes.slice(0, 8),
          geo,
          distanceKm,
          highestOtaRateUsd,
          savingsUsd,
          savingsPercent,
        };
      }),
  );

  return settled
    .filter((r): r is PromiseFulfilledResult<StayListing | null> => r.status === "fulfilled")
    .map((r) => r.value)
    .filter((item): item is StayListing => item !== null)
    .sort((a, b) => a.pricePerNightUsd - b.pricePerNightUsd);
}

interface WhenToFlyOfferRaw {
  origin?: string;
  destination?: string;
  origin_airport?: string;
  destination_airport?: string;
  departure_date?: string;
  return_date?: string;
  duration_days?: number;
  price?: { amount?: number; currency?: string };
  airline?: string;
  airline_name?: string;
  transfers?: number;
  return_transfers?: number;
  cabin?: string;
  gate?: string;
  book_url?: string;
  outbound_departure_local?: string;
  outbound_arrival_local?: string;
  return_departure_local?: string;
  return_arrival_local?: string;
}

async function fetchAviasalesFlightsForRoute(
  origin: string,
  dest: string,
  checkIn: string,
  nights: number,
  adults: number,
  cabin: StayXCabin,
  oneWay: boolean,
): Promise<FlightListing[]> {
  if (origin === dest) return [];

  const earliest = checkIn;
  const latest = addDaysIso(new Date(`${checkIn}T00:00:00Z`), 21);
  const minDays = oneWay ? 1 : Math.max(1, nights - 1);
  const maxDays = oneWay ? 1 : Math.min(30, nights + 2);
  const gdsCabin = cabin === "business" || cabin === "first" ? "business" : "economy";

  const url = `https://whentofly.io/search?from=airport:${encodeURIComponent(
    origin,
  )}&to=airport:${encodeURIComponent(
    dest,
  )}&earliest=${encodeURIComponent(earliest)}&latest=${encodeURIComponent(
    latest,
  )}&min_days=${minDays}&max_days=${maxDays}&one_way=${String(
    oneWay,
  )}&cabin=${gdsCabin}&adults=${adults}&currency=USD&top_n=8&ch=alpha-travel`;

  const json = (await fetchJsonWithTimeout(url)) as {
    results?: WhenToFlyOfferRaw[];
  };
  const results = Array.isArray(json?.results) ? json.results : [];

  return results
    .filter((offer) => typeof offer.price?.amount === "number" && offer.price.amount > 0)
    .map((offer, idx): FlightListing => {
      const originCode = offer.origin_airport || offer.origin || origin;
      const destCode = offer.destination_airport || offer.destination || dest;
      const depDate = offer.departure_date || checkIn;
      const retDate = oneWay ? undefined : offer.return_date;
      const airlineCode = offer.airline || "AIR";
      const airlineName = offer.airline_name || airlineCode;
      const seller =
        typeof offer.gate === "string" && offer.gate.trim() ? offer.gate.trim() : "Aviasales GDS";
      const mappedCabin: StayXCabin =
        offer.cabin === "business"
          ? cabin === "first"
            ? "first"
            : "business"
          : cabin === "premium_economy"
            ? "premium_economy"
            : "economy";
      const fliLinkRes = fliGetBookingLinkMcp({
        origin: originCode,
        destination: destCode,
        departure_date: depDate,
        return_date: retDate ?? null,
        cabin_class: mappedCabin.toUpperCase(),
        passengers: adults,
        currency: "USD",
      });
      const fliFallbackUrl =
        typeof fliLinkRes.itinerary_booking_url === "string"
          ? sanitizeGoogleFlightsUrl(fliLinkRes.itinerary_booking_url)
          : undefined;
      const safeBookUrl =
        fliFallbackUrl ??
        (typeof offer.book_url === "string" && offer.book_url.startsWith("https://")
          ? offer.book_url
          : undefined);

      const returnDepartTime =
        !oneWay && offer.return_departure_local
          ? extractTimeHHMM(offer.return_departure_local)
          : undefined;
      const returnArriveTime =
        !oneWay && offer.return_arrival_local
          ? extractTimeHHMM(offer.return_arrival_local)
          : undefined;
      const returnDuration =
        !oneWay && offer.return_departure_local && offer.return_arrival_local
          ? computeFlightDuration(
              offer.return_departure_local,
              offer.return_arrival_local,
              undefined,
            )
          : undefined;
      const returnStops =
        !oneWay && typeof offer.return_transfers === "number" ? offer.return_transfers : undefined;

      return {
        id: `wtf-${originCode}-${destCode}-${airlineCode}-${depDate}-${idx}`,
        kind: "flight",
        originCode,
        originCity: getAirportLocalizedCity(originCode),
        destCode,
        destCity: getAirportLocalizedCity(destCode),
        airline: airlineName,
        airlineCode,
        flightNumber: `${airlineCode} · ${depDate}`,
        departTime: extractTimeHHMM(offer.outbound_departure_local),
        arriveTime: extractTimeHHMM(offer.outbound_arrival_local),
        departureDate: depDate,
        returnDate: retDate,
        returnDepartTime,
        returnArriveTime,
        returnDuration,
        returnStops,
        duration: computeFlightDuration(
          offer.outbound_departure_local,
          offer.outbound_arrival_local,
          offer.duration_days,
        ),
        stops: typeof offer.transfers === "number" ? offer.transfers : 0,
        cabin: mappedCabin,
        baggageKg: mappedCabin === "business" || mappedCabin === "first" ? 30 : 20,
        priceUsd: Math.round(offer.price?.amount as number),
        seller,
        liveProvider: "aviasales_gds",
        oneWay,
        bookUrl: safeBookUrl,
        badge: null,
        accentGradient: GRADIENTS[idx % GRADIENTS.length],
      };
    });
}

async function fetchFlightsForRoute(
  origin: string,
  dest: string,
  checkIn: string,
  checkOut: string,
  nights: number,
  adults: number,
  cabin: StayXCabin,
  oneWay: boolean,
  isMultiDestination: boolean,
): Promise<FlightListing[]> {
  if (origin === dest) return [];

  // 1. Primary: Live Google Flights via Moeabdelaziz007/fli engine
  if (isKnownIataAirport(origin) && isKnownIataAirport(dest)) {
    try {
      const fliListings = await searchGoogleFlightsForAlphaTravel({
        origin,
        destination: dest,
        departureDate: checkIn,
        returnDate: checkOut,
        adults,
        cabin,
        oneWay,
        topN: isMultiDestination ? 1 : 3,
        maxResults: 8,
      });
      if (fliListings.length > 0) {
        return fliListings;
      }
    } catch (err) {
      logger.warn("[ALPHA-TRAVEL-LIVE] Google Flights fli search failed, falling back to GDS", {
        origin,
        dest,
        error: err instanceof Error ? err.message : "unknown",
      });
    }
  }

  // 2. Resilient Fallback: Live Aviasales / WhenToFly GDS
  return fetchAviasalesFlightsForRoute(origin, dest, checkIn, nights, adults, cabin, oneWay);
}

function tagFlightBadges(flights: FlightListing[]): FlightListing[] {
  if (flights.length === 0) return flights;
  const tagged = flights.map((flight) => ({ ...flight, badge: null as FlightListing["badge"] }));
  tagged[0].badge = "cheapest";

  const bestDirectIdx = tagged.findIndex(
    (flight, idx) =>
      idx !== 0 &&
      flight.stops === 0 &&
      (!flight.returnStops || flight.returnStops === 0),
  );
  if (bestDirectIdx > 0) {
    tagged[bestDirectIdx].badge = "direct_best";
  }
  return tagged;
}

function buildLivePackages(
  stays: readonly StayListing[],
  flights: readonly FlightListing[],
  nights: number,
  adults: number,
): PackageListing[] {
  const packages: PackageListing[] = [];
  const usedCities = new Set<string>();

  for (const flight of flights) {
    if (usedCities.has(flight.destCode)) continue;
    const matchingStay = stays
      .filter((s) => s.cityCode === flight.destCode)
      .sort((a, b) => b.rating - a.rating || a.pricePerNightUsd - b.pricePerNightUsd)[0];

    if (!matchingStay) continue;
    usedCities.add(flight.destCode);

    const totalUsd = Math.round(flight.priceUsd * adults + matchingStay.pricePerNightUsd * nights);
    const hotelName = matchingStay.title.en;
    const airlineLabel = flight.airline;
    const liveSource = `${airlineLabel} (${flight.seller || "GDS"}) + ${matchingStay.bestOta || "Xotelo"}`;

    packages.push({
      id: `pkg-live-${flight.originCode}-${flight.destCode}-${nights}n`,
      kind: "package",
      cityCode: flight.destCode,
      destination: matchingStay.city,
      title: {
        en: `${nights}-Night ${matchingStay.city.en}: ${hotelName} + ${airlineLabel}`,
        ar: `${nights} ليالٍ ${matchingStay.city.ar}: ${hotelName} + ${airlineLabel}`,
        zh: `${nights}晚 ${matchingStay.city.zh}：${hotelName} + ${airlineLabel}`,
        hi: `${nights} रातें ${matchingStay.city.hi}: ${hotelName} + ${airlineLabel}`,
      },
      includes: {
        en: `${flight.originCode}⇄${flight.destCode} (${airlineLabel}) + ${nights}n ${hotelName} (${matchingStay.bestOta || "Live OTA"}) · ${adults} travelers`,
        ar: `رحلة ${flight.originCode}⇄${flight.destCode} (${airlineLabel}) + ${nights} ليالٍ ${hotelName} (${matchingStay.bestOta || "OTA مباشر"}) · ${adults} مسافر`,
        zh: `${flight.originCode}⇄${flight.destCode}（${airlineLabel}）+ ${nights}晚 ${hotelName}（${matchingStay.bestOta || "实时 OTA"}）· ${adults} 人`,
        hi: `${flight.originCode}⇄${flight.destCode} (${airlineLabel}) + ${nights} रात ${hotelName} (${matchingStay.bestOta || "लाइव OTA"}) · ${adults} यात्री`,
      },
      nights,
      rating: matchingStay.rating,
      priceUsd: totalUsd,
      hotelName,
      airline: airlineLabel,
      liveSource,
      accentGradient: GRADIENTS[packages.length % GRADIENTS.length],
    });
  }

  return packages;
}

export async function GET(request: NextRequest) {
  const rawParams = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = LiveQuerySchema.safeParse(rawParams);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid live travel search parameters",
      parsed.error.issues,
    );
  }

  const { origin, adults, cabin, oneWay, sort } = parsed.data;
  const rawCity = parsed.data.destination || parsed.data.city;
  const city =
    rawCity === "ALL" || CITY_HUB_BY_CODE[rawCity] || isKnownIataAirport(rawCity)
      ? rawCity
      : "DXB";
  const { checkIn, checkOut, nights } = clampDates(parsed.data.checkIn, parsed.data.checkOut);

  const cacheKey = `${origin}:${city}:${checkIn}:${checkOut}:${adults}:${cabin}:${String(oneWay)}:${sort}`;
  const now = Date.now();
  const cached = responseCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return NextResponse.json(cached.payload, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
        "X-Alpha-Travel-Cache": "HIT",
      },
    });
  }

  const targetCities =
    city === "ALL"
      ? ["DXB", "JED", "CAI", "IST"]
      : CITY_HUB_BY_CODE[city]
        ? [city]
        : [];
  const hotelLimitPerCity = city === "ALL" ? 3 : 9;
  const flightDestinations =
    city === "ALL"
      ? CITY_HUBS.filter((h) => h.code !== origin)
          .slice(0, 4)
          .map((h) => h.code)
      : [city];
  const isMultiDestination = flightDestinations.length > 1;

  const [rates, hotelResults, flightResults] = await Promise.all([
    fetchLiveRates(),
    Promise.allSettled(
      targetCities.map((c) => fetchHotelsForCity(c, checkIn, checkOut, adults, hotelLimitPerCity, sort)),
    ),
    Promise.allSettled(
      flightDestinations.map((dest) =>
        fetchFlightsForRoute(
          origin,
          dest,
          checkIn,
          checkOut,
          nights,
          adults,
          cabin,
          oneWay,
          isMultiDestination,
        ),
      ),
    ),
  ]);

  const stays = hotelResults
    .filter((r): r is PromiseFulfilledResult<StayListing[]> => r.status === "fulfilled")
    .flatMap((r) => r.value)
    .sort((a, b) => a.pricePerNightUsd - b.pricePerNightUsd);

  const rawFlights = flightResults
    .filter((r): r is PromiseFulfilledResult<FlightListing[]> => r.status === "fulfilled")
    .flatMap((r) => r.value)
    .sort((a, b) => a.priceUsd - b.priceUsd);

  const flights = tagFlightBadges(rawFlights);

  if (stays.length === 0 && flights.length === 0) {
    logger.warn("[ALPHA-TRAVEL-LIVE] Both upstream hotel and flight feeds returned empty", {
      origin,
      city,
      checkIn,
      checkOut,
    });
    return NextResponse.json(
      {
        error: "Live hotel and flight providers are temporarily unavailable. Please retry shortly.",
        code: "UPSTREAM_UNAVAILABLE",
      },
      { status: 503 },
    );
  }

  const hasGoogleFli = flights.some((f) => f.liveProvider === "google_flights_fli");
  const hasAviasales = flights.some((f) => f.liveProvider === "aviasales_gds");
  const flightsSourceLabel =
    hasGoogleFli && hasAviasales
      ? "Google Flights (fli MCP) + Aviasales Live GDS"
      : hasGoogleFli
        ? "Google Flights (fli MCP)"
        : "Aviasales / Travelpayouts Live GDS";

  const packages = buildLivePackages(stays, flights, nights, adults);

  const payload: LiveTravelPayload = {
    rates,
    stays,
    flights,
    packages,
    meta: {
      fetchedAt: new Date().toISOString(),
      checkIn,
      checkOut,
      nights,
      origin,
      city,
      adults,
      cabin,
      oneWay,
      sort,
      sources: {
        flights: flightsSourceLabel,
        hotels: "Xotelo / TripAdvisor Live OTA Rates",
        fx: "ExchangeRate-API + OKX Spot PI/USDT",
      },
    },
  };

  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(cacheKey, { expiresAt: now + CACHE_TTL_MS, payload });

  return NextResponse.json(payload, {
    status: 200,
    headers: {
      "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
      "X-Alpha-Travel-Cache": "MISS",
    },
  });
}
