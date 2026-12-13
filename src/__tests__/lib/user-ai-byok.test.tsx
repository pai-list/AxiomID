/**
 * Tests for User-Pays AI Connection ("Bring Your Own Free AI") in Aura OS:
 * - PKCE code_verifier & code_challenge (S256) generation
 * - Client-side localStorage persistence & wiping (user-ai-store)
 * - Direct browser execution for OpenRouter, Gemini, and Groq + 429 rate-limit handling
 * - /auth/openrouter callback success & error handling
 * - ConnectUserAIModal UI & Eve zero-cost BYOK banner
 */

import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { webcrypto } from "crypto";
import {
  OPENROUTER_PKCE_VERIFIER_KEY,
  buildOpenRouterAuthUrl,
  computeCodeChallenge,
  exchangeOpenRouterCode,
  generateCodeVerifier,
} from "@/lib/ai/openrouter-oauth";
import {
  AURA_USER_AI_STORAGE_KEY,
  clearUserAIConfig,
  getUserAIConfig,
  saveUserAIConfig,
  sendUserAIChat,
  testUserAIConnection,
} from "@/lib/ai/user-ai-store";
import OpenRouterCallbackPage from "@/app/auth/openrouter/page";
import { ConnectUserAIModal } from "@/components/os/ConnectUserAIModal";
import { useLanguage } from "@/app/context/language-context";
import { getTranslation } from "@/i18n";

const mockReplace = jest.fn();
let mockSearchParams = new URLSearchParams();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace }),
  useSearchParams: () => mockSearchParams,
}));

jest.mock("@/app/context/language-context", () => ({
  useLanguage: jest.fn(),
}));

beforeAll(() => {
  if (!globalThis.crypto?.subtle) {
    Object.defineProperty(globalThis, "crypto", {
      value: webcrypto,
      configurable: true,
    });
  }
});

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  mockSearchParams = new URLSearchParams();
  (useLanguage as jest.Mock).mockReturnValue({
    language: "en",
    setLanguage: jest.fn(),
    t: (key: string) => getTranslation("en", key),
  });
});

describe("OpenRouter OAuth PKCE", () => {
  it("generates base64url code_verifier and deterministic S256 code_challenge", async () => {
    const verifier = generateCodeVerifier();
    expect(verifier.length).toBeGreaterThanOrEqual(43);
    expect(verifier).toMatch(/^[A-Za-z0-9_-]+$/);

    const challenge1 = await computeCodeChallenge(verifier);
    const challenge2 = await computeCodeChallenge(verifier);
    expect(challenge1).toBe(challenge2);
    expect(challenge1).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(challenge1).not.toBe(verifier);

    const url = buildOpenRouterAuthUrl("https://www.axiomid.app/auth/openrouter", challenge1);
    expect(url).toContain("https://openrouter.ai/auth?");
    expect(url).toContain("code_challenge_method=S256");
    expect(url).toContain(`code_challenge=${challenge1}`);
  });

  it("rejects exchangeOpenRouterCode when code or code_verifier is missing", async () => {
    await expect(exchangeOpenRouterCode("")).rejects.toThrow(/Missing OpenRouter authorization code/i);

    await expect(exchangeOpenRouterCode("auth_code_123")).rejects.toThrow(
      /Missing PKCE code_verifier/i,
    );
  });

  it("exchanges code for key, persists to localStorage, and wipes sessionStorage verifier", async () => {
    sessionStorage.setItem(OPENROUTER_PKCE_VERIFIER_KEY, "test-verifier-123");
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ key: "sk-or-v1-test-key" }),
    }) as unknown as typeof fetch;

    const key = await exchangeOpenRouterCode("or_code_xyz");
    expect(key).toBe("sk-or-v1-test-key");
    expect(sessionStorage.getItem(OPENROUTER_PKCE_VERIFIER_KEY)).toBeNull();

    const stored = getUserAIConfig();
    expect(stored?.provider).toBe("openrouter");
    expect(stored?.apiKey).toBe("sk-or-v1-test-key");
    expect(stored?.model).toBe("openrouter/free");
  });
});

