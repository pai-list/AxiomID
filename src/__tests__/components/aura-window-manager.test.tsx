/**
 * Tests for Aura OS unified macOS + Split-View Window Manager:
 * - AURA_APPS registry (4 native modals + 6 ?embed=aura iframe apps)
 * - Opening, minimizing (CSS hidden preserving iframe), restoring, maximizing, closing
 * - Split Left (50%) & Split Right (50%) side-by-side inside safe viewport (top-11 bottom-16)
 * - Transparent iframe overlay shield on unfocused windows
 * - Taskbar window pills synced with open & minimized windows
 * - useAuraEmbedMode (hiding duplicate navbars, AURA_LANG_CHANGE, AURA_OPEN_APP)
 */

import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { AURA_APPS, CORE_AURA_APP_IDS, buildAuraEmbedUrl } from "@/components/os/aura-apps";
import { AuraWindowProvider } from "@/components/os/AuraWindowProvider";
import { DesktopIcons } from "@/components/os/DesktopIcons";
import { DesktopTaskbar } from "@/components/os/DesktopTaskbar";
import { DesktopWindowManager } from "@/components/os/DesktopWindowManager";
import { SecurityCenter } from "@/components/os/SecurityCenter";
import { useAuraEmbedMode } from "@/hooks/useAuraEmbedMode";
import { useLanguage } from "@/app/context/language-context";
import { getTranslation } from "@/i18n";

jest.mock("@/app/context/language-context", () => ({
  useLanguage: jest.fn(),
}));

const mockSetLanguage = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  (useLanguage as jest.Mock).mockReturnValue({
    language: "en",
    setLanguage: mockSetLanguage,
    t: (key: string) => getTranslation("en", key),
    allConfigs: { en: {}, ar: {}, zh: {}, hi: {} },
  });
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ globalWorkspace: { attention: 96 } }),
  }) as unknown as typeof fetch;
});

function renderAuraDesktop() {
  return render(
    <AuraWindowProvider>
      <DesktopIcons labels={{ notes: "AI Notes", settings: "Settings" }} />
      <DesktopWindowManager />
      <DesktopTaskbar />
      <SecurityCenter />
    </AuraWindowProvider>,
  );
}

describe("AURA_APPS unified registry", () => {
  it("defines all 10 core desktop apps (3 native + 7 ?embed=aura iframes)", () => {
    expect(CORE_AURA_APP_IDS).toHaveLength(10);

    const nativeIds = CORE_AURA_APP_IDS.filter((id) => AURA_APPS[id].kind === "native");
    const iframeIds = CORE_AURA_APP_IDS.filter((id) => AURA_APPS[id].kind === "iframe");

    expect(nativeIds.sort()).toEqual(["camera", "notes", "subdomains"]);
    expect(iframeIds.sort()).toEqual([
      "agency",
      "gspace",
      "mcp",
      "settings",
      "skills",
      "stayx",
      "trading",
    ]);

    for (const id of iframeIds) {
      expect(AURA_APPS[id].embedUrl).toContain("embed=aura");
    }
  });

  it("appends ?embed=aura cleanly without duplicating it", () => {
    expect(buildAuraEmbedUrl("https://skills.axiomid.app")).toBe(
      "https://skills.axiomid.app?embed=aura",
    );
    expect(buildAuraEmbedUrl("/dashboard/settings")).toBe("/dashboard/settings?embed=aura");
    expect(buildAuraEmbedUrl("https://gspace.axiomid.app?tab=mesh")).toBe(
      "https://gspace.axiomid.app?tab=mesh&embed=aura",
    );
    expect(buildAuraEmbedUrl("https://skills.axiomid.app?embed=aura")).toBe(
      "https://skills.axiomid.app?embed=aura",
    );
  });
});

