import { NextRequest } from "next/server";
import { logger } from "@/lib/logger";
import {
  DELETE as alphaDelete,
  GET as alphaGet,
  POST as alphaPost,
} from "@/app/api/alpha-travel/mcp/route";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  logger.info("[STAYX-FLI-MCP] Delegating GET to /api/alpha-travel/mcp");
  return alphaGet(request);
}

export async function POST(request: NextRequest) {
  logger.info("[STAYX-FLI-MCP] Delegating POST to /api/alpha-travel/mcp");
  return alphaPost(request);
}

export async function DELETE(request: NextRequest) {
  logger.info("[STAYX-FLI-MCP] Delegating DELETE to /api/alpha-travel/mcp");
  return alphaDelete(request);
}
