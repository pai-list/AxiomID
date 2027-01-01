/**
 * Unit tests for GET /api/alpha-travel/heatmap
 */

import { NextRequest } from "next/server";

jest.mock("@/lib/logger", () => ({
  logger: {
    error: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
  },
}));

import { GET } from "@/app/api/alpha-travel/heatmap/route";

describe("/api/alpha-travel/heatmap", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("returns categorized cheap, average, and high price days from Xotelo", async () => {
    jest.spyOn(global, "fetch").mockImplementation(async (input) => {
      const parsed = new URL(String(input));
      if (parsed.hostname === "data.xotelo.com" && parsed.pathname === "/api/heatmap") {
        return new Response(
          JSON.stringify({
            error: null,
            result: {
              chk_out: "2027-02-15",
              heatmap: {
                cheap_price_days: ["2027-02-10", "2027-02-11"],
                average_price_days: ["2027-02-12"],
                high_price_days: ["2027-02-14"],
              },
            },
          }),
          { status: 200 },
        );
      }
      return new Response("Not found", { status: 404 });
    });

    const req = new NextRequest(
      "https://axiomid.app/api/alpha-travel/heatmap?hotelKey=g295424-d10263885&checkOut=2027-02-15",
    );
    const res = await GET(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      hotelKey: string;
      cheapDays: string[];
      averageDays: string[];
      highDays: string[];
    };
    expect(body.hotelKey).toBe("g295424-d10263885");
    expect(body.cheapDays).toEqual(["2027-02-10", "2027-02-11"]);
    expect(body.averageDays).toEqual(["2027-02-12"]);
    expect(body.highDays).toEqual(["2027-02-14"]);
  });

  it("rejects malformed hotelKey with 400", async () => {
    const req = new NextRequest("https://axiomid.app/api/alpha-travel/heatmap?hotelKey=invalid");
    const res = await GET(req);
    expect(res.status).toBe(400);
  });

  it("returns 503 when upstream Xotelo heatmap fails", async () => {
    jest.spyOn(global, "fetch").mockRejectedValue(new Error("Upstream down"));

    const req = new NextRequest(
      "https://axiomid.app/api/alpha-travel/heatmap?hotelKey=g295424-d1022759&checkOut=2027-03-10",
    );
    const res = await GET(req);
    expect(res.status).toBe(503);
  });
});
