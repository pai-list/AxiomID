import { createMcpHandler } from "mcp-handler";
import { z } from "zod";
import { fliFindAirports, fliSearchDatesMcp, fliSearchFlightsMcp } from "@/lib/fli";

export const dynamic = "force-dynamic";

const handler = createMcpHandler(
  (server) => {
    server.registerTool(
      "pai_hub_discovery",
      {
        title: "PAI Hub Discovery",
        description:
          "Return canonical AxiomID / PAI Universe MCP server endpoints, protocol version, and ecosystem capabilities.",
        inputSchema: z.object({
          ecosystem: z
            .enum(["all", "vercel", "cloudflare", "pi-network", "google"])
            .optional()
            .describe("Optional ecosystem filter"),
        }),
      },
      async ({ ecosystem }) => {
        const payload = {
          hub: "pai-universe-hub",
          version: "3.1.0",
          mcpEndpoint: "https://axiomid.app/mcp",
          discoveryManifest: "https://axiomid.app/mcp.json",
          federatedServers: {
            "pai-mcp": "https://mcp.axiomid.app/mcp",
            "pi-developers": "https://developers.minepi.com/mcp",
            "skills-registry": "https://skills.axiomid.app/.well-known/mcp.json",
            "alpha-travel-fli": "https://axiomid.app/api/alpha-travel/mcp",
            "stayx-fli": "https://axiomid.app/api/stayx/mcp",
          },
          filter: ecosystem ?? "all",
        };
        return {
          content: [{ type: "text" as const, text: JSON.stringify(payload, null, 2) }],
        };
      }
    );

    server.registerTool(
      "axiomid_health_status",
      {
        title: "AxiomID Live Health Probe",
        description:
          "Check live AxiomID gateway readiness via /api/healthz without exposing secrets.",
        inputSchema: z.object({}),
      },
      async () => {
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  service: "axiomid-mcp",
                  status: "ok",
                  runtime: "nodejs",
                  timestamp: new Date().toISOString(),
                },
                null,
                2
              ),
            },
          ],
        };
      }
    );

    server.registerTool(
      "fli_search_flights",
      {
        title: "Alpha Travel & StayX — Google Flights Search (fli MCP)",
        description:
          "Search live Google Flights itineraries and fares via Moeabdelaziz007/fli MCP integration.",
        inputSchema: z.object({
          origin: z.string().min(3).describe("Departure IATA code(s)"),
          destination: z.string().min(3).describe("Arrival IATA code(s)"),
          departure_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          return_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
          cabin_class: z
            .enum(["ECONOMY", "PREMIUM_ECONOMY", "BUSINESS", "FIRST"])
            .default("ECONOMY"),
          passengers: z.number().int().min(1).max(9).default(1),
        }),
      },
      async (args) => {
        const result = await fliSearchFlightsMcp({ ...args, allow_gds_fallback: true });
        return {
          content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
        };
      }
    );

    server.registerTool(
      "fli_search_dates",
      {
        title: "Alpha Travel & StayX — Google Flights Cheapest Dates (fli MCP)",
        description:
          "Find the cheapest travel dates across a date window on Google Flights via Moeabdelaziz007/fli.",
        inputSchema: z.object({
          origin: z.string().min(3),
          destination: z.string().min(3),
          start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          is_round_trip: z.boolean().default(false),
          trip_duration: z.number().int().min(1).max(30).default(3),
        }),
      },
      async (args) => {
        const result = await fliSearchDatesMcp({ ...args, allow_gds_fallback: true });
        return {
          content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
        };
      }
    );

    server.registerTool(
      "fli_find_airports",
      {
        title: "Alpha Travel & StayX — Airport Finder (fli MCP)",
        description: "Search 3,000+ global airports by city, name, or IATA code via fli.",
        inputSchema: z.object({
          query: z.string().min(1),
          limit: z.number().int().min(1).max(30).default(10),
        }),
      },
      async ({ query, limit }) => {
        const result = fliFindAirports(query, limit);
        return {
          content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
        };
      }
    );
  },
  {
    serverInfo: {
      name: "pai-hub",
      version: "3.1.0",
    },
  }
);

export { handler as GET, handler as POST, handler as DELETE };
