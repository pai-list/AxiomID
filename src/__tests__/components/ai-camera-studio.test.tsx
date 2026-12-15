import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { AiCameraStudioPanel } from "@/components/os/AiCameraStudioPanel";
import { SubdomainIcon } from "@/components/os/SubdomainIcons";

function createMockStream() {
  const stop = jest.fn();
  const track = { stop, kind: "video" } as unknown as MediaStreamTrack;
  const stream = {
    getTracks: () => [track],
  } as unknown as MediaStream;
  return { stream, stop };
}

describe("AiCameraStudioPanel — Nano Banana Cam + WebRTC + Permission Guidance", () => {
  const originalPermissions = navigator.permissions;
  const originalMediaDevices = navigator.mediaDevices;
  const originalPlayDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "play");
  const originalSecureDesc = Object.getOwnPropertyDescriptor(window, "isSecureContext");
  const originalGetContextDesc = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "getContext");
  const originalToDataUrlDesc = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "toDataURL");

  beforeEach(() => {
    jest.clearAllMocks();
    Object.defineProperty(HTMLMediaElement.prototype, "play", {
      configurable: true,
      value: jest.fn().mockResolvedValue(undefined),
    });
    Object.defineProperty(window, "isSecureContext", {
      configurable: true,
      value: true,
    });
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      configurable: true,
      value: () => ({
        filter: "",
        translate: jest.fn(),
        scale: jest.fn(),
        drawImage: jest.fn(),
      }),
    });
    Object.defineProperty(HTMLCanvasElement.prototype, "toDataURL", {
      configurable: true,
      value: () => "data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==",
    });
  });

  afterEach(() => {
    Object.defineProperty(navigator, "permissions", {
      configurable: true,
      value: originalPermissions,
    });
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: originalMediaDevices,
    });
    if (originalPlayDesc) {
      Object.defineProperty(HTMLMediaElement.prototype, "play", originalPlayDesc);
    } else {
      delete (HTMLMediaElement.prototype as unknown as Record<string, unknown>).play;
    }
    if (originalSecureDesc) {
      Object.defineProperty(window, "isSecureContext", originalSecureDesc);
    } else {
      delete (window as unknown as Record<string, unknown>).isSecureContext;
    }
    if (originalGetContextDesc) {
      Object.defineProperty(HTMLCanvasElement.prototype, "getContext", originalGetContextDesc);
    } else {
      delete (HTMLCanvasElement.prototype as unknown as Record<string, unknown>).getContext;
    }
    if (originalToDataUrlDesc) {
      Object.defineProperty(HTMLCanvasElement.prototype, "toDataURL", originalToDataUrlDesc);
    } else {
      delete (HTMLCanvasElement.prototype as unknown as Record<string, unknown>).toDataURL;
    }
    jest.restoreAllMocks();
  });

  it("renders in English and Arabic with permission status, presets, and Nano Banana v0 template tab", async () => {
    Object.defineProperty(navigator, "permissions", {
      configurable: true,
      value: {
        query: jest.fn().mockResolvedValue({ state: "prompt", onchange: null }),
      },
    });
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: jest.fn() },
    });

    const { rerender } = render(
      <AiCameraStudioPanel
        lang="en"
        templateUrl="https://nano-banana-cam-20b129f6b2088fb9.v0.build/"
      />,
    );

    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByTestId("ai-camera-studio")).toBeInTheDocument();
    expect(screen.getByTestId("camera-permission-status")).toHaveTextContent(
      "Permission Prompt Ready",
    );
    expect(screen.getByTestId("camera-preset-nano-banana")).toBeInTheDocument();

    // Switch to Nano Banana v0 Template mode -> embeds template iframe with camera allow attribute
    fireEvent.click(screen.getByTestId("camera-mode-template"));
    const iframe = screen.getByTestId("nano-banana-template-iframe");
    expect(iframe).toHaveAttribute(
      "src",
      "https://nano-banana-cam-20b129f6b2088fb9.v0.build/",
    );
    expect(iframe).toHaveAttribute(
      "allow",
      "camera *; microphone *; clipboard-write",
    );

    rerender(
      <AiCameraStudioPanel
        lang="ar"
        templateUrl="https://nano-banana-cam-20b129f6b2088fb9.v0.build/"
      />,
    );
    expect(screen.getByTestId("camera-mode-native")).toHaveTextContent(
      "الكاميرا الذكية المباشرة",
    );
  });

  it("starts live camera stream, captures styled PNG into gallery, and stops hardware tracks when minimized or unmounted", async () => {
    const { stream, stop } = createMockStream();
    const getUserMedia = jest.fn().mockResolvedValue(stream);
    Object.defineProperty(navigator, "permissions", {
      configurable: true,
      value: {
        query: jest.fn().mockResolvedValue({ state: "prompt", onchange: null }),
      },
    });
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });
    const onRunVisionMcp = jest.fn();

    const view = render(
      <AiCameraStudioPanel
        lang="en"
        templateUrl="https://nano-banana-cam-20b129f6b2088fb9.v0.build/"
        isMinimized={false}
        onRunVisionMcp={onRunVisionMcp}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("camera-enable-btn"));
    });

    expect(getUserMedia).toHaveBeenCalledWith({
      video: {
        facingMode: { ideal: "user" },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    });
    expect(screen.getByTestId("ai-camera-video")).toBeInTheDocument();
    expect(screen.getByTestId("camera-permission-status")).toHaveTextContent(
      "Camera Granted",
    );

    // Select Cyber Aura preset & capture frame
    fireEvent.click(screen.getByTestId("camera-preset-cyber-aura"));
    fireEvent.click(screen.getByTestId("camera-capture-btn"));
    expect(screen.getByTestId("camera-gallery")).toHaveTextContent(
      "Nano Banana Captures (1)",
    );

    // Invoke MCP Vision trigger
    fireEvent.click(screen.getByTestId("camera-mcp-vision-btn"));
    expect(onRunVisionMcp).toHaveBeenCalledWith(
      expect.objectContaining({
        preset: "cyber-aura",
        captures: 1,
        mode: "nano-banana-studio",
      }),
    );

    // Minimizing immediately releases the hardware stream track
    view.rerender(
      <AiCameraStudioPanel
        lang="en"
        templateUrl="https://nano-banana-cam-20b129f6b2088fb9.v0.build/"
        isMinimized={true}
      />,
    );
    expect(stop).toHaveBeenCalledTimes(1);

    view.unmount();
  });

  it("displays platform-specific permission recovery guide on NotAllowedError and retries fallback on OverconstrainedError", async () => {
    const notAllowed = Object.assign(new Error("Permission denied"), {
      name: "NotAllowedError",
    });
    const overconstrained = Object.assign(new Error("Bad constraints"), {
      name: "OverconstrainedError",
    });
    const { stream, stop } = createMockStream();

    const getUserMedia = jest
      .fn()
      .mockRejectedValueOnce(notAllowed)
      .mockRejectedValueOnce(overconstrained)
      .mockResolvedValueOnce(stream);

    Object.defineProperty(navigator, "permissions", {
      configurable: true,
      value: {
        query: jest.fn().mockRejectedValue(new Error("Safari unsupported")),
      },
    });
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });

    render(
      <AiCameraStudioPanel
        lang="en"
        templateUrl="https://nano-banana-cam-20b129f6b2088fb9.v0.build/"
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("camera-enable-btn"));
    });

    expect(screen.getByTestId("camera-permission-status")).toHaveTextContent(
      "Camera Blocked",
    );
    expect(screen.getByTestId("camera-permission-guide")).toBeInTheDocument();
    expect(screen.getByText("Camera Permission Denied")).toBeInTheDocument();

    // Switch platform tabs cleanly (Chrome -> Safari -> Pi Browser)
    fireEvent.click(screen.getByTestId("camera-guide-tab-safari"));
    expect(screen.getByTestId("camera-permission-guide")).toHaveTextContent(/Website Settings/i);
    fireEvent.click(screen.getByTestId("camera-guide-tab-pi"));
    expect(screen.getByTestId("camera-permission-guide")).toHaveTextContent(/Pi Browser/i);

    // Retry triggers OverconstrainedError then auto-falls back to { video: true, audio: false }
    await act(async () => {
      fireEvent.click(screen.getByTestId("camera-enable-btn"));
    });

    expect(getUserMedia).toHaveBeenLastCalledWith({ video: true, audio: false });
    expect(screen.getByTestId("ai-camera-video")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("camera-stop-btn"));
    expect(stop).toHaveBeenCalled();
  });

  it("handles NotFoundError and NotReadableError with distinct guidance", async () => {
    const notFound = Object.assign(new Error("No camera"), { name: "NotFoundError" });
    const notReadable = Object.assign(new Error("Busy"), { name: "NotReadableError" });
    const getUserMedia = jest
      .fn()
      .mockRejectedValueOnce(notFound)
      .mockRejectedValueOnce(notReadable);

    Object.defineProperty(navigator, "permissions", {
      configurable: true,
      value: {
        query: jest.fn().mockResolvedValue({ state: "prompt", onchange: null }),
      },
    });
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });

    render(
      <AiCameraStudioPanel
        lang="en"
        templateUrl="https://nano-banana-cam-20b129f6b2088fb9.v0.build/"
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("camera-enable-btn"));
    });
    expect(screen.getByText("No Camera Device Detected")).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByTestId("camera-enable-btn"));
    });
    expect(screen.getByText("Camera In Use by Another App")).toBeInTheDocument();
  });
});

describe("Bespoke 32x32 Icons for AI Camera, AI Trading & AI Agency", () => {
  it("renders unique macOS-grade SVGs for camera, trading, and agency", () => {
    render(
      <>
        <SubdomainIcon id="camera" scope="desktop" />
        <SubdomainIcon id="trading" scope="desktop" />
        <SubdomainIcon id="agency" scope="desktop" />
      </>,
    );
    expect(screen.getByTestId("ai-camera-icon-svg")).toHaveAttribute("viewBox", "0 0 32 32");
    expect(screen.getByTestId("ai-trading-icon-svg")).toHaveAttribute("viewBox", "0 0 32 32");
    expect(screen.getByTestId("ai-agency-icon-svg")).toHaveAttribute("viewBox", "0 0 32 32");
  });
});
