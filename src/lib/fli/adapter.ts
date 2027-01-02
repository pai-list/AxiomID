/**
 * Server-only adapter bridging Moeabdelaziz007/fli (Google Flights engine & MCP spec)
 * into Alpha Travel, StayX, and PAI Universe MCP endpoints.
 */

import { logger } from "@/lib/logger";
import type { Language } from "@/app/context/language-context";
import {
  CITY_HUB_BY_CODE,
  type FlightLayoverSummary,
  type FlightListing,
  type StayXCabin,
} from "@/components/stayx/stayx-catalog";
import {
  AIRLINE_NAMES,
  AIRPORT_NAMES,
  airportDisplayName,
  buildDateSearchSegments,
  buildFlightSegments,
  buildTfsToken,
  buildTimeRestrictions,
  Client,
  DateSearchFilters,
  type DatePrice,
  type FlightLeg,
  type FlightResult,
  FlightSearchFilters,
  googleFlightsUrl,
  type Layover,
  ParseError,
  type PassengerInfo,
  parseAirlines,
  parseAlliances,
  parseCabinClass,
  parseCurrency,
  parseMaxStops,
  parseSortBy,
  resolveAirport,
  SearchClientError,
  SearchDates,
  SearchFlights,
  SearchParseError,
  SearchTimeoutError,
  SeatType,
  searchAirports,
  setSearchLogger,
  SortBy,
  SPARSE_PASSENGER_MIX_WARNING,
  TripType,
  withLocaleParams,
  type Airport,
  type LegSpec,
} from "./vendor";

// Route internal fli warnings/debug logs through AxiomID structured logger
setSearchLogger({
  warn: (message: string) => {
    logger.warn(`[FLI-GOOGLE-FLIGHTS] ${message}`);
  },
  debug: (_message: string) => {
    // No-op in production; warnings use logger.warn above
  },
});

const FLI_GRADIENTS = [
  "from-sky-500/30 via-cyan-500/20 to-amber-500/20",
  "from-emerald-500/30 via-teal-500/20 to-sky-500/20",
  "from-amber-500/30 via-orange-500/20 to-rose-500/20",
  "from-indigo-500/30 via-sky-500/20 to-emerald-500/20",
] as const;

const SERVERLESS_FLI_TIMEOUT_MS = 4_800;
const MAX_SERVERLESS_DATE_WINDOW_DAYS = 21;

export function createServerlessFliClient(timeoutMs = SERVERLESS_FLI_TIMEOUT_MS): Client {
  return new Client({
    timeoutMs,
    retries: 1,
    backoffMs: 250,
    callsPerSecond: 12,
  });
}

/**
 * Strictly validate a Google Flights URL via WHATWG URL parser (CodeQL-safe).
 */
