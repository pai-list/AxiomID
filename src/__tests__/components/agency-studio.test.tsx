import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AgencyStudio } from "@/components/agency/AgencyStudio";

const mockFetch = jest.fn();

describe("AgencyStudio — Zero-Mock Live Orchestration Console", () => {
  beforeEach(() => {
    mockFetch.mockReset();
    global.fetch = mockFetch as unknown as typeof fetch;
    window.history.replaceState({}, "", "/agency");
  });

  it("renders real live explorer, health, telemetry, and manifest data with zero mock fallbacks", async () => {
    mockFetch.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/explorer") {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve({
              stats: {
                registeredUsers: 8,
                totalAgents: 1,
                activeAgents: 1,
                totalPayments: 1,
                totalXpEarned: 15,
              },
              activeNodes: [
                {
                  id: "node-1",
                  piUsername: "developer",
                  walletAddress: "pi:sandbox-developer",
                  did: "did:axiom:pi:developer",
                  tier: "Visitor",
                  xp: 15,
                  agent: { name: "E2E Test Agent", status: "ACTIVE" },
                },
              ],
              tierDistribution: { Visitor: 8, Citizen: 0, Validator: 0, Sovereign: 0 },
            }),
        });
      }
      if (url === "/api/health") {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve({
              status: "degraded",
              services: [
                { name: "Database", status: "ONLINE", latencyMs: 16 },
                { name: "Workers AI", status: "DEGRADED", latencyMs: 0 },
              ],
              timestamp: "2026-12-24T18:45:39.961Z",
            }),
        });
      }
      if (url === "/api/telemetry") {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve({
              globalWorkspace: { attention: 100, consciousness: "ACTIVE", activeAgents: 6 },
              skills: [{ id: "pi_kyc_verify", status: "ALIVE", up: true }],
            }),
        });
      }
      if (url === "/agent.json") {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve({
              name: "pai-universe",
              protocol: "ppp/1.0",
              discovery: ["/agentic.txt", "/llms.txt", "/agent.json"],
            }),
        });
      }
      if (url === "/mcp.json") {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve({
              name: "pai-universe-hub",
              version: "3.1.0",
              servers: [{ name: "pai-hub", tools: [{ name: "pi_kyc_verify" }, { name: "memory_recall" }] }],
            }),
        });
      }
      if (url === "/api/agent/orchestrate" && init?.method === "POST") {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve({
              runId: "run-live-123",
              status: "completed",
              agentName: "Atlas",
              mode: "supervised",
              objective: "Verify live health probes",
              steps: [
                { step: 1, phase: "intent_verified", status: "completed", detail: "Mode=supervised" },
              ],
              timestamp: "2026-12-24T18:50:00.000Z",
            }),
        });
      }
      return Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}) });
    });

    render(<AgencyStudio />);

    await waitFor(() => {
      expect(screen.getByTestId("agency-stat-users")).toHaveTextContent("8");
    });
    expect(screen.getByTestId("agency-stat-agents")).toHaveTextContent("1");
    expect(screen.getByTestId("agency-stat-payments")).toHaveTextContent("1");
    expect(screen.getByTestId("agency-stat-xp")).toHaveTextContent("15");
    expect(screen.getByText("@developer")).toBeInTheDocument();
    expect(screen.getByText("E2E Test Agent · Visitor")).toBeInTheDocument();
    expect(screen.getByTestId("agency-health-list")).toHaveTextContent("Database");
    expect(screen.getByTestId("agency-telemetry-grid")).toHaveTextContent("100%");

    // Verify ZERO legacy mock strings exist
    expect(document.body.textContent).not.toMatch(/98\.4%|248%|Cortex-Alpha|Vision-X|Sentinel-Prime|\$0\.99|1,240 leads/i);

    // Submit real orchestration run
    fireEvent.change(screen.getByTestId("agency-agent-name-input"), { target: { value: "Atlas" } });
    fireEvent.change(screen.getByTestId("agency-objective-input"), {
      target: { value: "Verify live health probes" },
    });
    fireEvent.click(screen.getByTestId("agency-dispatch-btn"));

    await waitFor(() => {
      expect(screen.getByTestId("agency-run-result")).toHaveTextContent("run-live-123");
    });
  }, 15000);

  it("shows honest unavailable banners with zero mock fallbacks when APIs fail", async () => {
    mockFetch.mockImplementation(() =>
      Promise.resolve({ ok: false, status: 503, json: () => Promise.resolve({ error: "Down" }) }),
    );

    render(<AgencyStudio />);

    await waitFor(() => {
      expect(screen.getByTestId("agency-explorer-error")).toBeInTheDocument();
    });
    expect(screen.getByTestId("agency-stat-users")).toHaveTextContent("—");
    expect(screen.getByTestId("agency-stat-agents")).toHaveTextContent("—");
    expect(document.body.textContent).not.toMatch(/98\.4%|248%|Cortex-Alpha|Vision-X|Sentinel-Prime|\$0\.99/i);
  }, 15000);
});
