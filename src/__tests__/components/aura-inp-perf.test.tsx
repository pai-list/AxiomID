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
import { FontLoader } from "@/components/FontLoader";
import { BUS_EVENTS, emit } from "@/components/os/agent-bus";
import { WALLPAPERS } from "@/lib/wallpapers";
import { useLanguage } from "@/app/context/language-context";
import { getTranslation } from "@/i18n";
import { toast } from "sonner";

jest.mock("sonner", () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
  },
}));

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

  it("keeps aura-macos-window-in opacity-only (no blur or scale) and delays aura-loading-shimmer past Frame 0", () => {
    const css = fs.readFileSync(path.join(__dirname, "../../app/globals.css"), "utf-8");
    const match = css.match(/@keyframes\s+aura-macos-window-in\s*\{[\s\S]*?\n\}/);
    expect(match).not.toBeNull();
    expect(match![0]).not.toMatch(/filter\s*:\s*blur/i);
    expect(match![0]).not.toMatch(/\bscale\s*:/i);
    expect(css).toContain("animation: aura-macos-window-in 160ms");
    expect(css).toMatch(/\.aura-loading-shimmer\s*\{[^}]*180ms\s+infinite/);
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

  it("disables PostHog rrweb session recording, dead-clicks, heatmaps, and Sentry replay config in instrumentation-client.ts", () => {
    const source = fs.readFileSync(
      path.join(__dirname, "../../instrumentation-client.ts"),
      "utf-8",
    );
    expect(source).toContain("autocapture: false");
    expect(source).toContain("rageclick: false");
    expect(source).toContain("disable_session_recording: true");
    expect(source).toContain("capture_dead_clicks: false");
    expect(source).toContain("capture_heatmaps: false");
    expect(source).toContain("disable_surveys: true");
    expect(source).toContain("disable_conversations: true");
    expect(source).toContain("disable_product_tours: true");
    expect(source).not.toContain("replaysSessionSampleRate");
    expect(source).not.toContain("replaysOnErrorSampleRate");
    expect(source).toContain(
      "export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;",
    );
  });

  it("isolates CameraFiltersStudio, defers localStorage.setItem on ★ pin, preserves all 24 mounted chips across category tabs, and adds ph-no-capture", async () => {
    const origGetItem = Storage.prototype.getItem;
    const origSetItem = Storage.prototype.setItem;
    const origPermissions = navigator.permissions;
    const origMediaDevices = navigator.mediaDevices;
    const setItemSpy = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {});
    const getItemSpy = jest.spyOn(Storage.prototype, "getItem").mockReturnValue(null);

    Object.defineProperty(navigator, "permissions", {
      configurable: true,
      value: { query: jest.fn().mockResolvedValue({ state: "prompt", onchange: null }) },
    });
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: jest.fn() },
    });

    let viewfinderMutations = 0;
    let galleryMutations = 0;
    let observer: MutationObserver | null = null;

    try {
      const { container, unmount } = render(
        <AuraWindowProvider>
          <DesktopCanvas />
          <AiCameraStudioPanel lang="en" />
        </AuraWindowProvider>,
      );

      // Defense-in-depth ph-no-capture on DesktopCanvas root & AiCameraStudioPanel root
      const canvasEl = container.querySelector("canvas[aria-hidden='true']");
      expect(canvasEl?.parentElement?.className).toContain("ph-no-capture");
      const studioRoot = screen.getByTestId("ai-camera-studio");
      expect(studioRoot.className).toContain("ph-no-capture");

      // Wait for post-paint studioReady mount & permissions probe to settle
      expect(await screen.findByTestId("camera-filters-studio")).toBeInTheDocument();
      await waitFor(() => {
        expect(screen.getByTestId("camera-permission-status")).toHaveTextContent(
          "Permission Prompt Ready",
        );
      });

      const viewfinderEl = studioRoot.querySelector(":scope > div:first-of-type")!;
      const galleryEl = screen.getByTestId("camera-gallery");
      observer = new MutationObserver((records) => {
        for (const rec of records) {
          if (viewfinderEl.contains(rec.target)) viewfinderMutations += 1;
          if (galleryEl.contains(rec.target)) galleryMutations += 1;
        }
      });
      observer.observe(viewfinderEl, { attributes: true, childList: true, subtree: true });
      observer.observe(galleryEl, { attributes: true, childList: true, subtree: true });

      // Capture exact DOM node references for all 24 preset chips before switching tabs
      const allPresetButtons = Array.from(
        screen
          .getByTestId("camera-filters-studio")
          .querySelectorAll('button[data-testid^="camera-preset-"]:not([data-testid^="camera-preset-pin-"])'),
      );
      expect(allPresetButtons).toHaveLength(24);
      const originalBtnRef = screen.getByTestId("camera-preset-original");
      const tealOrangeBtnRef = screen.getByTestId("camera-preset-teal-orange");

      // Click ★ Pin on "original" (button:nth-of-type(2) inside chip)
      const originalChipPin = screen.getByTestId("camera-preset-pin-original");
      expect(originalChipPin.parentElement?.querySelector("button:nth-of-type(2)")).toBe(
        originalChipPin,
      );
      setItemSpy.mockClear();
      fireEvent.click(originalChipPin);

      // State updates immediately inside CameraFiltersStudio without mutating viewfinder or gallery
      expect(screen.getByTestId("camera-filter-cat-favorites")).toHaveTextContent("Pinned (3)");
      // Synchronous localStorage.setItem must NOT run inside click frame
      expect(setItemSpy).not.toHaveBeenCalled();

      // Persistence flushes asynchronously on the next macrotask
      await waitFor(() => {
        expect(setItemSpy).toHaveBeenCalledWith(
          "aura.camera.favorites",
          JSON.stringify(["nano-banana", "cyber-aura", "original"]),
        );
      });

      // Switch to "Cinematic" tab — all 24 chips remain mounted in DOM
      const cinemaTab = screen.getByTestId("camera-filter-cat-cinema");
      fireEvent.click(cinemaTab);
      expect(cinemaTab).toHaveAttribute("aria-selected", "true");

      const cinemaPresetButtons = Array.from(
        screen
          .getByTestId("camera-filters-studio")
          .querySelectorAll('button[data-testid^="camera-preset-"]:not([data-testid^="camera-preset-pin-"])'),
      );
      expect(cinemaPresetButtons).toHaveLength(24);
      expect(originalBtnRef.parentElement).toHaveAttribute("hidden");
      expect(originalBtnRef.parentElement?.className).toContain("hidden");
      expect(tealOrangeBtnRef.parentElement).not.toHaveAttribute("hidden");

      // Switch back to "All" — exact same DOM button node instances are reused (no destroy/recreate)
      fireEvent.click(screen.getByTestId("camera-filter-cat-all"));
      expect(screen.getByTestId("camera-preset-original")).toBe(originalBtnRef);
      expect(screen.getByTestId("camera-preset-teal-orange")).toBe(tealOrangeBtnRef);
      expect(originalBtnRef.parentElement).not.toHaveAttribute("hidden");

      // Unpin all favorites and open Pinned tab -> empty message renders while keeping all 24 chips mounted hidden
      fireEvent.click(screen.getByTestId("camera-preset-pin-nano-banana"));
      fireEvent.click(screen.getByTestId("camera-preset-pin-cyber-aura"));
      fireEvent.click(screen.getByTestId("camera-preset-pin-original"));
      fireEvent.click(screen.getByTestId("camera-filter-cat-favorites"));
      expect(screen.getByTestId("camera-filter-cat-favorites")).toHaveTextContent("Pinned (0)");
      expect(
        screen.getByText("Tap ★ on any filter to pin your favorites here."),
      ).toBeInTheDocument();
      expect(originalBtnRef.parentElement).toHaveAttribute("hidden");

      // Drain any queued MutationObserver records and verify zero mutations outside CameraFiltersStudio
      const trailing = observer.takeRecords();
      for (const rec of trailing) {
        if (viewfinderEl.contains(rec.target)) viewfinderMutations += 1;
        if (galleryEl.contains(rec.target)) galleryMutations += 1;
      }
      expect(viewfinderMutations).toBe(0);
      expect(galleryMutations).toBe(0);

      // Pinning and immediately unmounting flushes the pending favorites write cleanly
      setItemSpy.mockClear();
      fireEvent.click(screen.getByTestId("camera-preset-pin-original"));
      expect(setItemSpy).not.toHaveBeenCalled();
      unmount();
      expect(setItemSpy).toHaveBeenCalledWith(
        "aura.camera.favorites",
        JSON.stringify(["original"]),
      );
    } finally {
      observer?.disconnect();
      setItemSpy.mockRestore();
      getItemSpy.mockRestore();
      Storage.prototype.getItem = origGetItem;
      Storage.prototype.setItem = origSetItem;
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

  it("progressively mounts SubdomainsExplorerPanel (6 cards on Frame 0, 26 post-paint), defers pin writes, and preserves DOM nodes on Back", async () => {
    const origGetItem = Storage.prototype.getItem;
    const origSetItem = Storage.prototype.setItem;
    const setItemSpy = jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {});
    const getItemSpy = jest.spyOn(Storage.prototype, "getItem").mockReturnValue(null);

    try {
      render(
        <AuraWindowProvider>
          <DesktopIcons labels={{ subdomains: "Subdomains" }} />
          <DesktopWindowManager />
          <DesktopTaskbar />
        </AuraWindowProvider>,
      );

      expect(screen.getByTestId("desktop-taskbar-bar").className).toContain("[contain:layout_style]");

      const subdomainsRect = screen
        .getByTestId("aura-icon-svg-subdomains")
        .querySelector("rect");
      expect(subdomainsRect).not.toBeNull();
      fireEvent.click(subdomainsRect!);

      // Frame 0: window chrome with ph-no-capture + search + exactly 6 above-the-fold cards
      const winEl = screen.getByTestId("desktop-window-subdomains");
      expect(winEl.className).toContain("ph-no-capture");
      expect(screen.getByTestId("subdomains-search-input")).toBeInTheDocument();

      const frame0Cards = Array.from(
        winEl.querySelectorAll('[data-testid^="subdomain-card-"]'),
      );
      expect(frame0Cards).toHaveLength(6);
      for (const card of frame0Cards) {
        expect(card.className).toContain("[content-visibility:auto]");
        expect(card.className).toContain("[contain:layout_style_paint]");
      }

      // Post-paint (rAF -> macrotask): all 26 cards mount cleanly
      await waitFor(() => {
        expect(winEl.querySelectorAll('[data-testid^="subdomain-card-"]')).toHaveLength(26);
      });

      // Defer pin persistence off the click frame (default 4 pinned -> unpin eve -> Pinned (3))
      expect(screen.getByTestId("subdomains-pinned-toggle")).toHaveTextContent("Pinned (4)");
      setItemSpy.mockClear();
      fireEvent.click(screen.getByTestId("pin-subdomain-eve"));
      expect(screen.getByTestId("subdomains-pinned-toggle")).toHaveTextContent("Pinned (3)");
      expect(setItemSpy).not.toHaveBeenCalled();
      await waitFor(() => {
        expect(setItemSpy).toHaveBeenCalledWith(
          "aura.pinned.subdomains",
          JSON.stringify(["gspace", "skills", "mcp"]),
        );
      });

      // Previewing a subdomain hides directory without unmounting; Back reuses exact DOM nodes
      const tradeCardRef = screen.getByTestId("subdomain-card-trade");
      const directoryEl = screen.getByTestId("subdomains-directory");
      fireEvent.click(screen.getByTestId("open-subdomain-live-trade"));
      expect(directoryEl.parentElement).toHaveAttribute("hidden");
      expect(screen.getByTestId("subdomain-live-view-trade")).toBeInTheDocument();

      fireEvent.click(screen.getByTestId("subdomain-back-btn"));
      expect(directoryEl.parentElement).not.toHaveAttribute("hidden");
      expect(screen.getByTestId("subdomain-card-trade")).toBe(tradeCardRef);
      expect(winEl.querySelectorAll('[data-testid^="subdomain-card-"]')).toHaveLength(26);
    } finally {
      setItemSpy.mockRestore();
      getItemSpy.mockRestore();
      Storage.prototype.getItem = origGetItem;
      Storage.prototype.setItem = origSetItem;
    }
  });

  it("defers desktop tooltip restoration on window-close-btn-agency click and uses flat splash on ai-agency-icon-svg open", async () => {
    render(
      <AuraWindowProvider>
        <DesktopCanvas />
        <DesktopIcons labels={{ agency: "AI Agency", skills: "PAI Skills" }} />
        <DesktopWindowManager />
        <DesktopTaskbar />
      </AuraWindowProvider>,
    );

    // Tooltips exist before opening any window
    expect(screen.getByTestId("desktop-tooltip-agency")).toBeInTheDocument();
    expect(screen.getByTestId("desktop-tooltip-skills")).toBeInTheDocument();

    // Open via exact target: svg[data-testid="ai-agency-icon-svg"] > rect:nth-of-type(1)
    const agencyRect = screen
      .getByTestId("ai-agency-icon-svg")
      .querySelector("rect");
    expect(agencyRect).not.toBeNull();
    fireEvent.click(agencyRect!);

    // Frame 0: solid splash (no vertical gradient orb), deferred iframe, synchronous tooltip suppression
    expect(screen.getByTestId("desktop-window-agency")).toBeInTheDocument();
    const splash = screen.getByTestId("iframe-loading-skeleton-agency");
    expect(splash.className).toContain("bg-[#090d18]");
    expect(splash.className).not.toContain("bg-gradient-to-b");
    expect(screen.queryByTestId("live-app-iframe-agency")).not.toBeInTheDocument();
    expect(screen.queryByTestId("desktop-tooltip-agency")).not.toBeInTheDocument();
    expect(screen.queryByTestId("desktop-tooltip-skills")).not.toBeInTheDocument();

    // Post-paint: iframe mounts cleanly
    const iframe = await screen.findByTestId("live-app-iframe-agency");
    expect(iframe.getAttribute("src")).toContain("agency.axiomid.app");

    // Close via exact target: button[data-testid="window-close-btn-agency"] > svg
    const closeSvg = screen
      .getByTestId("window-close-btn-agency")
      .querySelector("svg");
    expect(closeSvg).not.toBeNull();
    fireEvent.click(closeSvg!);

    // Frame 0: window unmounts immediately, while 12 tooltips stay deferred off the click frame
    expect(screen.queryByTestId("desktop-window-agency")).not.toBeInTheDocument();
    expect(screen.queryByTestId("desktop-tooltip-agency")).not.toBeInTheDocument();
    expect(screen.queryByTestId("desktop-tooltip-skills")).not.toBeInTheDocument();

    // Post-paint: tooltips restore cleanly
    expect(await screen.findByTestId("desktop-tooltip-agency")).toBeInTheDocument();
    expect(screen.getByTestId("desktop-tooltip-skills")).toBeInTheDocument();
  });

  it("batches starfield draw calls in drawAurora and drawDeepSpace", () => {
    const countFills = (wallpaperId: string) => {
      let fills = 0;
      const noopGrad = { addColorStop: () => {} };
      const ctx = new Proxy({ fillStyle: "", globalAlpha: 1 } as Record<string, unknown>, {
        get: (target, k) => {
          if (k === "createLinearGradient" || k === "createRadialGradient") {
            return () => noopGrad;
          }
          if (k === "fill") {
            return () => {
              fills += 1;
            };
          }
          if (!(k in target)) target[k as string] = () => {};
          return target[k];
        },
        set: (target, k, v) => {
          target[k as string] = v;
          return true;
        },
      }) as unknown as CanvasRenderingContext2D;
      const wp = WALLPAPERS.find((w) => w.id === wallpaperId);
      expect(wp).toBeDefined();
      wp!.draw(ctx, 720, 450, 1.5, 42);
      return fills;
    };

    expect(countFills("aurora")).toBeLessThanOrEqual(12);
    expect(countFills("deep-space")).toBeLessThanOrEqual(8);
  });

  it("defers run-all-teams-btn work past Frame 0, coordinates aura:surface-active, avoids heavy shadows/blur, and defers FontLoader to idle", async () => {
    const surfaceEvents: Array<{ id?: string; active?: boolean; opaque?: boolean }> = [];
    const onSurfaceActive = (event: Event) => {
      surfaceEvents.push(
        (event as CustomEvent<{ id?: string; active?: boolean; opaque?: boolean }>).detail,
      );
    };
    window.addEventListener("aura:surface-active", onSurfaceActive);

    const fetchMock = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/llms.txt" || url === "/agentic.txt") {
        return new Response("ok", { status: 200 });
      }
      if (url === "/" && init?.method === "HEAD") {
        return new Response(null, {
          status: 200,
          headers: {
            "strict-transport-security": "max-age=63072000",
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
        return new Response(JSON.stringify({ name: "hub", mcpServers: { pai: {} }, tools: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url === "/api/telemetry") {
        return new Response(
          JSON.stringify({ globalWorkspace: { attention: 95, consciousness: "ACTIVE", activeAgents: 4 }, skills: [] }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.startsWith("/api/trade/market")) {
        return new Response(
          JSON.stringify({ tickers: [{ symbol: "BTCUSDT", lastPrice: "95000" }], warnings: [] }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url === "/api/health") {
        return new Response(
          JSON.stringify({ status: "healthy", services: [{ name: "DB", status: "ONLINE", latencyMs: 12 }] }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url === "/api/healthz") {
        return new Response(JSON.stringify({ status: "ok" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const getItemSpy = jest.spyOn(Storage.prototype, "getItem").mockReturnValue(null);
    const origRIC = (window as Window & { requestIdleCallback?: unknown }).requestIdleCallback;
    const origCIC = (window as Window & { cancelIdleCallback?: unknown }).cancelIdleCallback;
    let idleCb: (() => void) | null = null;
    (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback =
      (cb: () => void) => {
        idleCb = cb;
        return 42;
      };
    (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback = jest.fn();

    try {
      // Root layout Toaster must avoid backdropFilter blur readbacks
      const layoutSource = fs.readFileSync(
        path.join(__dirname, "../../app/layout.tsx"),
        "utf-8",
      );
      expect(layoutSource).not.toContain('backdropFilter: "blur(');

      render(
        <AuraWindowProvider>
          <FontLoader />
          <DesktopCanvas />
          <SecurityCenter />
        </AuraWindowProvider>,
      );

      // FontLoader must NOT execute fetch() synchronously on mount
      expect(fetchMock).not.toHaveBeenCalled();

      // Open Cyber Defense Center dialog
      const toggleBtn = screen.getByRole("button", { name: "AuraOS Cyber Defense & Notifications" });
      fireEvent.click(toggleBtn);
      expect(surfaceEvents).toContainEqual({ id: "security-center", active: true });

      const dialog = screen.getByRole("dialog", { name: "AuraOS Cyber Defense Center" });
      expect(dialog.className).toContain("ph-no-capture");
      expect(dialog.className).toContain("[contain:layout_style_paint]");
      expect(dialog.className).not.toContain("shadow-[0_0_50px_");
      expect(toggleBtn.className).not.toContain("shadow-[0_0_24px_");

      // Click run-all-teams-btn — Frame 0 updates button state ONLY with 0 sync fetches and 0 sync localStorage scans
      const runAllBtn = screen.getByTestId("run-all-teams-btn");
      expect(runAllBtn.className).toContain("focus-visible:ring-2");
      fetchMock.mockClear();
      getItemSpy.mockClear();

      fireEvent.click(runAllBtn);

      expect(runAllBtn).toBeDisabled();
      expect(runAllBtn).toHaveTextContent("Probing live endpoints...");
      expect(runAllBtn.querySelector("svg")?.getAttribute("class") || "").not.toContain("animate-pulse");
      expect(fetchMock).not.toHaveBeenCalled();
      expect(getItemSpy).not.toHaveBeenCalled();

      // Post-paint: all 17 checks finish, probe rows use content-visibility containment, and toast fires cleanly
      expect(await screen.findByText(/Live Audit Results \(17\)/)).toBeInTheDocument();
      const rows = dialog.querySelectorAll("ul li");
      expect(rows.length).toBeGreaterThanOrEqual(17);
      expect(rows[0].className).toContain("[content-visibility:auto]");
      expect(rows[0].className).toContain("[contain:layout_style_paint]");
      await waitFor(() => {
        expect(toast.success).toHaveBeenCalledTimes(1);
      });

      // Closing dialog notifies DesktopCanvas via aura:surface-active
      fireEvent.click(screen.getByRole("button", { name: "Close Cyber Defense Center" }));
      expect(surfaceEvents).toContainEqual({ id: "security-center", active: false });

      // Triggering idle callback injects native <link rel="stylesheet"> tags without JS fetch()
      fetchMock.mockClear();
      expect(idleCb).not.toBeNull();
      act(() => {
        idleCb!();
      });
      expect(fetchMock).not.toHaveBeenCalled();
      expect(document.head.querySelectorAll('link[rel="stylesheet"][data-font-family]').length).toBeGreaterThanOrEqual(2);
    } finally {
      window.removeEventListener("aura:surface-active", onSurfaceActive);
      getItemSpy.mockRestore();
      document.head.querySelectorAll('link[data-font-family]').forEach((el) => el.remove());
      if (origRIC !== undefined) {
        (window as Window & { requestIdleCallback?: unknown }).requestIdleCallback = origRIC;
      } else {
        delete (window as Window & { requestIdleCallback?: unknown }).requestIdleCallback;
      }
      if (origCIC !== undefined) {
        (window as Window & { cancelIdleCallback?: unknown }).cancelIdleCallback = origCIC;
      } else {
        delete (window as Window & { cancelIdleCallback?: unknown }).cancelIdleCallback;
      }
    }
  });

  it("switches language to Hindi via lang-btn-hi without writing unused root CSS vars or re-rendering AuraWindowProvider/hidden shells", () => {
    const { LanguageProvider: RealLanguageProvider, useLanguage: realUseLanguage } =
      jest.requireActual<typeof import("@/app/context/language-context")>(
        "@/app/context/language-context",
      );
    const useLanguageMock = useLanguage as jest.Mock;
    const origImpl = useLanguageMock.getMockImplementation();

    // Temporarily delegate the mocked hook to the real context inside this test
    useLanguageMock.mockImplementation(() => realUseLanguage());

    const { default: SovereignSplash } = jest.requireActual<
      typeof import("@/components/pwa/SovereignSplash")
    >("@/components/pwa/SovereignSplash");
    const { default: InstallPWA } = jest.requireActual<
      typeof import("@/components/pwa/InstallPWA")
    >("@/components/pwa/InstallPWA");

    let canvasCommits = 0;
    let splashCommits = 0;
    let installCommits = 0;

    sessionStorage.setItem("axiom_splash_shown", "true");
    document.cookie = "axiomid-language=; max-age=0; path=/";
    window.localStorage.clear();
    document.documentElement.dir = "ltr";
    document.documentElement.lang = "en-US";
    document.documentElement.removeAttribute("data-language");
    document.documentElement.style.removeProperty("--font-family");
    document.documentElement.style.removeProperty("--line-height-normal");

    try {
      render(
        <RealLanguageProvider defaultLanguage="en">
          <Profiler
            id="splash"
            onRender={() => {
              splashCommits += 1;
            }}
          >
            <SovereignSplash />
          </Profiler>
          <Profiler
            id="install"
            onRender={() => {
              installCommits += 1;
            }}
          >
            <InstallPWA />
          </Profiler>
          <AuraWindowProvider>
            <Profiler
              id="canvas"
              onRender={() => {
                canvasCommits += 1;
              }}
            >
              <DesktopCanvas />
            </Profiler>
            <StatusBar />
            <DesktopIcons labels={{ gspace: "PAI Gspace" }} />
          </AuraWindowProvider>
        </RealLanguageProvider>,
      );

      const hiBtn = screen.getByTestId("lang-btn-hi");
      expect(hiBtn.className).toContain("transition-colors");
      expect(hiBtn.className).not.toContain("transition-all");

      const statusBarInner = screen.getByRole("banner").querySelector("div");
      expect(statusBarInner?.className).toContain("[contain:layout_style]");

      const gspaceTile = screen.getByTestId("desktop-icon-gspace");
      expect(gspaceTile.className).toContain("[contain:layout_style]");
      expect(gspaceTile.className).not.toContain("[contain:layout_style_paint]");
      expect(screen.getByTestId("desktop-tooltip-gspace").className).toContain(
        "[contain:layout_style_paint]",
      );

      const canvasBefore = canvasCommits;
      const splashBefore = splashCommits;
      const installBefore = installCommits;

      act(() => {
        fireEvent.click(hiBtn);
      });

      expect(hiBtn).toHaveAttribute("aria-pressed", "true");
      expect(document.documentElement.lang).toBe("hi-IN");
      expect(document.documentElement.dir).toBe("ltr");
      expect(document.documentElement.getAttribute("data-language")).toBe("hi");
      expect(document.documentElement.style.getPropertyValue("--font-family")).toBe("");
      expect(document.documentElement.style.getPropertyValue("--line-height-normal")).toBe("");

      // Switch en -> hi -> ar -> en (via agent event) -> hi again (verifies zero stale optimistic state)
      act(() => {
        fireEvent.click(screen.getByTestId("lang-btn-ar"));
      });
      expect(document.documentElement.dir).toBe("rtl");
      expect(document.documentElement.lang).toBe("ar-SA");

      act(() => {
        window.dispatchEvent(
          new CustomEvent("axiomid:agent-set-language", {
            detail: { language: "en", source: "agent" },
          }),
        );
      });
      expect(screen.getByTestId("lang-btn-en")).toHaveAttribute("aria-pressed", "true");
      expect(hiBtn).toHaveAttribute("aria-pressed", "false");

      act(() => {
        fireEvent.click(hiBtn);
      });
      expect(hiBtn).toHaveAttribute("aria-pressed", "true");
      expect(document.documentElement.dir).toBe("ltr");
      expect(document.documentElement.lang).toBe("hi-IN");

      expect(canvasCommits).toBe(canvasBefore);
      expect(splashCommits).toBe(splashBefore);
      expect(installCommits).toBe(installBefore);
    } finally {
      if (origImpl) {
        useLanguageMock.mockImplementation(origImpl);
      } else {
        useLanguageMock.mockReset();
      }
      sessionStorage.clear();
      document.cookie = "axiomid-language=; max-age=0; path=/";
      document.documentElement.removeAttribute("data-language");
    }
  });

  it("defers address-bar Open in New Tab window.open past Frame 0 paint without re-rendering AuraOS chrome", async () => {
    const openSpy = jest.spyOn(window, "open").mockImplementation(() => null);
    let windowManagerCommits = 0;
    let taskbarCommits = 0;
    let securityCommits = 0;

    try {
      const { container } = render(
        <AuraWindowProvider>
          <DesktopCanvas />
          <DesktopIcons labels={{ gspace: "PAI Gspace" }} />
          <Profiler
            id="wm-new-tab"
            onRender={() => {
              windowManagerCommits += 1;
            }}
          >
            <DesktopWindowManager />
          </Profiler>
          <Profiler
            id="taskbar-new-tab"
            onRender={() => {
              taskbarCommits += 1;
            }}
          >
            <DesktopTaskbar />
          </Profiler>
          <Profiler
            id="security-new-tab"
            onRender={() => {
              securityCommits += 1;
            }}
          >
            <SecurityCenter />
          </Profiler>
        </AuraWindowProvider>,
      );

      // Open gspace window so the address bar renders
      fireEvent.click(screen.getByTestId("aura-icon-svg-gspace"));
      const addressBar = screen.getByTestId("window-address-bar");
      expect(addressBar.className).toContain("[contain:layout_style]");

      const targetLink = container.querySelector(
        'div[data-testid="window-address-bar"] > div:nth-of-type(1) > div > a',
      ) as HTMLAnchorElement | null;
      expect(targetLink).not.toBeNull();
      expect(targetLink!).toHaveAttribute("href", "https://gspace.axiomid.app");
      expect(targetLink!).toHaveAttribute("target", "_blank");
      expect(targetLink!).toHaveAttribute("rel", "noopener noreferrer");
      expect(targetLink!).toHaveAttribute("aria-label", "Open in New Tab");

      // Modifier & middle-clicks must bypass deferred opening (keep native browser behavior)
      const metaEvt = new MouseEvent("click", { bubbles: true, cancelable: true, metaKey: true, button: 0 });
      targetLink!.dispatchEvent(metaEvt);
      expect(metaEvt.defaultPrevented).toBe(false);

      const ctrlEvt = new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true, button: 0 });
      targetLink!.dispatchEvent(ctrlEvt);
      expect(ctrlEvt.defaultPrevented).toBe(false);

      const middleEvt = new MouseEvent("click", { bubbles: true, cancelable: true, button: 1 });
      targetLink!.dispatchEvent(middleEvt);
      expect(middleEvt.defaultPrevented).toBe(false);
      expect(openSpy).not.toHaveBeenCalled();

      // Primary click: preventDefault(), Frame-0 data-launching state, zero chrome commits, zero sibling DOM mutations, deferred window.open
      const wmBefore = windowManagerCommits;
      const taskbarBefore = taskbarCommits;
      const securityBefore = securityCommits;

      let siblingMutations = 0;
      const observer = new MutationObserver((records) => {
        for (const rec of records) {
          if (rec.target !== targetLink && !targetLink!.contains(rec.target)) {
            siblingMutations += 1;
          }
        }
      });
      observer.observe(addressBar, { attributes: true, childList: true, subtree: true });

      const primaryEvt = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
      try {
        act(() => {
          targetLink!.dispatchEvent(primaryEvt);
        });

        expect(primaryEvt.defaultPrevented).toBe(true);
        expect(targetLink!).toHaveAttribute("data-launching", "true");
        expect(openSpy).not.toHaveBeenCalled();
        // Only the isolated DeferredNewTabLink leaf commits (at most +1 inside the enclosing Profiler subtree)
        expect(windowManagerCommits - wmBefore).toBeLessThanOrEqual(1);
        expect(siblingMutations).toBe(0);
        expect(taskbarCommits).toBe(taskbarBefore);
        expect(securityCommits).toBe(securityBefore);

        // Post-paint (rAF -> setTimeout(0)): opens in a new tab once with noopener,noreferrer
        await waitFor(() => {
          expect(openSpy).toHaveBeenCalledTimes(1);
        });
        expect(openSpy).toHaveBeenCalledWith(
          "https://gspace.axiomid.app",
          "_blank",
          "noopener,noreferrer",
        );
      } finally {
        observer.disconnect();
      }
    } finally {
      openSpy.mockRestore();
    }
  });

  it("switches to window-tab-mcp without unmounting live OOPIF iframe, defers heavy studio subsections past Frame 0, and preserves studio DOM on tab round-trip", async () => {
    let taskbarCommits = 0;
    let securityCommits = 0;

    render(
      <AuraWindowProvider>
        <DesktopCanvas />
        <DesktopIcons labels={{ skills: "PAI Skills" }} />
        <DesktopWindowManager />
        <Profiler
          id="taskbar-mcp-tab"
          onRender={() => {
            taskbarCommits += 1;
          }}
        >
          <DesktopTaskbar />
        </Profiler>
        <Profiler
          id="security-mcp-tab"
          onRender={() => {
            securityCommits += 1;
          }}
        >
          <SecurityCenter />
        </Profiler>
      </AuraWindowProvider>,
    );

    // Open PAI Skills and wait for the live iframe to mount post-paint
    fireEvent.click(screen.getByRole("link", { name: "PAI Skills" }));
    const iframeBefore = await screen.findByTestId("live-app-iframe-skills");
    expect(iframeBefore).toHaveAttribute("src", "https://skills.axiomid.app?embed=aura");

    // Verify tab pill uses transition-colors (never transition-all)
    const mcpTab = screen.getByTestId("window-tab-mcp");
    expect(mcpTab.className).toContain("transition-colors");
    expect(mcpTab.className).not.toContain("transition-all");

    const taskbarBefore = taskbarCommits;
    const securityBefore = securityCommits;

    // Click MCP Studio tab: live iframe stays mounted (hidden), studio mounts Frame-0 hero + actions, heavy subsections defer
    fireEvent.click(mcpTab);

    expect(mcpTab).toHaveAttribute("aria-selected", "true");
    const iframeStillMounted = screen.getByTestId("live-app-iframe-skills");
    expect(iframeStillMounted).toBe(iframeBefore);
    expect(iframeStillMounted.closest("[hidden]")).not.toBeNull();

    const mcpStudio = screen.getByTestId("mcp-studio-skills");
    expect(mcpStudio.className).toContain("[contain:layout_style]");
    expect(screen.queryByTestId("skills-interactive-studio")).not.toBeInTheDocument();
    expect(taskbarCommits).toBe(taskbarBefore);
    expect(securityCommits).toBe(securityBefore);

    // Post-paint (rAF -> setTimeout(0)): interactive Skills studio mounts cleanly
    const skillsStudioBefore = await screen.findByTestId("skills-interactive-studio");
    expect(skillsStudioBefore.className).toContain("[contain:layout_style]");

    // Tab round-trip: live -> mcp preserves BOTH iframe and interactive studio DOM nodes
    fireEvent.click(screen.getByTestId("window-tab-live"));
    expect(screen.getByTestId("live-app-iframe-skills")).toBe(iframeBefore);
    expect(screen.getByTestId("mcp-studio-skills")).toHaveAttribute("hidden");

    fireEvent.click(screen.getByTestId("window-tab-mcp"));
    expect(screen.getByTestId("live-app-iframe-skills")).toBe(iframeBefore);
    expect(screen.getByTestId("skills-interactive-studio")).toBe(skillsStudioBefore);
    expect(screen.getByTestId("mcp-studio-skills")).not.toHaveAttribute("hidden");
  });

  it("opens Alpha Travel via svg[data-testid='aura-icon-svg-stayx'] > g > circle with opaque compositor layer and zero mutations on untouched background window or icon tile", async () => {
    const { container } = render(
      <AuraWindowProvider>
        <DesktopCanvas />
        <DesktopIcons
          labels={{
            gspace: "PAI Gspace",
            skills: "PAI Skills",
            notes: "AI Notes",
            stayx: "Alpha Travel",
          }}
        />
        <DesktopWindowManager />
        <DesktopTaskbar />
        <SecurityCenter />
      </AuraWindowProvider>,
    );

    const stayxCircle = container.querySelector(
      'svg[data-testid="aura-icon-svg-stayx"] > g > circle',
    );
    expect(stayxCircle).not.toBeNull();
    expect(screen.getByTestId("desktop-tooltip-notes")).toBeInTheDocument();

    // Open gspace (becomes background inactive), then skills (active), then click stayx circle
    fireEvent.click(screen.getByRole("link", { name: "PAI Gspace" }));
    fireEvent.click(screen.getByRole("link", { name: "PAI Skills" }));

    const gspaceWin = screen.getByTestId("desktop-window-gspace");
    const notesTile = screen.getByTestId("desktop-icon-notes");
    expect(gspaceWin).toHaveAttribute("data-window-active", "false");

    let gspaceMutations = 0;
    let notesMutations = 0;
    const observer = new MutationObserver((records) => {
      for (const rec of records) {
        if (gspaceWin.contains(rec.target)) gspaceMutations += 1;
        if (notesTile.contains(rec.target)) notesMutations += 1;
      }
    });
    observer.observe(gspaceWin, { attributes: true, childList: true, subtree: true });
    observer.observe(notesTile, { attributes: true, childList: true, subtree: true });

    try {
      fireEvent.click(stayxCircle!);

      const trailing = observer.takeRecords();
      for (const rec of trailing) {
        if (gspaceWin.contains(rec.target)) gspaceMutations += 1;
        if (notesTile.contains(rec.target)) notesMutations += 1;
      }

      // Alpha Travel window opens opaque with single shadow (no ring-inset double box-shadow)
      const stayxWin = screen.getByTestId("desktop-window-stayx");
      expect(stayxWin.className).toContain("bg-[#111522]");
      expect(stayxWin.className).not.toContain("bg-[#111522]/[0.96]");
      expect(stayxWin.className).not.toContain("ring-inset");
      expect(screen.getByTestId("iframe-loading-skeleton-stayx")).toBeInTheDocument();
      expect(screen.queryByTestId("live-app-iframe-stayx")).not.toBeInTheDocument();
      expect(screen.queryByTestId("desktop-tooltip-notes")).not.toBeInTheDocument();

      // Zero DOM mutations on already-inactive background window and untouched icon tile
      expect(gspaceMutations).toBe(0);
      expect(notesMutations).toBe(0);

      // Post-paint: Alpha Travel iframe mounts cleanly
      const stayxIframe = await screen.findByTestId("live-app-iframe-stayx");
      expect(stayxIframe).toHaveAttribute("src", "/alpha-travel?embed=aura");
    } finally {
      observer.disconnect();
    }
  });
});
