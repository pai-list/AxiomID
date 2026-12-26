/**
 * Regression tests for AuraOS desktop icon INP optimizations:
 * - Target 1: svg[data-testid="aura-icon-svg-gspace"] > rect:nth-of-type(1)
 * - Target 2: svg[data-testid="pai-mcp-icon-svg"] > rect:nth-of-type(1)
 */

import fs from "node:fs";
import path from "node:path";
import React, { Profiler } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AiCameraStudioPanel } from "@/components/os/AiCameraStudioPanel";
import { AuraWindowProvider } from "@/components/os/AuraWindowProvider";
import { DesktopCanvas } from "@/components/os/DesktopCanvas";
import { DesktopIcons } from "@/components/os/DesktopIcons";
import { DesktopTaskbar } from "@/components/os/DesktopTaskbar";
import { DesktopWindowManager } from "@/components/os/DesktopWindowManager";
import { SecurityCenter } from "@/components/os/SecurityCenter";
import { StatusBar } from "@/components/os/StatusBar";
import { BUS_EVENTS, emit } from "@/components/os/agent-bus";
import { useLanguage } from "@/app/context/language-context";
import { getTranslation } from "@/i18n";

jest.mock("@/app/context/language-context", () => ({
  useLanguage: jest.fn(),
}));

