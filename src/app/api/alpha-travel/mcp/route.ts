import { createMcpHandler } from "mcp-handler";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { logger } from "@/lib/logger";
import {
  fliFindAirports,
  fliGetBookingLinkMcp,
  fliSearchDatesMcp,
  fliSearchFlightsMcp,
} from "@/lib/fli";

export const dynamic = "force-dynamic";

function defaultFutureIso(daysAhead: number): string {
  return new Date(Date.now() + daysAhead * 86_400_000).toISOString().slice(0, 10);
}

const mcpHandler = createMcpHandler(
  (server) => {
    server.registerTool(
      "search_flights",
      {
        title: "Search Google Flights (fli MCP)",
        description:
          "Search live Google Flights itineraries between airports on specific dates via fli. Returns real prices, flight numbers, leg schedules, aircraft, legroom, layovers, CO2 emissions tags, and per-itinerary Google Flights booking deep links.",
        inputSchema: z.object({
          origin: z
            .string()
            .min(3)
            .describe("Departure airport IATA code(s), comma-separated (e.g. 'KWI' or 'JFK,LGA')"),
          destination: z
            .string()
            .min(3)
            .describe("Arrival airport IATA code(s), comma-separated (e.g. 'DXB' or 'LHR,CDG')"),
          departure_date: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/)
            .describe("Outbound travel date in YYYY-MM-DD format"),
          return_date: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/)
            .optional()
            .describe("Optional return date in YYYY-MM-DD format (omit for one-way)"),
          cabin_class: z
            .enum(["ECONOMY", "PREMIUM_ECONOMY", "BUSINESS", "FIRST"])
            .default("ECONOMY")
            .describe("Cabin class"),
          max_stops: z
            .enum(["ANY", "NON_STOP", "ONE_STOP", "TWO_PLUS_STOPS"])
            .default("ANY")
            .describe("Maximum number of stops"),
          sort_by: z
            .enum(["CHEAPEST", "TOP_FLIGHTS", "BEST", "DURATION", "DEPARTURE_TIME", "ARRIVAL_TIME"])
            .default("CHEAPEST")
            .describe("Result sort order"),
          passengers: z.number().int().min(1).max(9).default(1).describe("Adult passengers (1-9)"),
          airlines: z
            .array(z.string())
            .optional()
            .describe("Optional airline IATA codes filter (e.g. ['EK', 'QR'])"),
          departure_window: z
            .string()
            .optional()
            .describe("Optional 24h departure window in 'HH-HH' format (e.g. '6-20')"),
          currency: z.string().length(3).default("USD").describe("ISO 4217 currency code"),
          top_n: z
            .number()
            .int()
            .min(1)
            .max(8)
            .default(4)
            .describe("Round-trip outbound candidates to expand"),
        }),
      },
      async (args) => {
        logger.info("[ALPHA-TRAVEL-FLI-MCP] Executing search_flights tool", {
          origin: args.origin,
          destination: args.destination,
          departure_date: args.departure_date,
        });
        const result = await fliSearchFlightsMcp({ ...args, allow_gds_fallback: true });
        return {
          content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
        };
      },
    );

    server.registerTool(
      "search_dates",
      {
        title: "Search Cheapest Google Flights Dates (fli MCP)",
        description:
          "Find the cheapest travel dates between two airports across a date range on Google Flights, classified into cheap / average / high fare tiers with deep links.",
        inputSchema: z.object({
          origin: z.string().min(3).describe("Departure airport IATA code(s)"),
          destination: z.string().min(3).describe("Arrival airport IATA code(s)"),
          start_date: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/)
            .describe("Start of date range in YYYY-MM-DD format"),
          end_date: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/)
            .describe("End of date range in YYYY-MM-DD format (up to 21 days)"),
          trip_duration: z
            .number()
            .int()
            .min(1)
            .max(30)
            .default(3)
            .describe("Round-trip duration in days"),
          is_round_trip: z.boolean().default(false).describe("Price round-trip itineraries"),
          cabin_class: z
            .enum(["ECONOMY", "PREMIUM_ECONOMY", "BUSINESS", "FIRST"])
            .default("ECONOMY"),
          max_stops: z
            .enum(["ANY", "NON_STOP", "ONE_STOP", "TWO_PLUS_STOPS"])
            .default("ANY"),
          passengers: z.number().int().min(1).max(9).default(1),
          sort_by_price: z.boolean().default(true),
          currency: z.string().length(3).default("USD"),
        }),
      },
      async (args) => {
        logger.info("[ALPHA-TRAVEL-FLI-MCP] Executing search_dates tool", {
          origin: args.origin,
          destination: args.destination,
          start_date: args.start_date,
          end_date: args.end_date,
        });
        const result = await fliSearchDatesMcp({ ...args, allow_gds_fallback: true });
        return {
          content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
        };
      },
    );

    server.registerTool(
      "find_airports",
      {
        title: "Search Global Airports (fli MCP)",
        description:
          "Search 3,000+ global airports by IATA code, city name, or airport name using the fli airport index.",
        inputSchema: z.object({
          query: z
            .string()
            .min(1)
            .describe("City name, airport name, or IATA code (e.g. 'dubai', 'heathrow', 'KWI')"),
          limit: z.number().int().min(1).max(50).default(10),
        }),
      },
      async ({ query, limit }) => {
        const result = fliFindAirports(query, limit);
        return {
          content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
        };
      },
    );

    server.registerTool(
      "get_flight_booking_link",
      {
        title: "Build Google Flights Booking Deep Link (fli MCP)",
        description:
          "Build a deterministic tfs-encoded Google Flights booking URL for a specific route, cabin, passenger count, and optional flight number.",
        inputSchema: z.object({
          origin: z.string().min(3).describe("Origin IATA code"),
          destination: z.string().min(3).describe("Destination IATA code"),
          departure_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          return_date: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/)
            .optional(),
          airline: z.string().optional().describe("Optional outbound airline code (e.g. 'EK')"),
          flight_number: z
            .string()
            .optional()
            .describe("Optional outbound flight number (e.g. '858')"),
          cabin_class: z
            .enum(["ECONOMY", "PREMIUM_ECONOMY", "BUSINESS", "FIRST"])
            .default("ECONOMY"),
          passengers: z.number().int().min(1).max(9).default(1),
          currency: z.string().length(3).default("USD"),
        }),
      },
      async (args) => {
        const result = fliGetBookingLinkMcp(args);
        return {
          content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
        };
      },
    );
  },
  {
    serverInfo: {
      name: "alpha-travel-fli-mcp",
      version: "1.0.0",
    },
  },
);