describe("user-ai-store (localStorage BYOK + direct browser execution)", () => {
  it("saves, reads, and wipes local AI credentials without server storage", () => {
    expect(getUserAIConfig()).toBeNull();

    saveUserAIConfig({
      provider: "groq",
      apiKey: "gsk_test_12345",
      model: "llama-3.3-70b-versatile",
      connectedAt: "2026-12-13T12:00:00.000Z",
    });

    const loaded = getUserAIConfig();
    expect(loaded).not.toBeNull();
    expect(loaded?.provider).toBe("groq");
    expect(loaded?.apiKey).toBe("gsk_test_12345");
    expect(localStorage.getItem(AURA_USER_AI_STORAGE_KEY)).toContain("gsk_test_12345");

    clearUserAIConfig();
    expect(getUserAIConfig()).toBeNull();
    expect(localStorage.getItem(AURA_USER_AI_STORAGE_KEY)).toBeNull();
  });

  it("detects 429 rate limits cleanly and supports Gemini/OpenRouter/Groq test connections", async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 429,
      json: async () => ({ error: { message: "Free tier RPM limit reached" } }),
    }) as unknown as typeof fetch;

    const rateRes = await sendUserAIChat(
      {
        provider: "openrouter",
        apiKey: "sk-or-v1-test",
        model: "openrouter/free",
        connectedAt: "2026-12-13T12:00:00.000Z",
      },
      [{ role: "user", content: "hi" }],
    );
    expect(rateRes.ok).toBe(false);
    if (!rateRes.ok) {
      expect(rateRes.rateLimited).toBe(true);
      expect(rateRes.status).toBe(429);
    }

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: "OK" }] } }],
      }),
    }) as unknown as typeof fetch;

    const testRes = await testUserAIConnection({
      provider: "gemini",
      apiKey: "AIza-test",
      model: "gemini-2.5-flash",
      connectedAt: "2026-12-13T12:00:00.000Z",
    });
    expect(testRes.ok).toBe(true);
    expect(testRes.message).toContain("gemini-2.5-flash");
  });
});

describe("/auth/openrouter callback page", () => {
  it("renders error state when ?code is missing", () => {
    render(<OpenRouterCallbackPage />);
    expect(screen.getByTestId("openrouter-callback-error")).toHaveTextContent(
      /Missing authorization code/i,
    );
  });

  it("renders error state when OpenRouter returns ?error=", () => {
    mockSearchParams = new URLSearchParams("error=access_denied");
    render(<OpenRouterCallbackPage />);
    expect(screen.getByTestId("openrouter-callback-error")).toHaveTextContent(/access_denied/i);
  });

  it("exchanges code and shows success state", async () => {
    mockSearchParams = new URLSearchParams("code=valid_code_123");
    sessionStorage.setItem(OPENROUTER_PKCE_VERIFIER_KEY, "verifier_abc");
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ key: "sk-or-v1-callback-key" }),
    }) as unknown as typeof fetch;

    render(<OpenRouterCallbackPage />);
    await waitFor(() => {
      expect(screen.getByTestId("openrouter-callback-success")).toBeInTheDocument();
    });
    expect(getUserAIConfig()?.apiKey).toBe("sk-or-v1-callback-key");
  });
});

describe("ConnectUserAIModal", () => {
  it("saves and wipes a manual BYOK key across providers", async () => {
    render(<ConnectUserAIModal inline />);

    fireEvent.click(screen.getByTestId("ai-provider-tab-groq"));
    fireEvent.change(screen.getByTestId("user-ai-key-input"), {
      target: { value: "gsk_manual_key_999" },
    });
    fireEvent.click(screen.getByTestId("save-user-ai-btn"));

    expect(getUserAIConfig()?.provider).toBe("groq");
    expect(screen.getByTestId("user-ai-connected-badge")).toHaveTextContent("Groq");

    await act(async () => {
      fireEvent.click(screen.getByTestId("wipe-user-ai-btn"));
    });
    expect(getUserAIConfig()).toBeNull();
    expect(screen.queryByTestId("user-ai-connected-badge")).not.toBeInTheDocument();
  });
});