describe("AuraAppWindow — macOS traffic lights, Split View, safe bounds & taskbar sync", () => {
  it("opens iframe apps with ?embed=aura, minimizes via CSS hidden without unmounting, restores from taskbar, and closes cleanly", async () => {
    renderAuraDesktop();
    await act(async () => {
      await Promise.resolve();
    });

    // Initially shows "No active apps"
    expect(screen.getByText(/no active apps/i)).toBeInTheDocument();

    // Open PAI Skills -> opens in iframe with ?embed=aura inside top-11 bottom-16 safe stage
    fireEvent.click(screen.getByRole("link", { name: "PAI Skills" }));

    const stage = screen.getByTestId("aura-window-stage");
    expect(stage.className).toContain("top-11");
    expect(stage.className).toContain("bottom-[calc(4rem+env(safe-area-inset-bottom))]");

    const skillsWin = screen.getByTestId("desktop-window-skills");
    expect(skillsWin).toBeInTheDocument();
    expect(skillsWin).not.toHaveClass("hidden");

    const iframeBefore = await screen.findByTestId("live-app-iframe-skills");
    expect(iframeBefore).toHaveAttribute("src", "https://skills.axiomid.app?embed=aura");

    // Taskbar replaces "No active apps" with clickable window pill
    expect(screen.queryByText(/no active apps/i)).not.toBeInTheDocument();
    const pill = screen.getByTestId("taskbar-pill-skills");
    expect(pill).toHaveAttribute("aria-selected", "true");

    // Minimize via macOS yellow button -> CSS hidden WITHOUT unmounting iframe
    fireEvent.click(screen.getByTestId("window-minimize-btn"));
    expect(skillsWin).toHaveClass("hidden");
    expect(skillsWin).toHaveAttribute("data-window-minimized", "true");
    // Same iframe DOM node stays mounted
    expect(screen.getByTestId("live-app-iframe-skills")).toBe(iframeBefore);
    expect(pill).toHaveAttribute("data-minimized", "true");

    // Click taskbar pill -> restores window without remounting iframe
    fireEvent.click(pill);
    expect(skillsWin).not.toHaveClass("hidden");
    expect(skillsWin).toHaveAttribute("data-window-minimized", "false");
    expect(screen.getByTestId("live-app-iframe-skills")).toBe(iframeBefore);

    // Close via macOS red button -> unmounts window
    fireEvent.click(screen.getByTestId("window-close-btn-skills"));
    expect(screen.queryByTestId("desktop-window-skills")).not.toBeInTheDocument();
  });

  it("supports side-by-side Split Left / Split Right and renders transparent iframe overlay on unfocused window", async () => {
    renderAuraDesktop();
    await act(async () => {
      await Promise.resolve();
    });

    fireEvent.click(screen.getByRole("link", { name: "PAI Skills" }));
    fireEvent.click(screen.getByRole("link", { name: "Settings" }));

    const skillsWin = screen.getByTestId("desktop-window-skills");
    const settingsWin = screen.getByTestId("desktop-window-settings");

    // Settings iframe uses /dashboard/settings?embed=aura
    expect(await screen.findByTestId("live-app-iframe-settings")).toHaveAttribute(
      "src",
      "/dashboard/settings?embed=aura",
    );

    // Unfocused Skills iframe has transparent overlay shield; focused Settings does not
    expect(screen.getByTestId("iframe-shield-skills")).toBeInTheDocument();
    expect(screen.queryByTestId("iframe-shield-settings")).not.toBeInTheDocument();

    // Snap Skills Left (50%) and Settings Right (50%)
    fireEvent.click(screen.getByTestId("window-split-left-skills"));
    expect(skillsWin).toHaveAttribute("data-window-mode", "split-left");
    expect(skillsWin.className).toContain("w-[calc(50%-0.375rem)]");

    fireEvent.click(screen.getByTestId("window-split-right-settings"));
    expect(settingsWin).toHaveAttribute("data-window-mode", "split-right");
    expect(settingsWin.className).toContain("w-[calc(50%-0.375rem)]");

    // Cyber Ops pill stays at z-50 above z-30 window stage
    const cyberAside = screen.getByRole("complementary", { name: /cyber/i });
    expect(cyberAside.className).toContain("z-50");
  });

  it("renders mobile-first responsive classes on Springboard icon grid, taskbar, and full-screen safe-area windows", async () => {
    renderAuraDesktop();
    await act(async () => {
      await Promise.resolve();
    });

    // 4-column Springboard grid on mobile, desktop column-wrap on md+
    const iconGrid = screen.getByTestId("desktop-icon-grid");
    expect(iconGrid.className).toContain("grid-cols-4");
    expect(iconGrid.className).toContain("md:flex");

    // Taskbar fits mobile viewport without horizontal overflow
    const taskbarBar = screen.getByTestId("desktop-taskbar-bar");
    expect(taskbarBar.className).toContain("w-full");

    // Mobile windows expand full-screen inside safe area (< 768px)
    fireEvent.click(screen.getByRole("link", { name: "PAI Skills" }));
    const skillsWin = screen.getByTestId("desktop-window-skills");
    expect(skillsWin.className).toContain("max-md:!inset-0");
    expect(skillsWin.className).toContain("max-md:!w-full");
    expect(skillsWin.className).toContain("max-md:!h-full");
  });

  it("renders full-height Live View iframe with loading skeleton, isolates Edge Health per app, and suppresses desktop tooltips when a window is open", async () => {
    renderAuraDesktop();
    await act(async () => {
      await Promise.resolve();
    });

    // Tooltip exists before any window opens
    expect(screen.getByTestId("desktop-tooltip-skills")).toBeInTheDocument();

    // Open PAI Skills -> tooltip suppressed, full-height iframe + skeleton rendered
    fireEvent.click(screen.getByRole("link", { name: "PAI Skills" }));
    expect(screen.queryByTestId("desktop-tooltip-skills")).not.toBeInTheDocument();

    const iframe = await screen.findByTestId("live-app-iframe-skills");
    expect(iframe.className).toContain("w-full");
    expect(iframe.className).toContain("h-full");
    expect(iframe.className).toContain("flex-1");

    expect(screen.getByTestId("iframe-loading-skeleton-skills")).toBeInTheDocument();
    fireEvent.load(iframe);
    expect(screen.queryByTestId("iframe-loading-skeleton-skills")).not.toBeInTheDocument();

    // Probe Edge Health on PAI Skills
    fireEvent.click(screen.getByTestId("window-tab-health"));
    expect(screen.getByTestId("window-tab-health")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByTestId("window-tab-mcp")).toHaveAttribute("aria-selected", "false");
    await act(async () => {
      fireEvent.click(screen.getByTestId("run-health-probe-btn"));
    });
    expect(screen.getByTestId("edge-health-panel")).toHaveTextContent("/api/telemetry");

    // Open MCP Gateway -> its Edge Health panel is isolated (no stale probe results from PAI Skills)
    fireEvent.click(screen.getByRole("link", { name: "MCP Gateway" }));
    const mcpTabs = screen.getAllByTestId("window-tab-health");
    fireEvent.click(mcpTabs[mcpTabs.length - 1]);
    const panels = screen.getAllByTestId("edge-health-panel");
    expect(panels[panels.length - 1]).not.toHaveTextContent("/api/telemetry");
  });

  it("opens app in Aura OS when receiving AURA_OPEN_APP postMessage from trusted *.axiomid.app origin", async () => {
    renderAuraDesktop();
    await act(async () => {
      await Promise.resolve();
    });

    act(() => {
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: "https://gspace.axiomid.app",
          data: { type: "AURA_OPEN_APP", appId: "skills" },
        }),
      );
    });

    expect(screen.getByTestId("desktop-window-skills")).toBeInTheDocument();
    expect(await screen.findByTestId("live-app-iframe-skills")).toHaveAttribute(
      "src",
      "https://skills.axiomid.app?embed=aura",
    );
  });

  it("provides macOS Sequoia friendly UX: tile popover on green hover, corner resize handle, friendly launch splash, desktop running dot, and Dock Show Desktop / Quick Close", async () => {
    renderAuraDesktop();
    await act(async () => {
      await Promise.resolve();
    });

    // No running dot or Show Desktop button before any window opens
    expect(screen.queryByTestId("desktop-running-dot-skills")).not.toBeInTheDocument();
    expect(screen.queryByTestId("dock-minimize-all-btn")).not.toBeInTheDocument();

    // Click PAI Skills icon -> shows running dot + friendly launch splash + corner resize handle + bottom MCP status bar
    fireEvent.click(screen.getByRole("link", { name: "PAI Skills" }));
    expect(screen.getByTestId("desktop-running-dot-skills")).toBeInTheDocument();

    const splash = screen.getByTestId("iframe-loading-skeleton-skills");
    expect(splash).toHaveTextContent(/Opening/i);
    expect(splash).toHaveTextContent(/Open in New Tab/i);

    expect(screen.getByTestId("window-resize-handle-skills")).toBeInTheDocument();
    expect(screen.getByTestId("mcp-app-toolbar")).toBeInTheDocument();

    // Hover green maximize button -> opens macOS Tile Popover after 220ms delay and snaps window left
    const greenBtn = screen.getByTestId("window-maximize-btn");
    fireEvent.mouseEnter(greenBtn.parentElement!);
    const tileMenu = await screen.findByTestId("window-tile-menu-skills");
    expect(tileMenu).toBeInTheDocument();
    fireEvent.click(screen.getByRole("menuitem", { name: "Tile Left" }));
    expect(screen.getByTestId("desktop-window-skills")).toHaveAttribute("data-window-mode", "split-left");
    // Corner resize handle is hidden outside floating mode
    expect(screen.queryByTestId("window-resize-handle-skills")).not.toBeInTheDocument();

    // Open a second app and click Dock "Show Desktop" -> minimizes all open windows
    fireEvent.click(screen.getByRole("link", { name: "Settings" }));
    const minimizeAllBtn = screen.getByTestId("dock-minimize-all-btn");
    fireEvent.click(minimizeAllBtn);
    expect(screen.getByTestId("desktop-window-skills")).toHaveClass("hidden");
    expect(screen.getByTestId("desktop-window-settings")).toHaveClass("hidden");
    // Show Desktop button disappears when no window is visible
    expect(screen.queryByTestId("dock-minimize-all-btn")).not.toBeInTheDocument();

    // Close directly from Dock quick-close button -> unmounts window & removes desktop running dot
    fireEvent.click(screen.getByTestId("taskbar-close-skills"));
    expect(screen.queryByTestId("desktop-window-skills")).not.toBeInTheDocument();
    expect(screen.queryByTestId("desktop-running-dot-skills")).not.toBeInTheDocument();
  });
});

describe("useAuraEmbedMode", () => {
  function EmbedProbe() {
    const { isEmbedded, openAuraApp } = useAuraEmbedMode();
    return (
      <div>
        <span data-testid="embed-flag">{isEmbedded ? "embedded" : "standalone"}</span>
        <button type="button" onClick={() => openAuraApp("mcp")}>
          Open MCP
        </button>
      </div>
    );
  }

  it("syncs language on AURA_LANG_CHANGE postMessage from trusted origin", () => {
    render(<EmbedProbe />);
    act(() => {
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: "https://axiomid.app",
          data: { type: "AURA_LANG_CHANGE", lang: "ar" },
        }),
      );
    });
    expect(mockSetLanguage).toHaveBeenCalledWith("ar");
  });

  it("ignores AURA_LANG_CHANGE from untrusted origins", () => {
    render(<EmbedProbe />);
    act(() => {
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: "https://evil.example.com",
          data: { type: "AURA_LANG_CHANGE", lang: "zh" },
        }),
      );
    });
    expect(mockSetLanguage).not.toHaveBeenCalled();
  });
});