export async function GET(request: NextRequest) {
  const accept = request.headers.get("accept") ?? "";
  const hasMcpSession = request.headers.has("mcp-session-id");
  const toolParam = request.nextUrl.searchParams.get("tool")?.trim();

  // Standard Streamable HTTP MCP SSE transport handshake
  if (!toolParam && (accept.includes("text/event-stream") || hasMcpSession)) {
    return mcpHandler(request);
  }

  // Direct GET tool execution for AuraOS MCP Studio & lightweight agent probes
  if (toolParam === "find_airports") {
    const query = request.nextUrl.searchParams.get("query") ?? "Dubai";
    const limit = Number.parseInt(request.nextUrl.searchParams.get("limit") ?? "8", 10) || 8;
    return NextResponse.json(fliFindAirports(query, limit), { status: 200 });
  }

  if (toolParam === "search_flights") {
    const origin = request.nextUrl.searchParams.get("origin") ?? "KWI";
    const destination = request.nextUrl.searchParams.get("destination") ?? "DXB";
    const departureDate =
      request.nextUrl.searchParams.get("departure_date") ?? defaultFutureIso(14);
    const returnDate = request.nextUrl.searchParams.get("return_date") || undefined;
    const cabinClass = request.nextUrl.searchParams.get("cabin_class") ?? "ECONOMY";
    const maxStops = request.nextUrl.searchParams.get("max_stops") ?? "ANY";
    const passengers =
      Number.parseInt(request.nextUrl.searchParams.get("passengers") ?? "1", 10) || 1;
    const result = await fliSearchFlightsMcp({
      origin,
      destination,
      departure_date: departureDate,
      return_date: returnDate,
      cabin_class: cabinClass,
      max_stops: maxStops,
      passengers,
      top_n: 2,
      max_results: 6,
      allow_gds_fallback: true,
    });
    return NextResponse.json(result, { status: 200 });
  }

  if (toolParam === "search_dates") {
    const origin = request.nextUrl.searchParams.get("origin") ?? "KWI";
    const destination = request.nextUrl.searchParams.get("destination") ?? "DXB";
    const startDate = request.nextUrl.searchParams.get("start_date") ?? defaultFutureIso(10);
    const endDate = request.nextUrl.searchParams.get("end_date") ?? defaultFutureIso(16);
    const isRoundTrip = request.nextUrl.searchParams.get("is_round_trip") === "true";
    const tripDuration =
      Number.parseInt(request.nextUrl.searchParams.get("trip_duration") ?? "3", 10) || 3;
    const result = await fliSearchDatesMcp({
      origin,
      destination,
      start_date: startDate,
      end_date: endDate,
      is_round_trip: isRoundTrip,
      trip_duration: tripDuration,
      sort_by_price: true,
      allow_gds_fallback: true,
    });
    return NextResponse.json(result, { status: 200 });
  }

  if (toolParam === "get_flight_booking_link") {
    const origin = request.nextUrl.searchParams.get("origin") ?? "KWI";
    const destination = request.nextUrl.searchParams.get("destination") ?? "DXB";
    const departureDate =
      request.nextUrl.searchParams.get("departure_date") ?? defaultFutureIso(14);
    const returnDate = request.nextUrl.searchParams.get("return_date") || undefined;
    return NextResponse.json(
      fliGetBookingLinkMcp({
        origin,
        destination,
        departure_date: departureDate,
        return_date: returnDate,
      }),
      { status: 200 },
    );
  }

  // Human & agent-readable server manifest
  return NextResponse.json(
    {
      name: "alpha-travel-fli-mcp",
      version: "1.0.0",
      upstream: "https://github.com/Moeabdelaziz007/fli",
      transport: "streamable-http",
      endpoints: {
        alphaTravelMcp: "https://axiomid.app/api/alpha-travel/mcp",
        stayxMcp: "https://axiomid.app/api/stayx/mcp",
      },
      tools: [
        "search_flights",
        "search_dates",
        "find_airports",
        "get_flight_booking_link",
      ],
      status: "ok",
    },
    { status: 200 },
  );
}

export { mcpHandler as POST, mcpHandler as DELETE };
