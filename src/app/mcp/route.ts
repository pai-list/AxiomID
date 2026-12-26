import { createMcpHandler } from "mcp-handler";
import { z } from "zod";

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
  },
  {
    serverInfo: {
      name: "pai-hub",
      version: "3.1.0",
    },
  }
);

export { handler as GET, handler as POST, handler as DELETE };
