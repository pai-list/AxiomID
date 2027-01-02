/**
 * Integration tests for Alpha Travel & StayX `fli` Google Flights MCP Server,
 * Airports Lookup, Cheapest Dates Calendar, and `/mcp.json` discovery.
 */

import { NextRequest } from "next/server";

jest.mock("@/lib/logger", () => ({
  logger: {
    debug: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
  },
}));

import { GET as alphaMcpGet } from "@/app/api/alpha-travel/mcp/route";
import { GET as stayxMcpGet } from "@/app/api/stayx/mcp/route";
import { GET as alphaAirportsGet } from "@/app/api/alpha-travel/airports/route";
import { GET as stayxAirportsGet } from "@/app/api/stayx/airports/route";
import { GET as alphaFlightDatesGet } from "@/app/api/alpha-travel/flight-dates/route";
import { GET as stayxFlightDatesGet } from "@/app/api/stayx/flight-dates/route";
import { GET as mcpJsonGet } from "@/app/mcp.json/route";

function buildGoogleFlightsDs1Html(rows: unknown[]): string {
  const payload: unknown[] = [null, null, null, null];
  payload[0] = [null, null, null, null, "fli-session-test-710"];
  payload[2] = [rows];
  return `<script>AF_initDataCallback({key: 'ds:1', hash: '2', data:${JSON.stringify(
    payload,
  )}, sideChannel: {}});</script>`;
}

function buildGoogleFlightRow(opts: {
  origin: string;
  dest: string;
  airline: string;
  airlineName: string;
  flightNo: string;
  price: number;
  dateTuple: [number, number, number];
  aircraft?: string;
  legroom?: string;
  co2DeltaPct?: number;
  co2TagInt?: number;
}): unknown {
  const leg: unknown[] = [
    opts.airline,
    null,
    null,
    opts.origin,
    `${opts.origin} International Airport`,
    `${opts.dest} International Airport`,
    opts.dest,
    null,
    [9, 15],
    null,
    [12, 0],
    105,
    null,
    null,
    opts.legroom ?? "32 in",
    null,
    1,
    opts.aircraft ?? "Boeing 777",
    null,
    false,
    opts.dateTuple,
    opts.dateTuple,
    [opts.airline, opts.flightNo],
  ];
  while (leg.length < 32) leg.push(null);

  const detail: unknown[] = Array.from({ length: 25 }, () => null);
  detail[0] = opts.airline;
  detail[1] = [opts.airlineName];
  detail[2] = [leg];
  detail[9] = 105;
  if (opts.co2DeltaPct !== undefined || opts.co2TagInt !== undefined) {
    const emBlock: unknown[] = Array.from({ length: 12 }, () => null);
    emBlock[3] = opts.co2DeltaPct ?? -14;
    emBlock[11] = opts.co2TagInt ?? 1;
    detail[22] = emBlock;
  }

  const row: unknown[] = Array.from({ length: 11 }, () => null);
  row[0] = detail;
  row[1] = [[null, opts.price], null];
  row[8] = "tok-fli-row";
  return row;
}

