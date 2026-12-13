"use client";

import { saveUserAIConfig, USER_AI_PROVIDERS } from "./user-ai-store";

export const OPENROUTER_PKCE_VERIFIER_KEY = "aura_openrouter_code_verifier";
export const OPENROUTER_AUTH_ENDPOINT = "https://openrouter.ai/auth";
export const OPENROUTER_KEY_EXCHANGE_ENDPOINT = "https://openrouter.ai/api/v1/auth/keys";

/**
 * Encode raw bytes to RFC 7636 base64url (no padding).
 */
export function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Generate a 32-byte cryptographically random PKCE `code_verifier`.
 */
export function generateCodeVerifier(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}

/**
 * Compute `base64url(SHA-256(code_verifier))` for PKCE S256.
 */
export async function computeCodeChallenge(codeVerifier: string): Promise<string> {
  const encoded = new TextEncoder().encode(codeVerifier);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return toBase64Url(new Uint8Array(digest));
}

export function buildOpenRouterAuthUrl(
  callbackUrl: string,
  codeChallenge: string,
): string {
  const params = new URLSearchParams({
    callback_url: callbackUrl,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
  });
  return `${OPENROUTER_AUTH_ENDPOINT}?${params.toString()}`;
}

/**
 * Initiate 1-click browser-side OpenRouter OAuth PKCE flow.
 * Stores the one-time `code_verifier` in `sessionStorage` and redirects to OpenRouter.
 */
export async function startOpenRouterOAuth(
  callbackPath = "/auth/openrouter",
): Promise<string> {
  const verifier = generateCodeVerifier();
  const challenge = await computeCodeChallenge(verifier);
  const origin = typeof window !== "undefined" ? window.location.origin : "https://www.axiomid.app";
  const callbackUrl = new URL(callbackPath, origin).toString();
  const authUrl = buildOpenRouterAuthUrl(callbackUrl, challenge);

  if (typeof window !== "undefined") {
    window.sessionStorage.setItem(OPENROUTER_PKCE_VERIFIER_KEY, verifier);
    window.location.assign(authUrl);
  }
  return authUrl;
}

/**
 * Exchange the OpenRouter `?code=...` authorization code on `/auth/openrouter`
 * using the one-time `code_verifier` stored in `sessionStorage`, then persist
 * the returned user key exclusively in browser `localStorage`.
 */
export async function exchangeOpenRouterCode(code: string): Promise<string> {
  if (typeof window === "undefined") {
    throw new Error("OpenRouter OAuth exchange must run in the browser.");
  }
  const trimmedCode = code.trim();
  if (!trimmedCode) {
    throw new Error("Missing OpenRouter authorization code.");
  }

  const codeVerifier = window.sessionStorage.getItem(OPENROUTER_PKCE_VERIFIER_KEY);
  if (!codeVerifier) {
    throw new Error("Missing PKCE code_verifier in sessionStorage. Please restart sign-in.");
  }

  try {
    const res = await fetch(OPENROUTER_KEY_EXCHANGE_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: trimmedCode,
        code_verifier: codeVerifier,
        code_challenge_method: "S256",
      }),
    });

    const data = (await res.json().catch(() => null)) as {
      key?: unknown;
      error?: { message?: string } | string;
    } | null;

    if (!res.ok) {
      const errMsg =
        typeof data?.error === "string"
          ? data.error
          : data?.error?.message || `OpenRouter key exchange failed (HTTP ${res.status}).`;
      throw new Error(errMsg);
    }

    if (typeof data?.key !== "string" || !data.key.trim()) {
      throw new Error("OpenRouter did not return a valid API key.");
    }

    const key = data.key.trim();
    saveUserAIConfig({
      provider: "openrouter",
      apiKey: key,
      model: USER_AI_PROVIDERS.openrouter.defaultModel,
      connectedAt: new Date().toISOString(),
    });
    return key;
  } finally {
    window.sessionStorage.removeItem(OPENROUTER_PKCE_VERIFIER_KEY);
  }
}
