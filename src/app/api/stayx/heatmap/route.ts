import { NextRequest } from "next/server";
import { logger } from "@/lib/logger";
import { GET as alphaHeatmapGet } from "@/app/api/alpha-travel/heatmap/route";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  logger.info("[STAYX-HEATMAP] Delegating GET to /api/alpha-travel/heatmap");
  return alphaHeatmapGet(request);
}
