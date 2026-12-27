import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SecurityCenter } from "@/components/os/SecurityCenter";
import { DesktopIcons } from "@/components/os/DesktopIcons";
import { DesktopTaskbar } from "@/components/os/DesktopTaskbar";
import { DesktopWindowManager } from "@/components/os/DesktopWindowManager";
import { StatusBar } from "@/components/os/StatusBar";
import { WallpaperMenu } from "@/components/os/WallpaperMenu";
import { WALLPAPER_STORAGE_KEY } from "@/lib/wallpapers";
import { DESKTOP_APP_IDS, MCP_APPS_CATALOG } from "@/components/os/mcp-apps-catalog";
import { SUBDOMAINS_CATALOG } from "@/components/os/subdomains-catalog";
import { BUS_EVENTS, emit } from "@/components/os/agent-bus";
import { useLanguage } from "@/app/context/language-context";
import { getTranslation } from "@/i18n";
import { toast } from "sonner";
import { GET as getLlmsTxt } from "@/app/llms.txt/route";

jest.mock("sonner", () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
  },
}));

describe("SecurityCenter — 4-Team Cyber Simulation & Desktop Notifications", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.localStorage.clear();
    (useLanguage as jest.Mock).mockReturnValue({
      language: "en",
      setLanguage: jest.fn(),
      t: (k: string) => k,
      allConfigs: { en: {}, ar: {}, zh: {}, hi: {} },
    });
    global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/llms.txt" || url === "/agentic.txt") {
        return new Response("ok", { status: 200 });
      }
      if (url === "/" && init?.method === "HEAD") {
        return new Response(null, {
          status: 200,
          headers: {
            "strict-transport-security": "max-age=63072000; includeSubDomains; preload",
            "x-content-type-options": "nosniff",
            "content-security-policy": "default-src 'self'",
            "referrer-policy": "strict-origin-when-cross-origin",
          },
        });
      }
      if (url === "/agent.json") {
        return new Response(JSON.stringify({ name: "axiomid", discovery: ["/llms.txt"] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url === "/mcp.json") {
        return new Response(
          JSON.stringify({
            name: "pai-universe-hub",
            protocol: "publicmcp",
            mcpServers: { pai: {}, pi: {} },
            tools: [{ name: "pi_kyc_verify" }],
            ecosystems: ["vercel", "cloudflare", "pi-network", "google"],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url === "/api/telemetry") {
        return new Response(
          JSON.stringify({
            globalWorkspace: { attention: 92, consciousness: "ACTIVE", activeAgents: 5 },
            skills: [{ id: "pi_wallet_pay", status: "ALIVE", up: true }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.startsWith("/api/trade/market")) {
        return new Response(
          JSON.stringify({
            tickers: [{ symbol: "BTCUSDT", lastPrice: "95000" }],
            piSpot: { price: "0.052", source: "okx" },
            warnings: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url === "/api/health") {
        return new Response(
          JSON.stringify({
            status: "healthy",
            services: [
              { name: "Database", status: "ONLINE", latencyMs: 42 },
              { name: "Stellar Network", status: "ONLINE", latencyMs: 38 },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url === "/api/healthz") {
        return new Response(
          JSON.stringify({ status: "ok", timestamp: "2026-12-20T14:00:00.000Z" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (
        url === "/api/agent/activate" ||
        url === "/api/sync" ||
        url === "/api/daily-review" ||
        url === "/api/agent/sign" ||
        url === "/api/plans/checkout" ||
        url === "/api/sandbox/run"
      ) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
      }
      return new Response("Not found", { status: 404 });
    }) as unknown as typeof fetch;
  });

  it("opens the Cyber Defense Center and executes the full 4-team live security audit", async () => {
    render(<SecurityCenter />);

    const toggleBtn = screen.getByRole("button", { name: "AuraOS Cyber Defense & Notifications" });
    fireEvent.click(toggleBtn);
    expect(screen.getByRole("dialog", { name: "AuraOS Cyber Defense Center" })).toBeInTheDocument();

    const runAllBtn = screen.getByTestId("run-all-teams-btn");
    fireEvent.click(runAllBtn);

    expect(await screen.findByText(/Live Audit Results \(17\)/)).toBeInTheDocument();
    expect(screen.getAllByText(/PASS 200/).length).toBe(11);
    expect(screen.getAllByText(/BLOCKED 401/).length).toBe(6);
    expect(screen.getByText(/BTC \$95,000/)).toBeInTheDocument();
    expect(screen.getByText(/Enforced: HSTS, nosniff, CSP, Referrer-Policy/)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTestId("security-notification-count")).toHaveTextContent("1");
      expect(toast.success).toHaveBeenCalledTimes(1);
    });
  });

  it("flags EXPOSED endpoints when Black Hat exploit receives HTTP 200", async () => {
    global.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/sync") {
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }) as unknown as typeof fetch;

    render(<SecurityCenter />);
    fireEvent.click(screen.getByRole("button", { name: "AuraOS Cyber Defense & Notifications" }));

    fireEvent.click(screen.getByTestId("run-black-hat"));

    expect(await screen.findByText(/EXPOSED 200/)).toBeInTheDocument();
    expect(screen.getByText("ISSUES FOUND")).toBeInTheDocument();
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledTimes(1);
    });
  });

  it("detects raw key leakage in Red Hat audit and renders Arabic UI + clears notifications", async () => {
    window.localStorage.setItem("private_key_leak", "raw_secret");
    (useLanguage as jest.Mock).mockReturnValue({
      language: "ar",
      setLanguage: jest.fn(),
      t: (k: string) => k,
      allConfigs: { en: {}, ar: {}, zh: {}, hi: {} },
    });

    render(<SecurityCenter />);
    fireEvent.click(screen.getByRole("button", { name: "AuraOS Cyber Defense & Notifications" }));

    fireEvent.click(screen.getByTestId("run-red-hat"));

    expect(screen.getByText("مركز Cyber Ops الحي والفحص الأمني")).toBeInTheDocument();
    expect(await screen.findByText(/1 forbidden secret indicator/)).toBeInTheDocument();
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId("security-notification-count")).toHaveTextContent("1");
    });

    act(() => {
      emit(BUS_EVENTS.shieldAlert, "External edge shield notice");
    });
    expect(screen.getByTestId("security-notification-count")).toHaveTextContent("2");

    fireEvent.click(screen.getByTestId("clear-notifications-btn"));
    expect(screen.getByTestId("security-notification-count")).toHaveTextContent("0");
  });

  it("serves GET /llms.txt cleanly with text/plain header", async () => {
    const res = getLlmsTxt();
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/plain");
    const body = await res.text();
    expect(body).toContain("/api/telemetry");
    expect(body).toContain("https://pai.axiomid.app");
    expect(body).toContain("https://reset.axiomid.app");
    expect(body).toContain("https://trade.axiomid.app");
    expect(body).toContain("https://camera.axiomid.app");
  });

  it("opens AI Camera, AI Notes, and PAI Agent AuraOS desktop windows when clicked", async () => {
    render(
      <>
        <DesktopIcons
          labels={{
            notes: "AI Notes",
            camera: "AI Camera",
            assistant: "PAI Agent",
            settings: "Settings",
            soon: "Soon",
          }}
        />
        <DesktopWindowManager />
      </>,
    );

    expect(screen.queryByRole("link", { name: "AI Agents" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: "AI Camera" }));
    expect(screen.getByTestId("desktop-window-camera")).toBeInTheDocument();
    expect(screen.getByTestId("ai-camera-studio")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: "AI Notes" }));
    expect(screen.getByTestId("desktop-window-notes")).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Note title/i), {
      target: { value: "Quantum Note" },
    });
    fireEvent.change(screen.getByPlaceholderText(/Write knowledge/i), {
      target: { value: "Stored locally in AuraOS" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Note" }));
    expect(screen.getByText("Quantum Note")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: "PAI Agent" }));
    expect(screen.getByTestId("desktop-window-assistant")).toBeInTheDocument();
  });

  it("triggers quad-lingual EN/AR/ZH/HI switches in StatusBar and renders Arabic & Hindi desktop labels", () => {
    const setLanguage = jest.fn();
    (useLanguage as jest.Mock).mockImplementation(() => ({
      language: "ar",
      setLanguage,
      t: (k: string) => getTranslation("ar", k),
      allConfigs: { en: {}, ar: {}, zh: {}, hi: {} },
    }));

    const { rerender } = render(
      <>
        <StatusBar />
        <DesktopIcons labels={{ notes: "Notes", soon: "Soon" }} />
      </>,
    );

    expect(screen.getByRole("link", { name: "الكاميرا الذكية" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "التداول الذكي" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "الوكالة الذكية" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ملاحظات الذكاء الاصطناعي" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "وكيل PAI" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "وكلاء الذكاء الاصطناعي" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("lang-btn-zh"));
    fireEvent.click(screen.getByTestId("lang-btn-hi"));
    fireEvent.click(screen.getByTestId("lang-btn-en"));
    expect(setLanguage).toHaveBeenCalledWith("zh");
    expect(setLanguage).toHaveBeenCalledWith("hi");
    expect(setLanguage).toHaveBeenCalledWith("en");

    (useLanguage as jest.Mock).mockImplementation(() => ({
      language: "hi",
      setLanguage,
      t: (k: string) => getTranslation("hi", k),
      allConfigs: { en: {}, ar: {}, zh: {}, hi: {} },
    }));

    rerender(
      <>
        <StatusBar />
        <DesktopIcons labels={{ notes: "Notes", soon: "Soon" }} />
      </>,
    );
    expect(screen.getByRole("link", { name: "AI कैमरा" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "AI ट्रेडिंग" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "AI एजेंसी" })).toBeInTheDocument();
  });

  it("renders 26-entry Subdomains Explorer with Vercel Apps, Favorites pinning, and in-window Live View", async () => {
    expect(SUBDOMAINS_CATALOG).toHaveLength(26);
    for (const entry of SUBDOMAINS_CATALOG) {
      for (const locale of ["en", "ar", "zh", "hi"] as const) {
        expect(entry.locales[locale].name.trim().length).toBeGreaterThan(0);
        expect(entry.locales[locale].tagline.trim().length).toBeGreaterThan(0);
      }
    }

    (useLanguage as jest.Mock).mockImplementation(() => ({
      language: "en",
      setLanguage: jest.fn(),
      t: (k: string) => getTranslation("en", k),
      allConfigs: { en: {}, ar: {}, zh: {}, hi: {} },
    }));

    render(
      <>
        <DesktopIcons labels={{ notes: "AI Notes", soon: "Soon" }} />
        <DesktopWindowManager />
        <DesktopTaskbar />
      </>,
    );

    expect(screen.getByRole("link", { name: "PAI Gspace" })).toHaveAttribute(
      "href",
      "https://gspace.axiomid.app",
    );
    expect(screen.getByRole("link", { name: "PAI Skills" })).toHaveAttribute(
      "href",
      "https://skills.axiomid.app",
    );
    expect(screen.getByRole("link", { name: "MCP Gateway" })).toHaveAttribute(
      "href",
      "https://mcp.axiomid.app",
    );
    expect(screen.queryByRole("link", { name: "PAI Earn" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "PAI Learn" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: "Subdomains" }));
    expect(screen.getByTestId("desktop-window-subdomains")).toBeInTheDocument();

    // Filter by Vercel Apps category
    fireEvent.click(screen.getByTestId("subdomain-cat-vercel-apps"));
    expect(screen.getByTestId("subdomain-card-trade")).toBeInTheDocument();
    expect(screen.queryByTestId("subdomain-card-mail")).not.toBeInTheDocument();

    // Pin trade subdomain & test Pinned filter toggle
    fireEvent.click(screen.getByTestId("pin-subdomain-trade"));
    fireEvent.click(screen.getByTestId("subdomains-pinned-toggle"));
    expect(screen.getByTestId("subdomain-card-trade")).toBeInTheDocument();

    // Click Open Live on embeddable non-windowApp subdomain (trade) -> mounts iframe post-paint
    fireEvent.click(screen.getByTestId("open-subdomain-live-trade"));
    expect(await screen.findByTestId("live-app-iframe-trade")).toHaveAttribute(
      "src",
      "https://trade.axiomid.app",
    );
    expect(screen.getByTestId("window-address-bar")).toHaveTextContent("https://trade.axiomid.app");

    // Back to directory & check non-embeddable docs subdomain renders Branded Secure Launch Panel
    fireEvent.click(screen.getByTestId("subdomain-back-btn"));
    fireEvent.click(screen.getByTestId("subdomains-pinned-toggle"));
    fireEvent.click(screen.getByTestId("subdomain-cat-all"));
    fireEvent.click(screen.getByTestId("open-subdomain-live-docs"));
    expect(screen.getByTestId("secure-launch-panel-docs")).toBeInTheDocument();
    expect(screen.queryByTestId("live-app-iframe-docs")).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId("subdomain-back-btn"));

    fireEvent.change(screen.getByTestId("subdomains-search-input"), {
      target: { value: "gspace.axiomid.app" },
    });
    expect(screen.getAllByText("gspace.axiomid.app").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("mail.axiomid.app")).not.toBeInTheDocument();

    fireEvent.change(screen.getByTestId("subdomains-search-input"), {
      target: { value: "" },
    });
    fireEvent.click(screen.getByTestId("subdomain-cat-protocol"));
    expect(screen.getAllByText("ppp.axiomid.app").length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("auth.axiomid.app")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("subdomain-cat-all"));
    fireEvent.change(screen.getByTestId("subdomains-search-input"), {
      target: { value: "harness.axiomid.app" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Open Window" }));
    expect(screen.getByTestId("desktop-window-code")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "AI Code Editor" })).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByTestId("desktop-window-code")).toHaveClass("hidden");
    expect(screen.getByRole("tab", { name: "AI Code Editor" })).toHaveAttribute("aria-selected", "false");

    fireEvent.click(screen.getByRole("tab", { name: "AI Code Editor" }));
    expect(screen.getByTestId("desktop-window-code")).not.toHaveClass("hidden");
  });

  it("opens PAI Gspace natively from desktop icon and switches themes via StatusBar button", async () => {
    const dispatched: string[] = [];
    const onTheme = (e: Event) => dispatched.push((e as CustomEvent<string>).detail);
    window.addEventListener("aura:wallpaper", onTheme);

    (useLanguage as jest.Mock).mockImplementation(() => ({
      language: "en",
      setLanguage: jest.fn(),
      t: (k: string) => getTranslation("en", k),
      allConfigs: { en: {}, ar: {}, zh: {}, hi: {} },
    }));

    render(
      <>
        <StatusBar />
        <DesktopIcons labels={{ notes: "AI Notes", soon: "Soon" }} />
        <DesktopWindowManager />
        <DesktopTaskbar />
        <WallpaperMenu />
      </>,
    );

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    fireEvent.click(screen.getByRole("link", { name: "PAI Gspace" }));
    expect(screen.getByTestId("desktop-window-gspace")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "PAI Gspace" })).toHaveAttribute("aria-selected", "true");

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Sync Telemetry" }));
      await Promise.resolve();
      await Promise.resolve();
    });

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByTestId("desktop-window-gspace")).toHaveClass("hidden");
    expect(screen.getByRole("tab", { name: "PAI Gspace" })).toHaveAttribute("aria-selected", "false");

    fireEvent.click(screen.getByRole("tab", { name: "PAI Gspace" }));
    expect(screen.getByTestId("desktop-window-gspace")).not.toHaveClass("hidden");

    const themeBtn = screen.getByTestId("theme-switcher-btn");
    expect(themeBtn).toHaveTextContent("Aurora");
    fireEvent.click(themeBtn);
    const wallpaperMenu = screen.getByRole("menu", { name: "Wallpaper" });
    expect(wallpaperMenu).toBeInTheDocument();

    fireEvent.click(screen.getByRole("menuitemradio", { name: "Deep Space" }));
    expect(localStorage.getItem(WALLPAPER_STORAGE_KEY)).toBe("deep-space");
    expect(dispatched).toEqual(["deep-space"]);
    expect(themeBtn).toHaveTextContent("Deep Space");

    window.removeEventListener("aura:wallpaper", onTheme);
  });

  it("opens all 12 desktop icons as MCP App Windows with Vercel, Cloudflare, Pi Network, and Google tools", async () => {
    expect(DESKTOP_APP_IDS).toHaveLength(12);
    for (const appId of DESKTOP_APP_IDS) {
      const spec = MCP_APPS_CATALOG[appId];
      expect(spec.mcpServer).toMatch(/^mcp:\/\//);
      expect(["vercel", "cloudflare", "pi-network", "google"]).toContain(spec.primaryEcosystem);
      for (const locale of ["en", "ar", "zh", "hi"] as const) {
        expect(spec.locales[locale].windowTitle.length).toBeGreaterThan(0);
        expect(spec.locales[locale].mcpSummary.length).toBeGreaterThan(0);
      }
    }

    (useLanguage as jest.Mock).mockImplementation(() => ({
      language: "en",
      setLanguage: jest.fn(),
      t: (k: string) => getTranslation("en", k),
      allConfigs: { en: {}, ar: {}, zh: {}, hi: {} },
    }));

    render(
      <>
        <DesktopIcons
          labels={{
            notes: "AI Notes",
            code: "AI Code",
            files: "Cloud Files",
            assistant: "PAI Agent",
            camera: "AI Camera",
            trading: "AI Trading",
            agency: "AI Agency",
            soon: "Soon",
          }}
        />
        <DesktopWindowManager />
        <DesktopTaskbar />
      </>,
    );

    // Click PAI Skills icon -> opens Live View tab with iframe, plus MCP Studio & Edge Health tabs
    fireEvent.click(screen.getByRole("link", { name: "PAI Skills" }));
    expect(screen.getByTestId("desktop-window-skills")).toBeInTheDocument();
    expect(screen.getByTestId("mcp-app-toolbar")).toHaveTextContent("mcp://pai-skills/registry");
    expect(await screen.findByTestId("live-app-iframe-skills")).toHaveAttribute(
      "src",
      "https://skills.axiomid.app?embed=aura",
    );

    fireEvent.click(screen.getByTestId("window-tab-mcp"));
    expect(screen.getByTestId("mcp-studio-skills")).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByTestId("run-mcp-tool-btn"));
    });
    expect(screen.getByTestId("mcp-jsonrpc-output")).toHaveTextContent("JSON-RPC 2.0 OK (200)");
    expect(screen.getByTestId("mcp-jsonrpc-output")).toHaveTextContent("pi_kyc_verify");

    fireEvent.click(screen.getByTestId("window-tab-health"));
    expect(screen.getByTestId("edge-health-panel")).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByTestId("run-health-probe-btn"));
    });
    expect(screen.getByTestId("edge-health-panel")).toHaveTextContent("/api/telemetry");

    // Test Maximize / Minimize chrome controls (minimize hides via CSS `hidden` without unmounting)
    const maxBtn = screen.getByTestId("window-maximize-btn");
    expect(maxBtn).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(maxBtn);
    expect(maxBtn).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByTestId("window-minimize-btn"));
    expect(screen.getByTestId("desktop-window-skills")).toHaveClass("hidden");

    // Click AI Code Editor icon -> opens Vercel Sandbox & MCP Tool Studio
    fireEvent.click(screen.getByRole("link", { name: "AI Code Editor" }));
    expect(screen.getByTestId("desktop-window-code")).toBeInTheDocument();
    expect(screen.getByTestId("mcp-code-preview")).toBeInTheDocument();

    // Click PAI Agent icon -> opens PAI Agent live deployment & MCP window (session preserved)
    const assistantLink = screen.getByRole("link", { name: "PAI Agent" });
    expect(assistantLink).toHaveAttribute("href", "https://pai.axiomid.app");
    expect(screen.getByTestId("pai-agent-icon-svg")).toBeInTheDocument();
    fireEvent.click(assistantLink);
    expect(screen.getByTestId("desktop-window-assistant")).toBeInTheDocument();
    expect(await screen.findByTestId("eve-live-iframe")).toHaveAttribute(
      "src",
      "https://pai.axiomid.app",
    );
    // Submitting Eve's chat without a BYOK key prompts the user with the Connect Free AI modal
    fireEvent.change(screen.getByTestId("mcp-assistant-input"), {
      target: { value: "Check Cloudflare & Pi Network MCP readiness" },
    });
    await act(async () => {
      fireEvent.submit(screen.getByTestId("mcp-assistant-form"));
    });
    expect(screen.getByTestId("connect-user-ai-panel")).toBeInTheDocument();

    // Axiom Reset & AI Terminal are removed from AuraOS desktop
    expect(screen.queryByRole("link", { name: "Axiom Reset" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "AI Terminal" })).not.toBeInTheDocument();

    // Click AI Camera icon -> opens Nano Banana AI Camera Studio without unmounting Eve
    const cameraLink = screen.getByRole("link", { name: "AI Camera" });
    expect(cameraLink).toHaveAttribute(
      "href",
      "https://camera.axiomid.app",
    );
    expect(screen.getByTestId("ai-camera-icon-svg")).toBeInTheDocument();
    fireEvent.click(cameraLink);
    expect(screen.getByTestId("desktop-window-camera")).toBeInTheDocument();
    expect(screen.getByTestId("eve-live-iframe")).toBeInTheDocument();
    expect(screen.getByTestId("ai-camera-studio")).toBeInTheDocument();

    // Click AI Trading icon -> opens live Bybit V5 /trade?embed=aura
    const tradingLink = screen.getByRole("link", { name: "AI Trading" });
    expect(tradingLink).toHaveAttribute("href", "/trade");
    expect(screen.getByTestId("ai-trading-icon-svg")).toBeInTheDocument();
    fireEvent.click(tradingLink);
    expect(screen.getByTestId("desktop-window-trading")).toBeInTheDocument();
    expect(await screen.findByTestId("live-app-iframe-trading")).toHaveAttribute(
      "src",
      "/trade?embed=aura",
    );

    // Click AI Agency icon -> opens live embeddable agency.axiomid.app?embed=aura
    const agencyLink = screen.getByRole("link", { name: "AI Agency" });
    expect(agencyLink).toHaveAttribute("href", "https://agency.axiomid.app/");
    expect(screen.getByTestId("ai-agency-icon-svg")).toBeInTheDocument();
    fireEvent.click(agencyLink);
    expect(screen.getByTestId("desktop-window-agency")).toBeInTheDocument();
    expect(await screen.findByTestId("live-app-iframe-agency")).toHaveAttribute(
      "src",
      "https://agency.axiomid.app/?embed=aura",
    );
  }, 15000);
});
