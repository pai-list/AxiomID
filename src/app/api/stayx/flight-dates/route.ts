import { NextRequest } from "next/server";
import { logger } from "@/lib/logger";
import { GET as alphaFlightDatesGet } from "@/app/api/alpha-travel/flight-dates/route";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  logger.info("[STAYX-FLIGHT-DATES] Delegating GET to /api/alpha-travel/flight-dates");
  return alphaFlightDatesGet(request);
}