describe("AuraOS Desktop INP Render Optimizations", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useLanguage as jest.Mock).mockReturnValue({
      language: "en",
      setLanguage: jest.fn(),
      t: (key: string) => getTranslation("en", key),
      allConfigs: { en: {}, ar: {}, zh: {}, hi: {} },
    });
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ globalWorkspace: { attention: 99, consciousness: "ACTIVE", activeAgents: 6 } }),
    }) as unknown as typeof fetch;
  });

  it("removes blur() filter animation from aura-macos-window-in in globals.css", () => {
    const css = fs.readFileSync(path.join(__dirname, "../../app/globals.css"), "utf-8");
    const match = css.match(/@keyframes\s+aura-macos-window-in\s*\{[\s\S]*?\n\}/);
    expect(match).not.toBeNull();
    expect(match![0]).not.toMatch(/filter\s*:\s*blur/i);
    expect(css).toContain("animation: aura-macos-window-in 160ms");
  });

  it("removes SVG drop-shadow filters and DesktopCanvas orb blur-3xl while adding CSS containment", () => {
    const { container } = render(
      <AuraWindowProvider>
        <DesktopCanvas />
        <DesktopIcons labels={{ gspace: "PAI Gspace", mcp: "MCP Gateway" }} />
        <DesktopWindowManager />
        <DesktopTaskbar />
        <SecurityCenter />
      </AuraWindowProvider>,
    );

    const gspaceIcon = screen.getByTestId("aura-icon-svg-gspace");
    const mcpIcon = screen.getByTestId("pai-mcp-icon-svg");
    expect(gspaceIcon.getAttribute("class") || "").not.toContain("drop-shadow-");
    expect(mcpIcon.getAttribute("class") || "").not.toContain("drop-shadow-");

    // Canvas container uses strict containment and ambient orbs avoid blur-3xl
    const canvasEl = container.querySelector("canvas[aria-hidden='true']");
    expect(canvasEl?.parentElement?.className).toContain("[contain:strict]");
    expect(canvasEl?.parentElement?.querySelector(".blur-3xl")).toBeNull();

    // Icon grid uses layout+style containment
    expect(screen.getByTestId("desktop-icon-grid").className).toContain("[contain:layout_style]");
  });

  it("avoids duplicate desktop icon testids, removes backdrop-blur-3xl, and isolates SecurityCenter / DesktopTaskbar commits", async () => {
    let securityCommits = 0;
    let taskbarCommits = 0;

    render(
      <AuraWindowProvider>
        <DesktopIcons labels={{ gspace: "PAI Gspace", mcp: "MCP Gateway" }} />
        <DesktopWindowManager />
        <Profiler
          id="taskbar"
          onRender={() => {
            taskbarCommits += 1;
          }}
        >
          <DesktopTaskbar />
        </Profiler>
        <Profiler
          id="security"
          onRender={() => {
            securityCommits += 1;
          }}
        >
          <SecurityCenter />
        </Profiler>
      </AuraWindowProvider>,
    );

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    // Click gspace icon rect
    const gspaceRect = screen
      .getByTestId("aura-icon-svg-gspace")
      .querySelector("rect");
    expect(gspaceRect).not.toBeNull();
    fireEvent.click(gspaceRect!);

    // Exactly 1 desktop-scoped gspace icon (iframe skeleton uses scope="preview")
    expect(screen.getAllByTestId("aura-icon-svg-gspace")).toHaveLength(1);

    const gspaceWindow = screen.getByTestId("desktop-window-gspace");
    expect(gspaceWindow.className).not.toContain("backdrop-blur-3xl");
    expect(gspaceWindow.className).toContain("[contain:layout_style_paint]");

    const securityCommitsAfterFirstOpen = securityCommits;
    const taskbarCommitsAfterFirstOpen = taskbarCommits;

    // Opening a 2nd window (mcp) must NOT re-render SecurityCenter (boolean summary stayed true/false)
    const mcpRect = screen.getByTestId("pai-mcp-icon-svg").querySelector("rect");
    expect(mcpRect).not.toBeNull();
    fireEvent.click(mcpRect!);

    expect(screen.getAllByTestId("pai-mcp-icon-svg")).toHaveLength(1);
    const mcpWindow = screen.getByTestId("desktop-window-mcp");
    expect(mcpWindow.className).not.toContain("backdrop-blur-3xl");
    expect(mcpWindow.className).toContain("[contain:layout_style_paint]");
    expect(securityCommits).toBe(securityCommitsAfterFirstOpen);

    // Emitting legacy BUS_EVENTS.windowState must NOT trigger a duplicate DesktopTaskbar commit inside AuraWindowProvider
    const beforeBusEmit = taskbarCommits;
    act(() => {
      emit(BUS_EVENTS.windowState, {
        openApps: ["gspace", "mcp"],
        activeApp: "mcp",
        minimizedApps: [],
      });
    });
    expect(taskbarCommits).toBe(beforeBusEmit);
    expect(taskbarCommitsAfterFirstOpen).toBeGreaterThan(0);
  });

  it("strips nested backdrop-blur inside AiCameraStudioPanel and stops mousedown focus churn on window-close-btn-camera", async () => {
    let windowManagerCommits = 0;

    render(
      <AuraWindowProvider>
        <DesktopIcons labels={{ camera: "AI Camera" }} />
        <Profiler
          id="window-manager"
          onRender={() => {
            windowManagerCommits += 1;
          }}
        >
          <DesktopWindowManager />
        </Profiler>
      </AuraWindowProvider>,
    );

    await act(async () => {
      await Promise.resolve();
    });

    fireEvent.click(screen.getByTestId("ai-camera-icon-svg"));

    const cameraStudio = screen.getByTestId("ai-camera-studio");
    expect(cameraStudio.className).toContain("[contain:layout_style]");
    expect(cameraStudio.querySelector("[class*='backdrop-blur-']")).toBeNull();
    expect(cameraStudio.className).not.toContain("backdrop-blur-");

    const closeBtn = screen.getByTestId("window-close-btn-camera");
    const commitsBeforeMouseDown = windowManagerCommits;

    // Pressing Close must NOT bubble mousedown to section onMouseDown -> focusWindow
    fireEvent.mouseDown(closeBtn);
    expect(windowManagerCommits).toBe(commitsBeforeMouseDown);

    // Clicking Close unmounts the camera window cleanly in a single batched update
    fireEvent.click(closeBtn);
    expect(screen.queryByTestId("desktop-window-camera")).not.toBeInTheDocument();
  });

  it("defers cross-origin iframe OOPIF mount until after first paint and uses text-shadow instead of CSS drop-shadow on icon labels", async () => {
    render(
      <AuraWindowProvider>
        <DesktopIcons labels={{ gspace: "PAI Gspace" }} />
        <DesktopWindowManager />
      </AuraWindowProvider>,
    );

    // Desktop icon labels use text-shadow instead of filter: drop-shadow(...)
    const gspaceTile = screen.getByTestId("desktop-icon-gspace");
    expect(gspaceTile.querySelector("[class*='drop-shadow-']")).toBeNull();
    expect(gspaceTile.innerHTML).toContain("[text-shadow:");

    // Clicking the ellipse inside gspace SVG paints window + splash immediately WITHOUT synchronous iframe mount
    const ellipse = screen
      .getByTestId("aura-icon-svg-gspace")
      .querySelector("ellipse");
    expect(ellipse).not.toBeNull();
    fireEvent.click(ellipse!);

    expect(screen.getByTestId("desktop-window-gspace")).toBeInTheDocument();
    expect(screen.getByTestId("iframe-loading-skeleton-gspace")).toBeInTheDocument();
    expect(screen.queryByTestId("live-app-iframe-gspace")).not.toBeInTheDocument();

    // Right after first paint (rAF -> macrotask), iframe mounts cleanly behind the splash
    const iframe = await screen.findByTestId("live-app-iframe-gspace");
    expect(iframe).toHaveAttribute("src", "https://gspace.axiomid.app?embed=aura");
  });

  it("defers camera-capture-btn drawImage & uses off-thread canvas.toBlob instead of synchronous toDataURL inside click", async () => {
    const drawImage = jest.fn();
    const toDataURL = jest.fn(() => "data:image/png;base64,SYNC_FALLBACK");
    const toBlob = jest.fn((cb: BlobCallback) => {
      cb(new Blob(["png"], { type: "image/png" }));
    });
    const createObjectURL = jest.fn(() => "blob:https://axiomid.app/mock-capture-1");
    const revokeObjectURL = jest.fn();

    const origPlay = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "play");
    const origGetCtx = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "getContext");
    const origToBlob = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "toBlob");
    const origToDataURL = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "toDataURL");
    const origMediaDevices = navigator.mediaDevices;
    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;

    Object.defineProperty(HTMLMediaElement.prototype, "play", {
      configurable: true,
      value: jest.fn().mockResolvedValue(undefined),
    });
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      configurable: true,
      value: () => ({ filter: "", translate: jest.fn(), scale: jest.fn(), drawImage }),
    });
    Object.defineProperty(HTMLCanvasElement.prototype, "toBlob", {
      configurable: true,
      value: toBlob,
    });
    Object.defineProperty(HTMLCanvasElement.prototype, "toDataURL", {
      configurable: true,
      value: toDataURL,
    });
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: jest.fn().mockResolvedValue({
          getTracks: () => [{ stop: jest.fn(), kind: "video" }],
        }),
      },
    });
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;

    try {
      const view = render(<AiCameraStudioPanel lang="en" />);
      await act(async () => {
        fireEvent.click(screen.getByTestId("camera-enable-btn"));
      });

      const captureBtn = screen.getByTestId("camera-capture-btn");
      fireEvent.click(captureBtn);

      // Click handler must NOT synchronously invoke drawImage, toBlob, or toDataURL
      expect(drawImage).not.toHaveBeenCalled();
      expect(toBlob).not.toHaveBeenCalled();
      expect(toDataURL).not.toHaveBeenCalled();
      expect(screen.getByTestId("camera-shutter-flash")).toBeInTheDocument();

      // After first paint (rAF -> macrotask), capture encodes via async toBlob (never synchronous toDataURL)
      await waitFor(() => {
        expect(screen.getByTestId("camera-gallery")).toHaveTextContent(
          "Nano Banana Captures (1)",
        );
      });
      expect(drawImage).toHaveBeenCalledTimes(1);
      expect(toBlob).toHaveBeenCalledTimes(1);
      expect(toDataURL).not.toHaveBeenCalled();
      expect(createObjectURL).toHaveBeenCalledTimes(1);

      // Unmount revokes created object URL (zero blob memory leak)
      view.unmount();
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:https://axiomid.app/mock-capture-1");
    } finally {
      if (origPlay) Object.defineProperty(HTMLMediaElement.prototype, "play", origPlay);
      if (origGetCtx) Object.defineProperty(HTMLCanvasElement.prototype, "getContext", origGetCtx);
      if (origToBlob) Object.defineProperty(HTMLCanvasElement.prototype, "toBlob", origToBlob);
      else delete (HTMLCanvasElement.prototype as unknown as Record<string, unknown>).toBlob;
      if (origToDataURL) Object.defineProperty(HTMLCanvasElement.prototype, "toDataURL", origToDataURL);
      Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: origMediaDevices });
      URL.createObjectURL = origCreateObjectURL;
      URL.revokeObjectURL = origRevokeObjectURL;
    }
  });

  it("defers live video CSS filter switch past first paint on camera-preset-golden-hour click, removes transition-[filter], and keeps vignette opacity-only", async () => {
    const origPlay = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "play");
    const origMediaDevices = navigator.mediaDevices;

    Object.defineProperty(HTMLMediaElement.prototype, "play", {
      configurable: true,
      value: jest.fn().mockResolvedValue(undefined),
    });
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: jest.fn().mockResolvedValue({
          getTracks: () => [{ stop: jest.fn(), kind: "video" }],
        }),
      },
    });

    try {
      render(<AiCameraStudioPanel lang="en" />);
      await act(async () => {
        fireEvent.click(screen.getByTestId("camera-enable-btn"));
      });

      const video = screen.getByTestId("ai-camera-video");
      const vignette = screen.getByTestId("camera-vignette-overlay");
      expect(video.className).not.toContain("transition-[filter]");
      expect(video.style.transform).toContain("translateZ(0)");
      expect(vignette.style.opacity).toBe("0.18");

      const initialFilter = video.style.filter;
      expect(initialFilter).not.toContain("hue-rotate(-8deg)");

      // Click the exact swatch span inside button[data-testid="camera-preset-golden-hour"]
      const goldenBtn = await screen.findByTestId("camera-preset-golden-hour");
      const goldenSwatch = goldenBtn.querySelector("span");
      expect(goldenSwatch).not.toBeNull();

      fireEvent.click(goldenSwatch!);

      // Frame 0: button selection updates immediately, while <video> filter has NOT yet triggered a synchronous pipeline rebuild
      expect(goldenBtn).toHaveAttribute("aria-pressed", "true");
      expect(video.style.filter).toBe(initialFilter);
      expect(vignette.style.opacity).toBe("0.22");

      // Post-paint (rAF -> macrotask): <video> receives golden-hour's CSS filter cleanly
      await waitFor(() => {
        expect(video.style.filter).toContain("hue-rotate(-8deg)");
      });

      // Toggling Original keeps intensity slider mounted (disabled) to avoid layout shift
      fireEvent.click(screen.getByTestId("camera-preset-original"));
      const slider = screen.getByTestId("camera-intensity-slider");
      expect(slider).toBeDisabled();
      expect(vignette.style.opacity).toBe("0");

      fireEvent.click(goldenSwatch!);
      expect(slider).not.toBeDisabled();
    } finally {
      if (origPlay) Object.defineProperty(HTMLMediaElement.prototype, "play", origPlay);
      Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: origMediaDevices });
    }
  });

  it("defers camera studio & permissions query past Frame 0 when clicking ai-camera-icon-svg path[1] and strips backdrop-blur from desktop chrome", async () => {
    const origPermissions = navigator.permissions;
    const origMediaDevices = navigator.mediaDevices;
    const permQuery = jest.fn().mockResolvedValue({ state: "prompt", onchange: null });
    Object.defineProperty(navigator, "permissions", {
      configurable: true,
      value: { query: permQuery },
    });
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: jest.fn() },
    });

    try {
      const { container } = render(
        <AuraWindowProvider>
          <StatusBar />
          <DesktopIcons labels={{ camera: "AI Camera" }} />
          <DesktopWindowManager />
          <DesktopTaskbar />
          <SecurityCenter />
        </AuraWindowProvider>,
      );

      // Persistent desktop chrome layers must NOT use backdrop-blur- (avoids compositor readback stalls)
      expect(screen.getByTestId("desktop-filter-strip").className).not.toContain("backdrop-blur-");
      expect(screen.getByTestId("desktop-taskbar-bar").className).not.toContain("backdrop-blur-");
      const statusBarSurface = container.querySelector("header[role='banner'] > div");
      expect(statusBarSurface).not.toBeNull();
      expect(statusBarSurface!.className).not.toContain("backdrop-blur-");
      const securityBtn = screen.getByRole("button", { name: "AuraOS Cyber Defense & Notifications" });
      expect(securityBtn.className).not.toContain("backdrop-blur-");

      // Click the exact target: svg[data-testid="ai-camera-icon-svg"] > path:nth-of-type(2)
      const cameraPaths = screen.getByTestId("ai-camera-icon-svg").querySelectorAll("path");
      expect(cameraPaths.length).toBeGreaterThanOrEqual(2);
      fireEvent.click(cameraPaths[1]);

      // Frame 0: window + viewfinder + skeleton mount immediately; heavy preset strip, gallery, and permissions probe are deferred
      expect(screen.getByTestId("desktop-window-camera")).toBeInTheDocument();
      expect(screen.getByTestId("ai-camera-studio")).toBeInTheDocument();
      expect(screen.getByTestId("camera-enable-btn")).toBeInTheDocument();
      expect(screen.getByTestId("camera-studio-skeleton")).toBeInTheDocument();
      expect(screen.queryByTestId("camera-preset-golden-hour")).not.toBeInTheDocument();
      expect(screen.queryByTestId("camera-gallery")).not.toBeInTheDocument();
      expect(permQuery).not.toHaveBeenCalled();

      // Post-paint (rAF -> macrotask): studio mounts cleanly and permissions probe executes once
      expect(await screen.findByTestId("camera-preset-golden-hour")).toBeInTheDocument();
      expect(screen.getByTestId("camera-gallery")).toBeInTheDocument();
      expect(screen.queryByTestId("camera-studio-skeleton")).not.toBeInTheDocument();
      await waitFor(() => {
        expect(permQuery).toHaveBeenCalledTimes(1);
      });
    } finally {
      Object.defineProperty(navigator, "permissions", {
        configurable: true,
        value: origPermissions,
      });
      Object.defineProperty(navigator, "mediaDevices", {
        configurable: true,
        value: origMediaDevices,
      });
    }
  });

  it("defers PAI Agent eve-live-iframe past Frame 0 when clicking pai-agent-icon-svg rect and avoids icon bounce churn", async () => {
    const { container } = render(
      <AuraWindowProvider>
        <DesktopIcons labels={{ assistant: "PAI Agent" }} />
        <DesktopWindowManager />
      </AuraWindowProvider>,
    );

    const agentRect = screen
      .getByTestId("pai-agent-icon-svg")
      .querySelector("rect");
    expect(agentRect).not.toBeNull();
    fireEvent.click(agentRect!);

    // Frame 0: window chrome + banner + form + skeleton paint immediately WITHOUT synchronous iframe OOPIF mount
    expect(screen.getByTestId("desktop-window-assistant")).toBeInTheDocument();
    expect(screen.getByTestId("eve-user-ai-banner")).toBeInTheDocument();
    expect(screen.getByTestId("mcp-assistant-form")).toBeInTheDocument();
    expect(screen.getByTestId("eve-iframe-loading-skeleton")).toBeInTheDocument();
    expect(screen.queryByTestId("eve-live-iframe")).not.toBeInTheDocument();
    expect(container.querySelector(".aura-macos-icon-bounce")).toBeNull();

    // Post-paint (rAF -> macrotask): iframe mounts cleanly behind the skeleton
    const iframe = await screen.findByTestId("eve-live-iframe");
    expect(iframe).toHaveAttribute("src", "https://pai.axiomid.app");

    // Once loaded, loading skeleton unmounts cleanly
    fireEvent.load(iframe);
    expect(screen.queryByTestId("eve-iframe-loading-skeleton")).not.toBeInTheDocument();
  });
});
