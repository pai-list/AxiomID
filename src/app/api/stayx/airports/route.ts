import { NextRequest } from "next/server";
import { logger } from "@/lib/logger";
import { GET as alphaAirportsGet } from "@/app/api/alpha-travel/airports/route";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  logger.info("[STAYX-AIRPORTS] Delegating GET to /api/alpha-travel/airports");
  return alphaAirportsGet(request);
}
