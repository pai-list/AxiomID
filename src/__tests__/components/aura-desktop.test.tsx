/**
 * Tests for the Aura OS desktop primitives (DesktopCanvas engine +
 * DesktopTaskbar live clock and CPU telemetry).
 */

import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { DesktopCanvas } from "@/components/os/DesktopCanvas";
import { DesktopTaskbar } from "@/components/os/DesktopTaskbar";
import { DesktopIcons } from "@/components/os/DesktopIcons";
import { BrandStrip } from "@/components/os/BrandStrip";
import { WALLPAPERS } from "@/lib/wallpapers";
import { useLanguage } from "@/app/context/language-context";

jest.mock("@/app/context/language-context", () => ({
  useLanguage: jest.fn(),
}));

const mockUseLanguage = useLanguage as unknown as jest.Mock;
mockUseLanguage.mockReturnValue({
  language: "en",
  setLanguage: jest.fn(),
  t: (key: string) => key,
});

const callLog: string[] = [];
const makeFakeCtx = () =>
  new Proxy({ fillStyle: "" } as Record<string, unknown>, {
    get: (target, k) => {
      if (k === "createLinearGradient" || k === "createRadialGradient") {
        callLog.push(String(k));
        return () => ({ addColorStop: () => {} });
      }
      if (!(k in target)) target[k as string] = () => callLog.push(String(k));
      return target[k];
    },
    set: (target, k, v) => {
      target[k as string] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;

let fakeCtx = makeFakeCtx();

describe("DesktopCanvas — ambient particle engine", () => {
  beforeEach(() => {
    callLog.length = 0;
    fakeCtx = makeFakeCtx();
    jest.useFakeTimers();
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      configurable: true,
      value: () => fakeCtx,
    });
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      configurable: true,
      value: undefined,
    });
  });

  it("tracks particles via requestAnimationFrame ticks", () => {
    const view = render(<DesktopCanvas />);
    act(() => {
      jest.advanceTimersByTime(100);
    });
    expect(callLog.some((c) => c.startsWith("clearRect"))).toBe(true);
    expect(callLog.filter((c) => c === "arc").length).toBeGreaterThanOrEqual(70);
    view.unmount();
    const before = callLog.length;
    act(() => {
      jest.advanceTimersByTime(100);
    });
    expect(callLog.length).toBe(before);
  });

  it("bounces particles at the canvas edges", () => {
    jest
      .spyOn(Math, "random")
      .mockReturnValueOnce(1)
      .mockReturnValueOnce(1)
      .mockReturnValueOnce(1)
      .mockReturnValueOnce(1)
      .mockReturnValue(0.05);
    render(<DesktopCanvas />);
    act(() => {
      jest.advanceTimersByTime(200);
    });
    expect(callLog.filter((c) => c === "arc").length).toBeGreaterThanOrEqual(140);
  });

  it("tolerates a missing 2d context (no ctx guard)", () => {
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      configurable: true,
      value: () => null,
    });
    expect(() => {
      render(<DesktopCanvas />);
      act(() => {
        jest.advanceTimersByTime(50);
      });
    }).not.toThrow();
  });

  it("keeps ticking after a window resize", () => {
    render(<DesktopCanvas />);
    act(() => {
      jest.advanceTimersByTime(50);
    });
    window.dispatchEvent(new Event("resize"));
    act(() => {
      jest.advanceTimersByTime(50);
    });
    expect(callLog.filter((c) => c === "arc").length).toBeGreaterThanOrEqual(140);
  });

  it("paints the default aurora wallpaper then overlays particles", () => {
    const view = render(<DesktopCanvas />);
    act(() => {
      jest.advanceTimersByTime(100);
    });
    expect(callLog.some((c) => c.startsWith("createLinearGradient"))).toBe(true);
    expect(callLog.filter((c) => c === "arc").length).toBeGreaterThanOrEqual(70);
    view.unmount();
  });

  it("respects an unknown stored wallpaper by falling back to aurora", () => {
    localStorage.setItem("aura.wallpaper", "bogus");
    const view = render(<DesktopCanvas />);
    act(() => {
      jest.advanceTimersByTime(50);
    });
    expect(callLog.some((c) => c.startsWith("createLinearGradient"))).toBe(true);
    view.unmount();
    localStorage.removeItem("aura.wallpaper");
  });

  it("switches wallpaper live on the aura:wallpaper custom event", () => {
    const view = render(<DesktopCanvas />);
    act(() => {
      jest.advanceTimersByTime(50);
    });
    callLog.length = 0;
    act(() => {
      window.dispatchEvent(new CustomEvent("aura:wallpaper", { detail: "deep-space" }));
      jest.advanceTimersByTime(50);
    });
    expect(callLog.some((c) => c.startsWith("createRadialGradient"))).toBe(true);
    view.unmount();
  });

  it("falls back to aurora when localStorage is unavailable", () => {
    const spy = jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    const view = render(<DesktopCanvas />);
    act(() => {
      jest.advanceTimersByTime(50);
    });
    expect(callLog.some((c) => c.startsWith("createLinearGradient"))).toBe(true);
    spy.mockRestore();
    view.unmount();
  });

  it("falls back to aurora when the selected wallpaper draw throws", () => {
    jest.spyOn(WALLPAPERS[0], "draw").mockImplementationOnce(() => {
      throw new Error("paint fail");
    });
    const view = render(<DesktopCanvas />);
    act(() => {
      jest.advanceTimersByTime(50);
    });
    expect(callLog.filter((c) => c === "fillRect").length).toBeGreaterThan(0);
    view.unmount();
  });

  it("pauses animation when document is hidden and resumes when visible", () => {
    const view = render(<DesktopCanvas />);
    act(() => {
      jest.advanceTimersByTime(50);
    });
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    const pausedCount = callLog.length;
    act(() => {
      jest.advanceTimersByTime(100);
    });
    expect(callLog.length).toBe(pausedCount);

    Object.defineProperty(document, "hidden", { configurable: true, value: false });
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
      jest.advanceTimersByTime(50);
    });
    expect(callLog.length).toBeGreaterThan(pausedCount);
    view.unmount();
  });
});

