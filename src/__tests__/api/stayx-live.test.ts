/**
 * Unit tests for GET /api/stayx/live (Alpha Travel live hotels, flights, packages & FX)
 */

import { NextRequest } from "next/server";

jest.mock("@/lib/logger", () => ({
  logger: {
    error: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
  },
}));

import { GET } from "@/app/api/stayx/live/route";

describe("/api/stayx/live (Alpha Travel)", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("returns enriched hotels (geo, distanceKm, savingsPercent), dual-leg flights & badges", async () => {
    jest.spyOn(global, "fetch").mockImplementation(async (input) => {
      const parsed = new URL(String(input));

      if (parsed.hostname === "open.er-api.com") {
        return new Response(JSON.stringify({ rates: { KWD: 0.3075 } }), { status: 200 });
      }
      if (parsed.hostname === "www.okx.com") {
        return new Response(
          JSON.stringify({ code: "0", data: [{ last: "0.05" }] }),
          { status: 200 },
        );
      }
      if (parsed.hostname === "data.xotelo.com" && parsed.pathname === "/api/list") {
        return new Response(
          JSON.stringify({
            result: {
              list: [
                {
                  name: "Atlantis, The Palm",
                  key: "g295424-d1022759",
                  accommodation_type: "Hotel",
                  url: "https://www.tripadvisor.com/Hotel_Review-g295424-d1022759.html",
                  geo: { latitude: 25.130457, longitude: 55.11715 },
                  review_summary: { rating: 4.7, count: 12130 },
                  image: "https://dynamic-media-cdn.tripadvisor.com/test.jpg",
                  merchandising_labels: ["Breakfast included"],
                },
              ],
            },
          }),
          { status: 200 },
        );
      }
      if (parsed.hostname === "data.xotelo.com" && parsed.pathname === "/api/rates") {
        return new Response(
          JSON.stringify({
            result: {
              rates: [
                { name: "Expedia.com", rate: 600 },
                { name: "StayForLong", rate: 450 },
                { name: "Booking.com", rate: 486 },
              ],
            },
          }),
          { status: 200 },
        );
      }
      if (parsed.hostname === "whentofly.io" && parsed.pathname === "/search") {
        return new Response(
          JSON.stringify({
            results: [
              {
                origin_airport: "KWI",
                destination_airport: "DXB",
                departure_date: "2027-02-10",
                return_date: "2027-02-13",
                duration_days: 3,
                price: { amount: 169, currency: "USD" },
                airline: "FZ",
                airline_name: "flydubai",
                transfers: 1,
                return_transfers: 0,
                cabin: "economy",
                gate: "Farera",
                outbound_departure_local: "2027-02-10T07:50:00+03:00",
                outbound_arrival_local: "2027-02-10T10:35:00+04:00",
                return_departure_local: "2027-02-13T05:55:00+04:00",
                return_arrival_local: "2027-02-13T06:50:00+03:00",
              },
              {
                origin_airport: "KWI",
                destination_airport: "DXB",
                departure_date: "2027-02-10",
                return_date: "2027-02-13",
                duration_days: 3,
                price: { amount: 220, currency: "USD" },
                airline: "EK",
                airline_name: "Emirates",
                transfers: 0,
                return_transfers: 0,
                cabin: "economy",
                gate: "Kiwi.com",
                outbound_departure_local: "2027-02-10T09:00:00+03:00",
                outbound_arrival_local: "2027-02-10T11:45:00+04:00",
                return_departure_local: "2027-02-13T14:00:00+04:00",
                return_arrival_local: "2027-02-13T14:55:00+03:00",
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response("Not found", { status: 404 });
    });

    const req = new NextRequest(
      "https://axiomid.app/api/alpha-travel/live?city=DXB&origin=KWI&checkIn=2027-02-10&checkOut=2027-02-13&adults=2&cabin=economy&sort=popularity",
    );
    const res = await GET(req);
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      rates: { kwd: number; piUsd: number; piPerUsd: number };
      stays: Array<{
        hotelKey: string;
        pricePerNightUsd: number;
        highestOtaRateUsd: number;
        savingsUsd: number;
        savingsPercent: number;
        bestOta: string;
        geo: { lat: number; lng: number };
        distanceKm: number;
      }>;
      flights: Array<{
        airline: string;
        priceUsd: number;
        duration: string;
        returnDepartTime: string;
        returnArriveTime: string;
        returnDuration: string;
        badge: string | null;
      }>;
      packages: Array<{ priceUsd: number }>;
    };

    expect(data.rates.kwd).toBe(0.3075);
    expect(data.rates.piUsd).toBe(0.05);
    expect(data.rates.piPerUsd).toBe(20);

    expect(data.stays).toHaveLength(1);
    expect(data.stays[0].hotelKey).toBe("g295424-d1022759");
    expect(data.stays[0].pricePerNightUsd).toBe(450);
    expect(data.stays[0].highestOtaRateUsd).toBe(600);
    expect(data.stays[0].savingsUsd).toBe(150);
    expect(data.stays[0].savingsPercent).toBe(25);
    expect(data.stays[0].bestOta).toBe("StayForLong");
    expect(data.stays[0].geo.lat).toBeCloseTo(25.130457, 4);
    expect(data.stays[0].distanceKm).toBeGreaterThan(10);

    expect(data.flights).toHaveLength(2);
    expect(data.flights[0].airline).toBe("flydubai");
    expect(data.flights[0].priceUsd).toBe(169);
    expect(data.flights[0].duration).toBe("1h 45m");
    expect(data.flights[0].returnDepartTime).toBe("05:55");
    expect(data.flights[0].returnArriveTime).toBe("06:50");
    expect(data.flights[0].returnDuration).toBe("1h 55m");
    expect(data.flights[0].badge).toBe("cheapest");
    expect(data.flights[1].airline).toBe("Emirates");
    expect(data.flights[1].badge).toBe("direct_best");

    // Package combines 2 travelers * $169 + 3 nights * $450 = $1,688
    expect(data.packages).toHaveLength(1);
    expect(data.packages[0].priceUsd).toBe(1688);
  });

  it("prefers live Google Flights via fli MCP with real flight numbers, aircraft, CO2 tag & tfs deep link", async () => {
    jest.spyOn(global, "fetch").mockImplementation(async (input) => {
      const parsed = new URL(String(input));

      if (parsed.hostname === "open.er-api.com") {
        return new Response(JSON.stringify({ rates: { KWD: 0.308 } }), { status: 200 });
      }
      if (parsed.hostname === "www.okx.com") {
        return new Response(JSON.stringify({ code: "0", data: [{ last: "0.05" }] }), {
          status: 200,
        });
      }
      if (parsed.hostname === "www.google.com" && parsed.pathname === "/travel/flights") {
        const leg: unknown[] = [
          "EK",
          null,
          null,
          "KWI",
          "Kuwait International Airport",
          "Queen Alia International Airport",
          "AMM",
          null,
          [10, 20],
          null,
          [12, 45],
          145,
          null,
          null,
          "32 in",
          null,
          1,
          "Boeing 777",
          null,
          false,
          [2027, 5, 10],
          [2027, 5, 10],
          ["EK", "858"],
        ];
        while (leg.length < 32) leg.push(null);
        const detail: unknown[] = Array.from({ length: 25 }, () => null);
        detail[0] = "EK";
        detail[1] = ["Emirates"];
        detail[2] = [leg];
        detail[9] = 145;
        const emBlock: unknown[] = Array.from({ length: 12 }, () => null);
        emBlock[3] = -15;
        emBlock[11] = 1; // "lower"
        detail[22] = emBlock;

        const row: unknown[] = Array.from({ length: 11 }, () => null);
        row[0] = detail;
        row[1] = [[null, 380], null]; // $380 total for 2 adults -> $190 per traveler
        row[8] = "tok-ek858";

        const ds1 = [[null, null, null, null, "sess-ek"], null, [[row]], null];
        const html = `<script>AF_initDataCallback({key: 'ds:1', hash: '2', data:${JSON.stringify(
          ds1,
        )}, sideChannel: {}});</script>`;
        return new Response(html, { status: 200 });
      }
      return new Response("Not found", { status: 404 });
    });

    const req = new NextRequest(
      "https://axiomid.app/api/alpha-travel/live?city=AMM&origin=KWI&checkIn=2027-05-10&checkOut=2027-05-14&adults=2&cabin=economy&oneWay=true",
    );
    const res = await GET(req);
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      meta: { sources: { flights: string } };
      flights: Array<{
        airline: string;
        flightNumber: string;
        priceUsd: number;
        aircraft?: string;
        legroom?: string;
        emissionsTag?: string;
        emissionsDeltaPct?: number;
        liveProvider?: string;
        bookUrl?: string;
      }>;
    };

    expect(data.meta.sources.flights).toBe("Google Flights (fli MCP)");
    expect(data.flights).toHaveLength(1);
    expect(data.flights[0].airline).toBe("Emirates");
    expect(data.flights[0].flightNumber).toBe("EK 858");
    expect(data.flights[0].priceUsd).toBe(190);
    expect(data.flights[0].aircraft).toBe("Boeing 777");
    expect(data.flights[0].legroom).toBe("32 in");
    expect(data.flights[0].emissionsTag).toBe("lower");
    expect(data.flights[0].emissionsDeltaPct).toBe(-15);
    expect(data.flights[0].liveProvider).toBe("google_flights_fli");
    expect(new URL(String(data.flights[0].bookUrl)).hostname).toBe("www.google.com");
  });

  it("returns 503 when both upstream hotel and flight APIs fail", async () => {
    jest.spyOn(global, "fetch").mockRejectedValue(new Error("Upstream offline"));

    const req = new NextRequest(
      "https://axiomid.app/api/alpha-travel/live?city=LHR&origin=JFK&checkIn=2027-03-01&checkOut=2027-03-05&adults=1",
    );
    const res = await GET(req);
    expect(res.status).toBe(503);
  });
});