export function sanitizeGoogleFlightsUrl(rawUrl: string | null | undefined): string | undefined {
  if (!rawUrl || typeof rawUrl !== "string") return undefined;
  try {
    const parsed = new URL(rawUrl);
    if (
      parsed.protocol === "https:" &&
      (parsed.hostname === "www.google.com" || parsed.hostname === "google.com") &&
      parsed.pathname.startsWith("/travel/flights")
    ) {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

/**
 * Optional remote `fli-mcp-http` federation when `FLI_MCP_URL` is configured.
 * Strictly validates URL scheme/host to prevent SSRF.
 */
function resolveRemoteFliMcpUrl(): string | null {
  const raw = process.env.FLI_MCP_URL?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    const isLocalDev =
      parsed.protocol === "http:" &&
      (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost");
    if (parsed.protocol === "https:" || isLocalDev) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

async function tryCallRemoteFliMcp(
  toolName: string,
  args: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<Record<string, unknown> | null> {
  const remoteUrl = resolveRemoteFliMcpUrl();
  if (!remoteUrl) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SERVERLESS_FLI_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort, { once: true });

  try {
    const res = await fetch(remoteUrl, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: `fli-${toolName}-${Date.now()}`,
        method: "tools/call",
        params: {
          name: toolName,
          arguments: args,
        },
      }),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      result?: { content?: Array<{ type?: string; text?: string }> };
    };
    const text = json?.result?.content?.find((c) => typeof c.text === "string")?.text;
    if (!text) return null;
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch (err) {
    logger.warn("[FLI-MCP-REMOTE] Remote FLI_MCP_URL call failed, falling back to local fli engine", {
      toolName,
      error: err instanceof Error ? err.message : "unknown",
    });
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

export function cleanIataCode(raw: unknown): string {
  return String(raw ?? "").replace(/^_/, "").toUpperCase();
}

export function isKnownIataAirport(code: string): boolean {
  const upper = code.trim().toUpperCase();
  return /^[A-Z]{3}$/.test(upper) && Object.hasOwn(AIRPORT_NAMES, upper);
}

export function getAirportLocalizedCity(code: string): Record<Language, string> {
  const upper = cleanIataCode(code);
  const hub = CITY_HUB_BY_CODE[upper];
  if (hub) return hub.city;

  const fullName = airportDisplayName(upper);
  const shortLabel =
    fullName
      .replace(/\s+(International|Regional|Municipal|Domestic|Metropolitan)\s+Airport$/i, "")
      .replace(/\s+Airport$/i, "")
      .trim() || upper;

  return {
    en: shortLabel,
    ar: shortLabel,
    zh: shortLabel,
    hi: shortLabel,
  };
}

export function formatDurationMinutes(minutes: number | null | undefined): string {
  if (typeof minutes !== "number" || !Number.isFinite(minutes) || minutes <= 0) {
    return "Live fare";
  }
  const rounded = Math.round(minutes);
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return `${h}h ${m.toString().padStart(2, "0")}m`;
}

function formatLocalTimeHHMM(date: Date | undefined): string {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "--:--";
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function formatLocalDateIso(date: Date | undefined, fallback?: string): string | undefined {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return fallback;
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function mapCabinToSeatType(cabin: StayXCabin): SeatType {
  switch (cabin) {
    case "premium_economy":
      return SeatType.PREMIUM_ECONOMY;
    case "business":
      return SeatType.BUSINESS;
    case "first":
      return SeatType.FIRST;
    default:
      return SeatType.ECONOMY;
  }
}

function mapSeatTypeName(seat: SeatType | null | undefined, fallback: StayXCabin): StayXCabin {
  if (seat === SeatType.FIRST) return "first";
  if (seat === SeatType.BUSINESS) return "business";
  if (seat === SeatType.PREMIUM_ECONOMY) return "premium_economy";
  if (seat === SeatType.ECONOMY) return "economy";
  return fallback;
}

function defaultBaggageKgForCabin(cabin: StayXCabin): number {
  switch (cabin) {
    case "first":
      return 40;
    case "business":
      return 32;
    case "premium_economy":
      return 25;
    default:
      return 23;
  }
}

function resolveMultiAirports(spec: string): Airport[] {
  const parts = spec
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) {
    throw new ParseError("At least one airport IATA code is required");
  }
  return parts.map((code) => resolveAirport(code));
}

function summarizeSegmentFlightNumbers(legs: readonly FlightLeg[]): string {
  return legs
    .map((leg) => {
      const code = cleanIataCode(leg.airline);
      const num = String(leg.flight_number || "").trim();
      return num ? `${code} ${num}` : code;
    })
    .join(" · ");
}

function summarizeLayovers(layovers: readonly Layover[] | null | undefined): FlightLayoverSummary[] {
  if (!layovers || layovers.length === 0) return [];
  return layovers.map((lo) => ({
    airport: cleanIataCode(lo.airport),
    duration: formatDurationMinutes(lo.duration),
    ...(lo.overnight ? { overnight: true } : {}),
  }));
}

export interface AlphaTravelFliSearchOptions {
  origin: string;
  destination: string;
  departureDate: string;
  returnDate?: string;
  adults: number;
  cabin: StayXCabin;
  oneWay: boolean;
  topN?: number;
  maxResults?: number;
  signal?: AbortSignal;
}

/**
 * Query live Google Flights via `fli` and map itineraries directly into Alpha Travel / StayX `FlightListing[]`.
 */
export async function searchGoogleFlightsForAlphaTravel(
  opts: AlphaTravelFliSearchOptions,
): Promise<FlightListing[]> {
  const originCode = opts.origin.trim().toUpperCase();
  const destCode = opts.destination.trim().toUpperCase();
  if (originCode === destCode) return [];

  const originAirport = resolveAirport(originCode);
  const destAirport = resolveAirport(destCode);
  const effectiveReturnDate = opts.oneWay ? undefined : opts.returnDate;
  const seatType = mapCabinToSeatType(opts.cabin);
  const adults = Math.max(1, Math.min(9, opts.adults));

  const { segments, tripType } = buildFlightSegments(
    [originAirport],
    [destAirport],
    opts.departureDate,
    effectiveReturnDate ?? null,
  );

  const passengerInfo: PassengerInfo = {
    adults,
    children: 0,
    infants_in_seat: 0,
    infants_on_lap: 0,
  };

  const filters = new FlightSearchFilters({
    trip_type: tripType,
    passenger_info: passengerInfo,
    flight_segments: segments,
    seat_type: seatType,
    sort_by: SortBy.CHEAPEST,
    show_all_results: false,
  });

  const client = createServerlessFliClient();
  const search = new SearchFlights(client);
  const rawResults = await search.search(filters, {
    topN: opts.topN ?? (opts.oneWay ? 1 : 3),
    currency: "USD",
    language: "en",
    signal: opts.signal,
  });

  if (!rawResults || rawResults.length === 0) {
    return [];
  }

  const maxResults = opts.maxResults ?? 10;
  const listings: FlightListing[] = [];

  for (let idx = 0; idx < rawResults.length && listings.length < maxResults; idx++) {
    const entry = rawResults[idx];
    if (!entry) continue;

    const isPair = Array.isArray(entry);
    const outbound: FlightResult | undefined = isPair ? entry[0] : entry;
    const inbound: FlightResult | undefined = isPair && entry.length > 1 ? entry[1] : undefined;

    if (!outbound || outbound.legs.length === 0) continue;
    const rawPartyPrice = outbound.price ?? inbound?.price ?? null;
    if (typeof rawPartyPrice !== "number" || !Number.isFinite(rawPartyPrice) || rawPartyPrice <= 0) {
      continue;
    }

    const firstOutLeg = outbound.legs[0]!;
    const lastOutLeg = outbound.legs[outbound.legs.length - 1]!;
    const outOrigin = cleanIataCode(firstOutLeg.departure_airport) || originCode;
    const outDest = cleanIataCode(lastOutLeg.arrival_airport) || destCode;
    const airlineCode = cleanIataCode(outbound.primary_airline ?? firstOutLeg.airline);
    const airlineName =
      outbound.primary_airline_name ||
      AIRLINE_NAMES[airlineCode] ||
      AIRLINE_NAMES[cleanIataCode(firstOutLeg.airline)] ||
      airlineCode;

    const perPassengerUsd = Math.max(1, Math.round(rawPartyPrice / adults));
    const resolvedCabin = mapSeatTypeName(firstOutLeg.cabin, opts.cabin);
    const layovers = summarizeLayovers(outbound.layovers);

    const firstRetLeg = inbound?.legs[0];
    const lastRetLeg = inbound && inbound.legs.length > 0 ? inbound.legs[inbound.legs.length - 1] : undefined;
    const returnLayovers = inbound ? summarizeLayovers(inbound.layovers) : [];

    const rawBookingUrl = search.buildFlightBookingUrl(entry, {
      currency: "USD",
      language: "en",
      seatType,
      passengerInfo,
    });
    const bookUrl = sanitizeGoogleFlightsUrl(rawBookingUrl);

    const emissionsTag =
      outbound.emissions_tag === "lower" ||
      outbound.emissions_tag === "typical" ||
      outbound.emissions_tag === "higher"
        ? outbound.emissions_tag
        : undefined;

    const flightNumber = summarizeSegmentFlightNumbers(outbound.legs);
    const returnFlightNumber =
      inbound && inbound.legs.length > 0 ? summarizeSegmentFlightNumbers(inbound.legs) : undefined;

    listings.push({
      id: `gflights-${outOrigin}-${outDest}-${airlineCode}-${firstOutLeg.flight_number || idx}-${opts.departureDate}-${idx}`,
      kind: "flight",
      originCode: outOrigin,
      originCity: getAirportLocalizedCity(outOrigin),
      destCode: outDest,
      destCity: getAirportLocalizedCity(outDest),
      airline: airlineName,
      airlineCode,
      flightNumber,
      ...(returnFlightNumber ? { returnFlightNumber } : {}),
      departTime: formatLocalTimeHHMM(firstOutLeg.departure_datetime),
      arriveTime: formatLocalTimeHHMM(lastOutLeg.arrival_datetime),
      departureDate: formatLocalDateIso(firstOutLeg.departure_datetime, opts.departureDate),
      returnDate: opts.oneWay
        ? undefined
        : formatLocalDateIso(firstRetLeg?.departure_datetime, effectiveReturnDate),
      returnDepartTime: firstRetLeg ? formatLocalTimeHHMM(firstRetLeg.departure_datetime) : undefined,
      returnArriveTime: lastRetLeg ? formatLocalTimeHHMM(lastRetLeg.arrival_datetime) : undefined,
      returnDuration: inbound ? formatDurationMinutes(inbound.duration) : undefined,
      returnStops: inbound ? inbound.stops : undefined,
      duration: formatDurationMinutes(outbound.duration),
      stops: outbound.stops,
      cabin: resolvedCabin,
      baggageKg: defaultBaggageKgForCabin(resolvedCabin),
      priceUsd: perPassengerUsd,
      seller: "Google Flights (fli MCP)",
      liveProvider: "google_flights_fli",
      ...(firstOutLeg.aircraft ? { aircraft: firstOutLeg.aircraft } : {}),
      ...(firstRetLeg?.aircraft ? { returnAircraft: firstRetLeg.aircraft } : {}),
      ...(firstOutLeg.legroom ? { legroom: firstOutLeg.legroom } : {}),
      ...(layovers.length > 0 ? { layovers } : {}),
      ...(returnLayovers.length > 0 ? { returnLayovers } : {}),
      ...(emissionsTag ? { emissionsTag } : {}),
      ...(typeof outbound.co2_emissions_delta_pct === "number"
        ? { emissionsDeltaPct: outbound.co2_emissions_delta_pct }
        : {}),
      oneWay: opts.oneWay,
      ...(bookUrl ? { bookUrl } : {}),
      badge: null,
      accentGradient: FLI_GRADIENTS[idx % FLI_GRADIENTS.length]!,
    });
  }

  return listings.sort((a, b) => a.priceUsd - b.priceUsd);
}

// ============================================================================
// Official `fli` MCP Tool Implementations (1:1 with fli/mcp/server.py)
// ============================================================================

export interface FliAirportRecord {
  code: string;
  name: string;
  city: Record<Language, string>;
  match_type: string;
}

export function fliFindAirports(
  query: string,
  limit = 10,
): {
  success: boolean;
  query: string;
  count: number;
  airports: FliAirportRecord[];
  error?: string;
  error_type?: string;
  retryable?: boolean;
} {
  try {
    const clampedLimit = Math.max(1, Math.min(50, limit));
    const trimmed = query.trim();
    if (!trimmed) {
      const defaults: FliAirportRecord[] = Object.values(CITY_HUB_BY_CODE).map((hub) => ({
        code: hub.code,
        name: airportDisplayName(hub.code),
        city: hub.city,
        match_type: "hub",
      }));
      return {
        success: true,
        query: "",
        count: defaults.length,
        airports: defaults.slice(0, clampedLimit),
      };
    }

    const matches = searchAirports(trimmed, clampedLimit);
    const airports: FliAirportRecord[] = matches.map((m) => {
      const code = cleanIataCode(m.code);
      return {
        code,
        name: airportDisplayName(code),
        city: getAirportLocalizedCity(code),
        match_type: m.match_type,
      };
    });

    return {
      success: true,
      query: trimmed,
      count: airports.length,
      airports,
    };
  } catch (err) {
    return {
      success: false,
      query,
      count: 0,
      airports: [],
      error: err instanceof Error ? err.message : "Airport search failed",
      error_type: "unexpected_error",
      retryable: false,
    };
  }
}

function classifyFliError(err: unknown): { error_type: string; retryable: boolean; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  if (err instanceof ParseError) {
    return { error_type: "validation_error", retryable: false, message: rawMessage };
  }
  if (err instanceof SearchTimeoutError) {
    return { error_type: "timeout", retryable: true, message: rawMessage };
  }
  if (err instanceof SearchParseError) {
    return {
      error_type: "parse_error",
      retryable: true,
      message: `${rawMessage} (Transient Google Flights page variant or regional consent interstitial — check FLI_SOCS_COOKIE if in EU/EEA.)`,
    };
  }
  if (err instanceof SearchClientError) {
    return { error_type: "network_error", retryable: true, message: rawMessage };
  }
  return { error_type: "unexpected_error", retryable: false, message: rawMessage };
}

function serializeMcpLeg(leg: FlightLeg): Record<string, unknown> {
  const depCode = cleanIataCode(leg.departure_airport);
  const arrCode = cleanIataCode(leg.arrival_airport);
  const airlineCode = cleanIataCode(leg.airline);
  const out: Record<string, unknown> = {
    departure_airport: depCode,
    departure_airport_name: leg.departure_airport_name || airportDisplayName(depCode),
    arrival_airport: arrCode,
    arrival_airport_name: leg.arrival_airport_name || airportDisplayName(arrCode),
    departure_time: leg.departure_datetime.toISOString(),
    arrival_time: leg.arrival_datetime.toISOString(),
    duration_minutes: leg.duration,
    airline: AIRLINE_NAMES[airlineCode] ?? airlineCode,
    airline_code: airlineCode,
    flight_number: leg.flight_number,
  };
  if (leg.operating_airline) out.operating_airline = cleanIataCode(leg.operating_airline);
  if (leg.aircraft) out.aircraft = leg.aircraft;
  if (leg.legroom) out.legroom = leg.legroom;
  if (leg.overnight) out.overnight = true;
  if (leg.amenities) out.amenities = leg.amenities;
  return out;
}

function serializeMcpFlightResult(
  item: FlightResult | FlightResult[],
  defaultCurrency: string,
  bookingUrl?: string,
): Record<string, unknown> {
  const segments = Array.isArray(item) ? item : [item];
  const primary = segments[0]!;
  const legs = segments.flatMap((seg) => seg.legs.map(serializeMcpLeg));
  const layovers = segments.flatMap((seg) =>
    (seg.layovers ?? []).map((lo) => ({
      airport: cleanIataCode(lo.airport),
      duration_minutes: lo.duration,
      ...(lo.overnight ? { overnight: true } : {}),
      ...(lo.change_of_airport ? { change_of_airport: true } : {}),
    })),
  );

  const out: Record<string, unknown> = {
    price: primary.price,
    currency: primary.currency || defaultCurrency,
    duration_minutes: segments.reduce((acc, s) => acc + (s.duration || 0), 0),
    stops: primary.stops,
    legs,
  };
  if (primary.primary_airline) out.primary_airline = cleanIataCode(primary.primary_airline);
  if (primary.primary_airline_name) out.primary_airline_name = primary.primary_airline_name;
  if (layovers.length > 0) out.layovers = layovers;
  if (primary.emissions_tag) out.emissions_tag = primary.emissions_tag;
  if (typeof primary.co2_emissions_delta_pct === "number") {
    out.co2_emissions_delta_pct = primary.co2_emissions_delta_pct;
  }
  if (bookingUrl) out.booking_url = bookingUrl;
  return out;
}

export interface FliMcpSearchFlightsInput {
  origin: string;
  destination: string;
  departure_date: string;
  return_date?: string | null;
  cabin_class?: string;
  max_stops?: string;
  sort_by?: string;
  passengers?: number;
  children?: number;
  infants_in_seat?: number;
  infants_on_lap?: number;
  airlines?: string[] | null;
  exclude_airlines?: string[] | null;
  alliance?: string[] | null;
  exclude_alliance?: string[] | null;
  departure_window?: string | null;
  currency?: string | null;
  language?: string | null;
  country?: string | null;
  top_n?: number;
  max_results?: number;
  allow_gds_fallback?: boolean;
  signal?: AbortSignal;
}

interface GdsFallbackOfferRaw {
  origin_airport?: string;
  destination_airport?: string;
  departure_date?: string;
  return_date?: string;
  price?: { amount?: number; currency?: string };
  airline?: string;
  airline_name?: string;
  transfers?: number;
  return_transfers?: number;
  outbound_departure_local?: string;
  outbound_arrival_local?: string;
  return_departure_local?: string;
  return_arrival_local?: string;
}

async function fetchGdsFallbackForMcpFlights(
  input: FliMcpSearchFlightsInput,
  routeUrl?: string,
): Promise<Record<string, unknown> | null> {
  const origin = input.origin.split(",")[0]?.trim().toUpperCase() ?? "";
  const destination = input.destination.split(",")[0]?.trim().toUpperCase() ?? "";
  if (!/^[A-Z]{3}$/.test(origin) || !/^[A-Z]{3}$/.test(destination) || origin === destination) {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4_200);
  try {
    const oneWay = !input.return_date;
    const depMs = Date.parse(`${input.departure_date}T00:00:00Z`);
    const retMs = input.return_date ? Date.parse(`${input.return_date}T00:00:00Z`) : NaN;
    const tripDays =
      !oneWay && !Number.isNaN(depMs) && !Number.isNaN(retMs) && retMs > depMs
        ? Math.max(1, Math.min(30, Math.round((retMs - depMs) / 86_400_000)))
        : 3;
    const latestIso = !Number.isNaN(depMs)
      ? new Date(depMs + (oneWay ? 18 : Math.max(21, tripDays + 18)) * 86_400_000)
          .toISOString()
          .slice(0, 10)
      : input.departure_date;
    const cabinUpper = (input.cabin_class ?? "ECONOMY").toUpperCase();
    const gdsCabin = cabinUpper === "BUSINESS" || cabinUpper === "FIRST" ? "business" : "economy";
    const adults = Math.max(1, Math.min(9, input.passengers ?? 1));
    const minDays = oneWay ? 1 : Math.max(1, tripDays - 1);
    const maxDays = oneWay ? 1 : Math.min(30, tripDays + 3);

    const url = `https://whentofly.io/search?from=airport:${encodeURIComponent(
      origin,
    )}&to=airport:${encodeURIComponent(destination)}&earliest=${encodeURIComponent(
      input.departure_date,
    )}&latest=${encodeURIComponent(latestIso)}&min_days=${minDays}&max_days=${maxDays}&one_way=${String(
      oneWay,
    )}&cabin=${gdsCabin}&adults=${adults}&currency=USD&top_n=${Math.min(
      20,
      input.max_results ?? 10,
    )}&ch=alpha-travel-mcp`;

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "AxiomID-AlphaTravel/1.0 (+https://axiomid.app/alpha-travel)",
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { results?: GdsFallbackOfferRaw[] };
    const offers = Array.isArray(json.results) ? json.results : [];
    const valid = offers.filter(
      (o) => typeof o.price?.amount === "number" && Number.isFinite(o.price.amount) && o.price.amount > 0,
    );
    if (valid.length === 0) return null;

    const flights = valid.map((o) => {
      const depCode = o.origin_airport || origin;
      const arrCode = o.destination_airport || destination;
      const depDate = o.departure_date || input.departure_date;
      const retDate = oneWay ? null : o.return_date ?? input.return_date ?? null;
      const airlineCode = (o.airline || "AIR").toUpperCase();
      const airlineName = o.airline_name || AIRLINE_NAMES[airlineCode] || airlineCode;
      const bookingUrl = sanitizeGoogleFlightsUrl(
        googleFlightsUrl(depCode, arrCode, depDate, retDate, {
          currency: input.currency ?? "USD",
          language: input.language ?? "en",
          country: input.country ?? null,
        }),
      );

      return {
        price: Math.round((o.price?.amount ?? 0) * adults),
        per_passenger_price: Math.round(o.price?.amount ?? 0),
        currency: "USD",
        stops: typeof o.transfers === "number" ? o.transfers : 0,
        primary_airline: airlineCode,
        primary_airline_name: airlineName,
        legs: [
          {
            departure_airport: depCode,
            departure_airport_name: airportDisplayName(depCode),
            arrival_airport: arrCode,
            arrival_airport_name: airportDisplayName(arrCode),
            departure_time: o.outbound_departure_local || `${depDate}T00:00:00Z`,
            arrival_time: o.outbound_arrival_local || `${depDate}T00:00:00Z`,
            airline: airlineName,
            airline_code: airlineCode,
            flight_number: `${airlineCode} (${depDate})`,
          },
        ],
        ...(bookingUrl ? { booking_url: bookingUrl } : {}),
      };
    });

    return {
      success: true,
      source: "aviasales_gds_with_fli_links",
      note: "Google Flights omitted SSR rows on cloud datacenter IP; served live GDS fares with fli Google Flights deep links.",
      flights,
      count: flights.length,
      trip_type: oneWay ? "ONE_WAY" : "ROUND_TRIP",
      ...(routeUrl ? { booking_url: routeUrl } : {}),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fliSearchFlightsMcp(
  input: FliMcpSearchFlightsInput,
): Promise<Record<string, unknown>> {
  const remoteResult = await tryCallRemoteFliMcp("search_flights", { ...input, signal: undefined }, input.signal);
  if (remoteResult) {
    return { ...remoteResult, transport: "remote_fli_mcp_http" };
  }

  try {
    const origins = resolveMultiAirports(input.origin);
    const destinations = resolveMultiAirports(input.destination);
    const cabinClass = parseCabinClass(input.cabin_class ?? "ECONOMY");
    const maxStops = parseMaxStops(input.max_stops ?? "ANY");
    const sortBy = parseSortBy(input.sort_by ?? "CHEAPEST");
    const airlines = parseAirlines(input.airlines);
    const airlinesExclude = parseAirlines(input.exclude_airlines);
    const alliances = parseAlliances(input.alliance);
    const alliancesExclude = parseAlliances(input.exclude_alliance);
    const currency = parseCurrency(input.currency ?? "USD") ?? "USD";
    const timeRestrictions = input.departure_window
      ? buildTimeRestrictions(input.departure_window)
      : null;

    const { segments, tripType } = buildFlightSegments(
      origins,
      destinations,
      input.departure_date,
      input.return_date ?? null,
      timeRestrictions,
    );

    const passengerInfo: PassengerInfo = {
      adults: Math.max(1, Math.min(9, input.passengers ?? 1)),
      children: Math.max(0, input.children ?? 0),
      infants_in_seat: Math.max(0, input.infants_in_seat ?? 0),
      infants_on_lap: Math.max(0, input.infants_on_lap ?? 0),
    };

    const filters = new FlightSearchFilters({
      trip_type: tripType,
      passenger_info: passengerInfo,
      flight_segments: segments,
      stops: maxStops,
      seat_type: cabinClass,
      airlines,
      airlines_exclude: airlinesExclude,
      alliances,
      alliances_exclude: alliancesExclude,
      sort_by: sortBy,
      show_all_results: true,
    });

    const routeUrl = sanitizeGoogleFlightsUrl(
      googleFlightsUrl(
        cleanIataCode(origins[0]),
        cleanIataCode(destinations[0]),
        input.departure_date,
        input.return_date ?? null,
        {
          currency,
          language: input.language ?? null,
          country: input.country ?? null,
        },
      ),
    );

    const client = createServerlessFliClient();
    const search = new SearchFlights(client);
    const rawFlights = await search.search(filters, {
      topN: Math.max(1, Math.min(8, input.top_n ?? 4)),
      currency,
      language: input.language ?? null,
      country: input.country ?? null,
      signal: input.signal,
    });

    const tripTypeName = tripType === TripType.ROUND_TRIP ? "ROUND_TRIP" : "ONE_WAY";

    if (!rawFlights || rawFlights.length === 0) {
      return {
        success: true,
        source: "google_flights_fli",
        flights: [],
        count: 0,
        trip_type: tripTypeName,
        ...(routeUrl ? { booking_url: routeUrl } : {}),
        ...(search.sparsePassengerMix ? { note: SPARSE_PASSENGER_MIX_WARNING } : {}),
      };
    }

    const cap = Math.max(1, Math.min(40, input.max_results ?? 15));
    const serialized = rawFlights.slice(0, cap).map((f) => {
      const deepLink = sanitizeGoogleFlightsUrl(
        search.buildFlightBookingUrl(f, {
          currency,
          language: input.language ?? null,
          country: input.country ?? null,
          seatType: cabinClass,
          passengerInfo,
        }),
      );
      return serializeMcpFlightResult(f, currency, deepLink);
    });

    return {
      success: true,
      source: "google_flights_fli",
      flights: serialized,
      count: serialized.length,
      trip_type: tripTypeName,
      ...(routeUrl ? { booking_url: routeUrl } : {}),
    };
  } catch (err) {
    const classified = classifyFliError(err);
    if (input.allow_gds_fallback && classified.retryable) {
      const fallbackRouteUrl = sanitizeGoogleFlightsUrl(
        googleFlightsUrl(
          input.origin.split(",")[0]?.trim().toUpperCase() || "KWI",
          input.destination.split(",")[0]?.trim().toUpperCase() || "DXB",
          input.departure_date,
          input.return_date ?? null,
          { currency: input.currency ?? "USD" },
        ),
      );
      const gdsResult = await fetchGdsFallbackForMcpFlights(input, fallbackRouteUrl);
      if (gdsResult) return gdsResult;
    }
    return {
      success: false,
      error: classified.message,
      error_type: classified.error_type,
      retryable: classified.retryable,
      flights: [],
    };
  }
}

export interface FliDateTierEntry {
  date: string;
  return_date: string | null;
  price: number;
  per_passenger_price: number;
  currency: string;
  tier: "cheap" | "average" | "high";
  booking_url?: string;
}

export interface FliMcpSearchDatesInput {
  origin: string;
  destination: string;
  start_date: string;
  end_date: string;
  trip_duration?: number;
  is_round_trip?: boolean;
  cabin_class?: string;
  max_stops?: string;
  passengers?: number;
  airlines?: string[] | null;
  departure_window?: string | null;
  sort_by_price?: boolean;
  currency?: string | null;
  language?: string | null;
  country?: string | null;
  allow_gds_fallback?: boolean;
  signal?: AbortSignal;
}

function clampEndDateSpan(startIso: string, endIso: string, maxDays = MAX_SERVERLESS_DATE_WINDOW_DAYS): string {
  const startMs = Date.parse(`${startIso}T00:00:00Z`);
  const endMs = Date.parse(`${endIso}T00:00:00Z`);
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return endIso;
  const maxEndMs = startMs + (maxDays - 1) * 86_400_000;
  if (endMs <= maxEndMs) return endIso;
  return new Date(maxEndMs).toISOString().slice(0, 10);
}

function formatUtcIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function assignPriceTiers(
  entries: ReadonlyArray<{
    date: string;
    return_date: string | null;
    price: number;
    per_passenger_price: number;
    currency: string;
    booking_url?: string;
  }>,
): FliDateTierEntry[] {
  if (entries.length === 0) return [];
  const prices = entries.map((e) => e.per_passenger_price).sort((a, b) => a - b);
  const minP = prices[0]!;
  const maxP = prices[prices.length - 1]!;
  const span = maxP - minP;

  const cheapCutoff = span <= 4 ? minP : minP + span * 0.33;
  const highCutoff = span <= 4 ? maxP + 1 : minP + span * 0.72;

  return entries.map((item) => {
    const tier: "cheap" | "average" | "high" =
      item.per_passenger_price <= cheapCutoff
        ? "cheap"
        : item.per_passenger_price >= highCutoff
          ? "high"
          : "average";
    return { ...item, tier };
  });
}

async function tryBuildGdsFallbackDates(input: FliMcpSearchDatesInput): Promise<{
  success: true;
  source: string;
  dates: FliDateTierEntry[];
  count: number;
  cheapest_date: string | null;
  cheapest_price: number | null;
  trip_type: string;
  date_range: string;
  duration: number | null;
} | null> {
  const tripDur = Math.max(1, Math.min(30, input.trip_duration ?? 3));
  const startMs = Date.parse(`${input.start_date}T00:00:00Z`);
  const syntheticReturn =
    input.is_round_trip && !Number.isNaN(startMs)
      ? new Date(startMs + tripDur * 86_400_000).toISOString().slice(0, 10)
      : null;

  const gdsFlights = await fetchGdsFallbackForMcpFlights({
    origin: input.origin,
    destination: input.destination,
    departure_date: input.start_date,
    return_date: syntheticReturn,
    cabin_class: input.cabin_class,
    passengers: input.passengers,
    currency: input.currency,
    max_results: 20,
  });

  const fallbackList = Array.isArray(gdsFlights?.flights)
    ? (gdsFlights.flights as Array<{
        per_passenger_price?: number;
        price?: number;
        booking_url?: string;
        legs?: Array<{ departure_time?: string }>;
      }>)
    : [];
  if (fallbackList.length === 0) return null;

  const byDate = new Map<string, { perPax: number; total: number; url?: string }>();
  for (const item of fallbackList) {
    const iso = String(item.legs?.[0]?.departure_time ?? "").slice(0, 10);
    const perPax = item.per_passenger_price ?? item.price ?? 0;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || perPax <= 0) continue;
    const prev = byDate.get(iso);
    if (!prev || perPax < prev.perPax) {
      byDate.set(iso, { perPax, total: item.price ?? perPax, url: item.booking_url });
    }
  }

  const tiered = assignPriceTiers(
    [...byDate.entries()].map(([date, v]) => ({
      date,
      return_date: null,
      price: v.total,
      per_passenger_price: v.perPax,
      currency: "USD",
      ...(v.url ? { booking_url: v.url } : {}),
    })),
  );
  if (tiered.length === 0) return null;

  if (input.sort_by_price) {
    tiered.sort((a, b) => a.per_passenger_price - b.per_passenger_price);
  } else {
    tiered.sort((a, b) => a.date.localeCompare(b.date));
  }

  const cheapest = [...tiered].sort((a, b) => a.per_passenger_price - b.per_passenger_price)[0];
  return {
    success: true,
    source: "aviasales_gds_with_fli_links",
    dates: tiered,
    count: tiered.length,
    cheapest_date: cheapest?.date ?? null,
    cheapest_price: cheapest?.per_passenger_price ?? null,
    trip_type: input.is_round_trip ? "ROUND_TRIP" : "ONE_WAY",
    date_range: `${input.start_date} to ${input.end_date}`,
    duration: input.is_round_trip ? tripDur : null,
  };
}

export async function fliSearchDatesMcp(
  input: FliMcpSearchDatesInput,
): Promise<{
  success: boolean;
  source?: string;
  dates: FliDateTierEntry[];
  count: number;
  cheapest_date?: string | null;
  cheapest_price?: number | null;
  trip_type?: string;
  date_range?: string;
  duration?: number | null;
  error?: string;
  error_type?: string;
  retryable?: boolean;
}> {
  try {
    const origins = resolveMultiAirports(input.origin);
    const destinations = resolveMultiAirports(input.destination);
    const cabinClass = parseCabinClass(input.cabin_class ?? "ECONOMY");
    const maxStops = parseMaxStops(input.max_stops ?? "ANY");
    const airlines = parseAirlines(input.airlines);
    const currency = parseCurrency(input.currency ?? "USD") ?? "USD";
    const isRoundTrip = Boolean(input.is_round_trip);
    const tripDuration = Math.max(1, Math.min(30, input.trip_duration ?? 3));
    const adults = Math.max(1, Math.min(9, input.passengers ?? 1));
    const timeRestrictions = input.departure_window
      ? buildTimeRestrictions(input.departure_window)
      : null;

    const clampedEndDate = clampEndDateSpan(input.start_date, input.end_date);

    const { segments, tripType } = buildDateSearchSegments(origins, destinations, input.start_date, {
      tripDuration,
      isRoundTrip,
      timeRestrictions,
    });

    const filters = new DateSearchFilters({
      trip_type: tripType,
      passenger_info: {
        adults,
        children: 0,
        infants_in_seat: 0,
        infants_on_lap: 0,
      },
      flight_segments: segments,
      stops: maxStops,
      seat_type: cabinClass,
      airlines,
      from_date: input.start_date,
      to_date: clampedEndDate,
      duration: isRoundTrip ? tripDuration : null,
    });

    const client = createServerlessFliClient(5_200);
    const search = new SearchDates(client);
    const rawDates: DatePrice[] | null = await search.search(filters, {
      currency,
      language: input.language ?? null,
      country: input.country ?? null,
      signal: input.signal,
    });

    const tripTypeName = tripType === TripType.ROUND_TRIP ? "ROUND_TRIP" : "ONE_WAY";

    if (!rawDates || rawDates.length === 0) {
      if (input.allow_gds_fallback) {
        const gdsDates = await tryBuildGdsFallbackDates(input);
        if (gdsDates) return gdsDates;
      }
      return {
        success: true,
        source: "google_flights_fli",
        dates: [],
        count: 0,
        cheapest_date: null,
        cheapest_price: null,
        trip_type: tripTypeName,
        date_range: `${filters.from_date} to ${filters.to_date}`,
        duration: isRoundTrip ? tripDuration : null,
      };
    }

    const originIata = cleanIataCode(origins[0]);
    const destIata = cleanIataCode(destinations[0]);

    const baseEntries = rawDates
      .filter((d) => typeof d.price === "number" && Number.isFinite(d.price) && d.price > 0)
      .map((d) => {
        const depIso = formatUtcIsoDate(d.date[0]);
        const retIso = d.date.length > 1 && d.date[1] ? formatUtcIsoDate(d.date[1]) : null;
        const deepLink = sanitizeGoogleFlightsUrl(
          googleFlightsUrl(originIata, destIata, depIso, retIso, {
            currency,
            language: input.language ?? null,
            country: input.country ?? null,
          }),
        );
        const totalPrice = Math.round(d.price);
        const perPassengerPrice = Math.max(1, Math.round(totalPrice / adults));
        return {
          date: depIso,
          return_date: retIso,
          price: totalPrice,
          per_passenger_price: perPassengerPrice,
          currency: d.currency || currency,
          ...(deepLink ? { booking_url: deepLink } : {}),
        };
      });

    const tiered = assignPriceTiers(baseEntries);
    if (input.sort_by_price) {
      tiered.sort((a, b) => a.per_passenger_price - b.per_passenger_price);
    } else {
      tiered.sort((a, b) => a.date.localeCompare(b.date));
    }

    const cheapest = [...tiered].sort((a, b) => a.per_passenger_price - b.per_passenger_price)[0];

    return {
      success: true,
      source: "google_flights_fli",
      dates: tiered,
      count: tiered.length,
      cheapest_date: cheapest?.date ?? null,
      cheapest_price: cheapest?.per_passenger_price ?? null,
      trip_type: tripTypeName,
      date_range: `${filters.from_date} to ${filters.to_date}`,
      duration: isRoundTrip ? tripDuration : null,
    };
  } catch (err) {
    const classified = classifyFliError(err);
    if (input.allow_gds_fallback && classified.retryable) {
      const gdsDates = await tryBuildGdsFallbackDates(input);
      if (gdsDates) return gdsDates;
    }
    return {
      success: false,
      dates: [],
      count: 0,
      error: classified.message,
      error_type: classified.error_type,
      retryable: classified.retryable,
    };
  }
}

export interface FliMcpBookingLinkInput {
  origin: string;
  destination: string;
  departure_date: string;
  return_date?: string | null;
  airline?: string | null;
  flight_number?: string | null;
  return_airline?: string | null;
  return_flight_number?: string | null;
  cabin_class?: string;
  passengers?: number;
  currency?: string | null;
  language?: string | null;
  country?: string | null;
}

/**
 * Deterministic `tfs` Google Flights booking link generator (requires zero gated RPC).
 */
export function fliGetBookingLinkMcp(input: FliMcpBookingLinkInput): Record<string, unknown> {
  try {
    const origin = cleanIataCode(resolveAirport(input.origin));
    const destination = cleanIataCode(resolveAirport(input.destination));
    const seat = parseCabinClass(input.cabin_class ?? "ECONOMY");
    const adults = Math.max(1, Math.min(9, input.passengers ?? 1));
    const currency = parseCurrency(input.currency ?? "USD") ?? "USD";

    const routeUrl = sanitizeGoogleFlightsUrl(
      googleFlightsUrl(origin, destination, input.departure_date, input.return_date ?? null, {
        currency,
        language: input.language ?? null,
        country: input.country ?? null,
      }),
    );

    if (input.airline && input.flight_number) {
      const segments: LegSpec[][] = [
        [
          {
            origin,
            depDate: input.departure_date,
            dest: destination,
            airline: input.airline.trim().toUpperCase(),
            flightNumber: input.flight_number.trim().replace(/^[A-Z0-9]{2}\s*/i, ""),
          },
        ],
      ];

      if (input.return_date && (input.return_airline || input.airline) && input.return_flight_number) {
        segments.push([
          {
            origin: destination,
            depDate: input.return_date,
            dest: origin,
            airline: (input.return_airline || input.airline).trim().toUpperCase(),
            flightNumber: input.return_flight_number.trim().replace(/^[A-Z0-9]{2}\s*/i, ""),
          },
        ]);
      }

      const tfs = buildTfsToken(segments, {
        isOneWay: segments.length !== 2,
        passengers: Array.from({ length: adults }, () => 1),
        seat,
      });
      const deepUrl = sanitizeGoogleFlightsUrl(
        withLocaleParams(
          `https://www.google.com/travel/flights/booking?tfs=${tfs}`,
          currency,
          input.language ?? null,
          input.country ?? null,
        ),
      );

      return {
        success: true,
        itinerary_booking_url: deepUrl ?? routeUrl,
        search_url: routeUrl,
        passengers: adults,
        cabin_class: (input.cabin_class ?? "ECONOMY").toUpperCase(),
      };
    }

    return {
      success: true,
      itinerary_booking_url: routeUrl,
      search_url: routeUrl,
      passengers: adults,
      cabin_class: (input.cabin_class ?? "ECONOMY").toUpperCase(),
    };
  } catch (err) {
    const classified = classifyFliError(err);
    return {
      success: false,
      error: classified.message,
      error_type: classified.error_type,
      retryable: false,
    };
  }
}