describe("DesktopTaskbar — live clock and CPU telemetry", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ globalWorkspace: { attention: 42 } }),
    }) as unknown as typeof fetch;
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("renders the clock and edge latency pill from live telemetry", async () => {
    render(<DesktopTaskbar />);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.getByText(/EDGE \d+ms · LIVE/)).toBeInTheDocument();
    expect(screen.getByRole("navigation")).toBeInTheDocument();
  });

  it("falls back to EDGE OFFLINE when telemetry is unavailable", async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false }) as unknown as typeof fetch;
    render(<DesktopTaskbar />);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.getByText(/EDGE OFFLINE/)).toBeInTheDocument();
  });

  it("refreshes the clock on its 30s interval", async () => {
    render(<DesktopTaskbar />);
    await act(async () => {
      await Promise.resolve();
    });
    const button = screen.getByRole("button", { name: "System time" });
    expect(button.firstElementChild?.textContent).toMatch(/^\d{2}:\d{2} (AM|PM)$/);
    expect(button.lastElementChild?.textContent).toMatch(/^[A-Z][a-z]{2} \d{1,2}$/);
    act(() => {
      jest.advanceTimersByTime(30000);
    });
    expect(screen.getByRole("button", { name: "System time" }).textContent).toMatch(/\d{2}:\d{2} (AM|PM)/);
    expect(screen.getByRole("navigation")).toBeInTheDocument();
  });

  it("toggles the Aura App Launcher with click, keyboard (Enter/Space/Escape), and outside mousedown", async () => {
    render(<DesktopTaskbar />);
    await act(async () => {
      await Promise.resolve();
    });
    const launcher = screen.getByLabelText("Aura App Launcher");
    expect(launcher.tagName).toBe("BUTTON");
    expect(launcher).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(launcher);
    expect(launcher).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("menu", { name: "PAI Ecosystem Launchers" })).toBeInTheDocument();

    fireEvent.keyDown(launcher, { key: "Escape" });
    expect(launcher).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(launcher);
    expect(launcher).toHaveAttribute("aria-expanded", "true");

    fireEvent.mouseDown(document.body);
    expect(launcher).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(launcher);
    expect(launcher).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(screen.getByText("Plans"));
    expect(launcher).toHaveAttribute("aria-expanded", "false");
  });
});
describe("BrandStrip — self-contained SVG partner icons", () => {
  it("renders inline data-URI partner icons without external image origins", () => {
    render(<BrandStrip />);
    const images = screen.getAllByRole("img");
    expect(images).toHaveLength(4);
    for (const img of images) {
      expect(img.getAttribute("src")).toMatch(/^data:image\/svg\+xml/);
    }
  });
});
describe("DesktopIcons — MCP app launcher grid", () => {
  it("renders all 13 desktop icons as live MCP apps and supports Desktop Filter Strip", () => {
    render(
      <DesktopIcons
        labels={{
          notes: "AI Notes",
          code: "Code",
          assistant: "PAI Agent",
          camera: "AI Camera",
          trading: "AI Trading",
          agency: "AI Agency",
          stayx: "Alpha Travel",
          soon: "soon",
        }}
      />,
    );
    expect(screen.queryByRole("link", { name: "AI Agents" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "AI Notes" })).toHaveAttribute(
      "href",
      "https://memory.axiomid.app",
    );
    expect(screen.getByRole("link", { name: "Code" })).toHaveAttribute(
      "href",
      "https://harness.axiomid.app",
    );
    expect(screen.getByRole("link", { name: "PAI Agent" })).toHaveAttribute(
      "href",
      "https://pai.axiomid.app",
    );
    expect(screen.getByRole("link", { name: "AI Camera" })).toHaveAttribute(
      "href",
      "https://camera.axiomid.app",
    );
    expect(screen.getByRole("link", { name: "AI Trading" })).toHaveAttribute(
      "href",
      "/trade",
    );
    expect(screen.getByRole("link", { name: "AI Agency" })).toHaveAttribute(
      "href",
      "https://agency.axiomid.app/",
    );
    expect(screen.getByRole("link", { name: "Alpha Travel" })).toHaveAttribute(
      "href",
      "/alpha-travel",
    );
    expect(screen.queryByRole("link", { name: "Axiom Reset" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "AI Terminal" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "PAI Learn" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "PAI Earn" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "AI Autopilot" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "AI Automation" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(13);
    expect(screen.getAllByText("MCP")).toHaveLength(13);
    expect(screen.queryByText("soon")).not.toBeInTheDocument();

    // Desktop Filter Strip filters and resets cleanly
    fireEvent.click(screen.getByTestId("desktop-filter-ai-apps"));
    expect(screen.getAllByRole("listitem")).toHaveLength(6);
    fireEvent.click(screen.getByTestId("desktop-filter-all"));
    expect(screen.getAllByRole("listitem")).toHaveLength(13);
  });

  it("falls back to the id when a label is missing", () => {
    render(<DesktopIcons labels={{ soon: "soon" }} />);
    expect(screen.getByRole("link", { name: "notes" })).toHaveAttribute(
      "href",
      "https://memory.axiomid.app",
    );
  });
});
