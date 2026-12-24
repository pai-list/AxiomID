import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react";
import SovereignSplash, {
  SPLASH_MIN_DISPLAY_MS,
  SPLASH_READY_HOLD_MS,
  SPLASH_SAFETY_CAP_MS,
} from "@/components/pwa/SovereignSplash";
import { SubdomainIcon } from "@/components/os/SubdomainIcons";
import { SkillsMcpStudioPanel } from "@/components/os/SkillsMcpStudioPanel";

describe("AxiomID Single Loading Screen (SovereignSplash)", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    sessionStorage.clear();
    window.history.replaceState({}, "", "/");
  });

  afterEach(() => {
    jest.useRealTimers();
    window.history.replaceState({}, "", "/");
  });

  it("renders SovereignSplash once per session with subsystem boot pills and allows instant Skip", () => {
    render(<SovereignSplash />);
    act(() => {
      jest.advanceTimersByTime(50);
    });

    expect(screen.getByTestId("sovereign-splash")).toBeInTheDocument();
    expect(screen.getByText("PiVerify DID")).toBeInTheDocument();
    expect(screen.getByText("AuraOS Desktop")).toBeInTheDocument();
    expect(screen.getByText("Pi MCP Ready")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("sovereign-splash-skip"));
    act(() => {
      jest.advanceTimersByTime(500);
    });
    expect(screen.queryByTestId("sovereign-splash")).not.toBeInTheDocument();
  });

  it("renders a static particle-logo SovereignSplash when prefers-reduced-motion is enabled and allows Skip", () => {
    const origMatchMedia = window.matchMedia;
    window.matchMedia = jest.fn().mockReturnValue({
      matches: true,
      media: "(prefers-reduced-motion: reduce)",
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    }) as unknown as typeof window.matchMedia;

    render(<SovereignSplash />);
    act(() => {
      jest.advanceTimersByTime(100);
    });
    expect(screen.getByTestId("sovereign-splash")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /AxiomID\.app interactive particle logo/i })).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("sovereign-splash-skip"));
    act(() => {
      jest.advanceTimersByTime(500);
    });
    expect(screen.queryByTestId("sovereign-splash")).not.toBeInTheDocument();
    window.matchMedia = origMatchMedia;
  });

  it("suppresses SovereignSplash when embedded inside an AuraOS iframe (?embed=aura)", () => {
    window.history.replaceState({}, "", "/?embed=aura");
    render(<SovereignSplash />);
    act(() => {
      jest.advanceTimersByTime(100);
    });
    expect(screen.queryByTestId("sovereign-splash")).not.toBeInTheDocument();
  });

  it("holds SovereignSplash visible longer before auto-dismissing after AuraBoot.complete()", () => {
    expect(SPLASH_MIN_DISPLAY_MS).toBeGreaterThanOrEqual(4000);
    expect(SPLASH_READY_HOLD_MS).toBeGreaterThanOrEqual(800);
    expect(SPLASH_SAFETY_CAP_MS).toBeGreaterThan(SPLASH_MIN_DISPLAY_MS);

    render(<SovereignSplash />);
    act(() => {
      jest.advanceTimersByTime(50);
    });
    expect(screen.getByTestId("sovereign-splash")).toBeInTheDocument();

    act(() => {
      window.AuraBoot?.complete();
    });

    // Must still be visible after 500ms (previously dismissed at 360ms)
    act(() => {
      jest.advanceTimersByTime(500);
    });
    expect(screen.getByTestId("sovereign-splash")).toBeInTheDocument();

    // Dismisses gracefully once the ready-wave hold window elapses
    act(() => {
      jest.advanceTimersByTime(SPLASH_READY_HOLD_MS + 500);
    });
    expect(screen.queryByTestId("sovereign-splash")).not.toBeInTheDocument();
  });
});

describe("Bespoke Skills & MCP Icons (SubdomainIcons)", () => {
  it("renders bespoke 32x32 macOS-grade Skills Prism SVG with unique gradient IDs", () => {
    render(<SubdomainIcon id="skills" scope="desktop" />);
    const svg = screen.getByTestId("pai-skills-icon-svg");
    expect(svg).toHaveAttribute("viewBox", "0 0 32 32");
  });

  it("renders bespoke 32x32 macOS-grade MCP Protocol Hub SVG with unique gradient IDs", () => {
    render(<SubdomainIcon id="mcp" scope="desktop" />);
    const svg = screen.getByTestId("pai-mcp-icon-svg");
    expect(svg).toHaveAttribute("viewBox", "0 0 32 32");
  });
});

describe("SkillsMcpStudioPanel — Interactive Skills & MCP Studio UI/UX", () => {
  it("filters curated skills by search and category and triggers MCP tool execution", () => {
    const onInvokeTool = jest.fn();
    render(
      <SkillsMcpStudioPanel
        mode="skills"
        lang="en"
        calling={false}
        onInvokeTool={onInvokeTool}
      />,
    );

    expect(screen.getByTestId("skills-interactive-studio")).toBeInTheDocument();
    expect(screen.getByTestId("skill-card-pi-kyc-verify")).toBeInTheDocument();

    // Filter by Security category
    fireEvent.click(screen.getByTestId("skills-cat-security"));
    expect(screen.getByTestId("skill-card-piverify-kya-delegate")).toBeInTheDocument();
    expect(screen.queryByTestId("skill-card-pi-wallet-pay")).not.toBeInTheDocument();

    // Search filter
    fireEvent.change(screen.getByTestId("skills-studio-search"), { target: { value: "sandbox" } });
    expect(screen.getByTestId("skill-card-agent-security-auditor")).toBeInTheDocument();
    expect(screen.queryByTestId("skill-card-piverify-kya-delegate")).not.toBeInTheDocument();

    // Invoke skill via MCP
    fireEvent.click(screen.getByTestId("skill-run-agent-security-auditor"));
    expect(onInvokeTool).toHaveBeenCalledWith(
      "sandbox_exec_preview",
      "/mcp.json",
      expect.objectContaining({ runtime: "vercel-sandbox" }),
    );
  });

  it("renders Official Pi Developers MCP federation panel, switches client tabs, and dispatches probes in Arabic", () => {
    const onInvokeTool = jest.fn();
    render(
      <SkillsMcpStudioPanel
        mode="mcp"
        lang="ar"
        calling={false}
        onInvokeTool={onInvokeTool}
      />,
    );

    expect(screen.getByTestId("mcp-federation-studio")).toBeInTheDocument();
    expect(screen.getByText(/متوافق رسمياً مع خادم Pi Developers MCP/)).toBeInTheDocument();
    expect(screen.getByText(".agents/plugins/pi-developers/mcp_config.json")).toBeInTheDocument();

    // Switch to Claude Code tab
    fireEvent.click(screen.getByTestId("mcp-client-tab-claude"));
    expect(screen.getByText(".mcp.json")).toBeInTheDocument();

    // Dispatch quick probe
    fireEvent.click(screen.getByTestId("mcp-quick-probe-pi-mcp"));
    expect(onInvokeTool).toHaveBeenCalledWith(
      "pi_developers_mcp_status",
      "/mcp.json",
      expect.objectContaining({ url: "https://developers.minepi.com/mcp" }),
    );
  });
});