describe("Alpha Travel & StayX fli Google Flights MCP & Travel Endpoints", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("exposes alpha-travel-fli server and tools in /mcp.json and /api/alpha-travel/mcp", async () => {
    const discoveryRes = mcpJsonGet();
    const discovery = (await discoveryRes.json()) as {
      servers: Array<{ name: string; url: string; tools?: Array<{ name: string }> }>;
    };
    const fliServer = discovery.servers.find((s) => s.name === "alpha-travel-fli");
    expect(fliServer).toBeDefined();
    expect(fliServer?.url).toBe("https://axiomid.app/api/alpha-travel/mcp");
    expect(fliServer?.tools?.map((t) => t.name)).toEqual(
      expect.arrayContaining([
        "search_flights",
        "search_dates",
        "find_airports",
        "get_flight_booking_link",
      ]),
    );

    const manifestRes = await alphaMcpGet(new NextRequest("https://axiomid.app/api/alpha-travel/mcp"));
    expect(manifestRes.status).toBe(200);
    const manifest = (await manifestRes.json()) as { name: string; tools: string[]; status: string };
    expect(manifest.name).toBe("alpha-travel-fli-mcp");
    expect(manifest.status).toBe("ok");
    expect(manifest.tools).toContain("search_flights");
  });

  it("searches 3,000+ global airports via fli find_airports on both alpha-travel and stayx", async () => {
    const alphaRes = await alphaAirportsGet(
      new NextRequest("https://axiomid.app/api/alpha-travel/airports?q=doha&limit=5"),
    );
    expect(alphaRes.status).toBe(200);
    const alphaJson = (await alphaRes.json()) as {
      success: boolean;
      airports: Array<{ code: string; name: string }>;
    };
    expect(alphaJson.success).toBe(true);
    expect(alphaJson.airports[0]?.code).toBe("DOH");
    expect(alphaJson.airports[0]?.name).toContain("Hamad");

    const stayxRes = await stayxAirportsGet(
      new NextRequest("https://axiomid.app/api/stayx/airports?q=AMM&limit=3"),
    );
    expect(stayxRes.status).toBe(200);
    const stayxJson = (await stayxRes.json()) as {
      success: boolean;
      airports: Array<{ code: string; name: string }>;
    };
    expect(stayxJson.success).toBe(true);
    expect(stayxJson.airports[0]?.code).toBe("AMM");

    const mcpAirportRes = await stayxMcpGet(
      new NextRequest("https://axiomid.app/api/stayx/mcp?tool=find_airports&query=heathrow"),
    );
    const mcpAirportJson = (await mcpAirportRes.json()) as {
      success: boolean;
      airports: Array<{ code: string }>;
    };
    expect(mcpAirportJson.success).toBe(true);
    expect(mcpAirportJson.airports.some((a) => a.code === "LHR")).toBe(true);
  });

  it("executes search_flights and get_flight_booking_link via fli tfs decoder", async () => {
    jest.spyOn(global, "fetch").mockImplementation(async (input) => {
      const parsed = new URL(String(input));
      if (parsed.hostname === "www.google.com" && parsed.pathname === "/travel/flights") {
        return new Response(
          buildGoogleFlightsDs1Html([
            buildGoogleFlightRow({
              origin: "KWI",
              dest: "DXB",
              airline: "EK",
              airlineName: "Emirates",
              flightNo: "858",
              price: 215,
              dateTuple: [2027, 3, 15],
            }),
          ]),
          { status: 200 },
        );
      }
      return new Response("Not found", { status: 404 });
    });

    const flightRes = await alphaMcpGet(
      new NextRequest(
        "https://axiomid.app/api/alpha-travel/mcp?tool=search_flights&origin=KWI&destination=DXB&departure_date=2027-03-15",
      ),
    );
    expect(flightRes.status).toBe(200);
    const flightJson = (await flightRes.json()) as {
      success: boolean;
      count: number;
      flights: Array<{
        price: number;
        booking_url?: string;
        legs: Array<{ airline_code: string; flight_number: string; aircraft?: string }>;
      }>;
    };
    expect(flightJson.success).toBe(true);
    expect(flightJson.count).toBe(1);
    expect(flightJson.flights[0]?.price).toBe(215);
    expect(flightJson.flights[0]?.legs[0]?.airline_code).toBe("EK");
    expect(flightJson.flights[0]?.legs[0]?.flight_number).toBe("858");
    expect(flightJson.flights[0]?.legs[0]?.aircraft).toBe("Boeing 777");

    const parsedBookUrl = new URL(String(flightJson.flights[0]?.booking_url));
    expect(parsedBookUrl.protocol).toBe("https:");
    expect(parsedBookUrl.hostname).toBe("www.google.com");
    expect(parsedBookUrl.pathname).toBe("/travel/flights/booking");
    expect(parsedBookUrl.searchParams.get("tfs")).toBeTruthy();

    const linkRes = await alphaMcpGet(
      new NextRequest(
        "https://axiomid.app/api/alpha-travel/mcp?tool=get_flight_booking_link&origin=KWI&destination=DXB&departure_date=2027-03-15",
      ),
    );
    const linkJson = (await linkRes.json()) as { success: boolean; itinerary_booking_url: string };
    expect(linkJson.success).toBe(true);
    expect(new URL(linkJson.itinerary_booking_url).hostname).toBe("www.google.com");
  });

  it("returns cheapest flight dates calendar via fli SearchDates and supports GDS fallback", async () => {
    let callIdx = 0;
    jest.spyOn(global, "fetch").mockImplementation(async (input) => {
      const parsed = new URL(String(input));
      if (parsed.hostname === "www.google.com" && parsed.pathname === "/travel/flights") {
        callIdx += 1;
        const price = 140 + (callIdx % 4) * 35;
        return new Response(
          buildGoogleFlightsDs1Html([
            buildGoogleFlightRow({
              origin: "KWI",
              dest: "DXB",
              airline: "QR",
              airlineName: "Qatar Airways",
              flightNo: "1077",
              price,
              dateTuple: [2027, 4, 10],
            }),
          ]),
          { status: 200 },
        );
      }
      return new Response("Not found", { status: 404 });
    });

    const res = await alphaFlightDatesGet(
      new NextRequest(
        "https://axiomid.app/api/alpha-travel/flight-dates?origin=KWI&destination=DXB&departureDate=2027-04-12&oneWay=true&adults=1",
      ),
    );
    expect(res.status).toBe(200);
    const payload = (await res.json()) as {
      source: string;
      cheapestPriceUsd: number;
      dates: Array<{ date: string; tier: string; per_passenger_price: number }>;
    };
    expect(payload.source).toBe("Google Flights (fli MCP)");
    expect(payload.dates.length).toBeGreaterThan(0);
    expect(payload.cheapestPriceUsd).toBe(140);
    expect(payload.dates.some((d) => d.tier === "cheap")).toBe(true);

    // StayX alias shares the exact endpoint behavior
    const stayxRes = await stayxFlightDatesGet(
      new NextRequest(
        "https://axiomid.app/api/stayx/flight-dates?origin=KWI&destination=DXB&departureDate=2027-04-12&oneWay=true&adults=1",
      ),
    );
    expect(stayxRes.status).toBe(200);
  });

  it("gracefully serves live GDS fares with fli Google Flights deep links when cloud datacenter IP receives stripped ds:1", async () => {
    jest.spyOn(global, "fetch").mockImplementation(async (input) => {
      const parsed = new URL(String(input));
      if (parsed.hostname === "www.google.com" && parsed.pathname === "/travel/flights") {
        // Cloud datacenter stripped 2-element ds:1 payload
        const stripped = `<script>AF_initDataCallback({key: 'ds:1', hash: '2', data:[[null],[null]], sideChannel: {}});</script>`;
        return new Response(stripped, { status: 200 });
      }
      if (parsed.hostname === "whentofly.io" && parsed.pathname === "/search") {
        return new Response(
          JSON.stringify({
            results: [
              {
                origin_airport: "KWI",
                destination_airport: "DXB",
                departure_date: "2027-03-20",
                price: { amount: 92, currency: "USD" },
                airline: "J9",
                airline_name: "Jazeera Airways",
                transfers: 0,
                outbound_departure_local: "2027-03-20T14:00:00+03:00",
                outbound_arrival_local: "2027-03-20T16:40:00+04:00",
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response("Not found", { status: 404 });
    });

    const res = await alphaMcpGet(
      new NextRequest(
        "https://axiomid.app/api/alpha-travel/mcp?tool=search_flights&origin=KWI&destination=DXB&departure_date=2027-03-20",
      ),
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      success: boolean;
      source: string;
      count: number;
      flights: Array<{ price: number; booking_url?: string }>;
    };
    expect(json.success).toBe(true);
    expect(json.source).toBe("aviasales_gds_with_fli_links");
    expect(json.count).toBe(1);
    expect(json.flights[0]?.price).toBe(92);
    expect(new URL(String(json.flights[0]?.booking_url)).hostname).toBe("www.google.com");

    const datesMcpRes = await alphaMcpGet(
      new NextRequest(
        "https://axiomid.app/api/alpha-travel/mcp?tool=search_dates&origin=KWI&destination=DXB&start_date=2027-03-18&end_date=2027-03-24&is_round_trip=true&trip_duration=3",
      ),
    );
    const datesMcpJson = (await datesMcpRes.json()) as {
      success: boolean;
      source: string;
      count: number;
      cheapest_price: number;
    };
    expect(datesMcpJson.success).toBe(true);
    expect(datesMcpJson.source).toBe("aviasales_gds_with_fli_links");
    expect(datesMcpJson.count).toBe(1);
    expect(datesMcpJson.cheapest_price).toBe(92);
  });
});
