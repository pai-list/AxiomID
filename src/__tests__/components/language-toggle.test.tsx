/**
 * Tests for src/components/LanguageToggle.tsx
 *
 * Covers quad-lingual cycling (EN -> AR -> ZH -> HI -> EN) and
 * mobile touch target compliance (min-h-[44px] min-w-[44px]).
 */

import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import LanguageToggle from "@/components/LanguageToggle";
import { useLanguage, type Language } from "@/app/context/language-context";

jest.mock("@/app/context/language-context", () => ({
  useLanguage: jest.fn(),
}));

const mockUseLanguage = useLanguage as jest.MockedFunction<typeof useLanguage>;

function makeLanguageCtx(
  overrides: { language?: Language; setLanguage?: jest.Mock; t?: (key: string) => string } = {},
) {
  return {
    language: "en" as Language,
    setLanguage: jest.fn(),
    t: (key: string) => key,
    ...overrides,
  } as unknown as ReturnType<typeof useLanguage>;
}

describe("LanguageToggle — rendering", () => {
  it("renders a button with aria-label 'Toggle language'", () => {
    mockUseLanguage.mockReturnValue(makeLanguageCtx());
    render(<LanguageToggle />);
    expect(screen.getByRole("button", { name: /toggle language/i })).toBeInTheDocument();
  });

  it("shows 'العربية' label when current language is 'en'", () => {
    mockUseLanguage.mockReturnValue(makeLanguageCtx({ language: "en" }));
    render(<LanguageToggle />);
    expect(screen.getByText("العربية")).toBeInTheDocument();
  });

  it("shows '中文' label when current language is 'ar'", () => {
    mockUseLanguage.mockReturnValue(makeLanguageCtx({ language: "ar" }));
    render(<LanguageToggle />);
    expect(screen.getByText("中文")).toBeInTheDocument();
  });

  it("shows 'हिन्दी' label when current language is 'zh'", () => {
    mockUseLanguage.mockReturnValue(makeLanguageCtx({ language: "zh" }));
    render(<LanguageToggle />);
    expect(screen.getByText("हिन्दी")).toBeInTheDocument();
  });

  it("shows 'English' label when current language is 'hi'", () => {
    mockUseLanguage.mockReturnValue(makeLanguageCtx({ language: "hi" }));
    render(<LanguageToggle />);
    expect(screen.getByText("English")).toBeInTheDocument();
  });

  it("renders the Globe icon", () => {
    mockUseLanguage.mockReturnValue(makeLanguageCtx());
    const { container } = render(<LanguageToggle />);
    expect(container.querySelector("svg")).toBeInTheDocument();
  });
});

describe("LanguageToggle — quad-lingual interaction", () => {
  it.each<[Language, Language]>([
    ["en", "ar"],
    ["ar", "zh"],
    ["zh", "hi"],
    ["hi", "en"],
  ])("cycles %s -> %s when clicked", (current, expected) => {
    const setLanguage = jest.fn();
    mockUseLanguage.mockReturnValue(makeLanguageCtx({ language: current, setLanguage }));
    render(<LanguageToggle />);
    fireEvent.click(screen.getByRole("button", { name: /toggle language/i }));
    expect(setLanguage).toHaveBeenCalledWith(expected);
    expect(setLanguage).toHaveBeenCalledTimes(1);
  });

  it("calls setLanguage exactly once per click", () => {
    const setLanguage = jest.fn();
    mockUseLanguage.mockReturnValue(makeLanguageCtx({ language: "en", setLanguage }));
    render(<LanguageToggle />);
    const btn = screen.getByRole("button", { name: /toggle language/i });
    fireEvent.click(btn);
    fireEvent.click(btn);
    fireEvent.click(btn);
    expect(setLanguage).toHaveBeenCalledTimes(3);
  });
});

describe("LanguageToggle — touch target", () => {
  it("button has min-h-[44px], min-w-[44px], justify-center, and py-2", () => {
    mockUseLanguage.mockReturnValue(makeLanguageCtx());
    render(<LanguageToggle />);
    const btn = screen.getByRole("button", { name: /toggle language/i });
    expect(btn.className).toContain("min-h-[44px]");
    expect(btn.className).toContain("min-w-[44px]");
    expect(btn.className).toContain("justify-center");
    expect(btn.className).toContain("py-2");
  });
});
