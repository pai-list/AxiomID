"use client";

export type UserAIProvider = "openrouter" | "gemini" | "groq";

export interface UserAIConfig {
  provider: UserAIProvider;
  apiKey: string;
  model: string;
  connectedAt: string;
}

export interface UserAIProviderMeta {
  id: UserAIProvider;
  name: string;
  defaultModel: string;
  freeModels: readonly string[];
  keyUrl: string;
  keyPlaceholder: string;
}

export const AURA_USER_AI_STORAGE_KEY = "aura_user_ai_config";
export const AURA_USER_AI_CHANGE_EVENT = "aura:user-ai-changed";

export const USER_AI_PROVIDERS: Record<UserAIProvider, UserAIProviderMeta> = {
  openrouter: {
    id: "openrouter",
    name: "OpenRouter",
    defaultModel: "openrouter/free",
    freeModels: [
      "openrouter/free",
      "google/gemini-2.5-flash:free",
      "meta-llama/llama-3.3-70b-instruct:free",
    ],
    keyUrl: "https://openrouter.ai/keys",
    keyPlaceholder: "sk-or-v1-...",
  },
  gemini: {
    id: "gemini",
    name: "Google Gemini",
    defaultModel: "gemini-2.5-flash",
    freeModels: ["gemini-2.5-flash", "gemini-2.5-flash-lite"],
    keyUrl: "https://aistudio.google.com/apikey",
    keyPlaceholder: "AIza...",
  },
  groq: {
    id: "groq",
    name: "Groq",
    defaultModel: "llama-3.3-70b-versatile",
    freeModels: ["llama-3.3-70b-versatile", "openai/gpt-oss-120b"],
    keyUrl: "https://console.groq.com/keys",
    keyPlaceholder: "gsk_...",
  },
};

export interface ChatMessageInput {
  role: "user" | "assistant" | "system";
  content: string;
}

export type UserAIChatResult =
  | { ok: true; text: string; model: string; latencyMs: number }
  | { ok: false; rateLimited: boolean; status: number; message: string };

function isUserAIProvider(value: unknown): value is UserAIProvider {
  return value === "openrouter" || value === "gemini" || value === "groq";
}

function notifyUserAIChange(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(AURA_USER_AI_CHANGE_EVENT));
}

/**
 * Read the user's client-side BYOK AI config from `localStorage`.
 * Never reads from or writes to any server database.
 */
export function getUserAIConfig(): UserAIConfig | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(AURA_USER_AI_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserAIConfig> | null;
    if (
      !parsed ||
      !isUserAIProvider(parsed.provider) ||
      typeof parsed.apiKey !== "string" ||
      !parsed.apiKey.trim()
    ) {
      return null;
    }
    return {
      provider: parsed.provider,
      apiKey: parsed.apiKey.trim(),
      model:
        typeof parsed.model === "string" && parsed.model.trim()
          ? parsed.model.trim()
          : USER_AI_PROVIDERS[parsed.provider].defaultModel,
      connectedAt:
        typeof parsed.connectedAt === "string" && parsed.connectedAt
          ? parsed.connectedAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Persist the user's AI key & provider choice strictly in browser `localStorage`.
 */
export function saveUserAIConfig(config: UserAIConfig): UserAIConfig {
  const normalized: UserAIConfig = {
    provider: config.provider,
    apiKey: config.apiKey.trim(),
    model: config.model.trim() || USER_AI_PROVIDERS[config.provider].defaultModel,
    connectedAt: config.connectedAt || new Date().toISOString(),
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        AURA_USER_AI_STORAGE_KEY,
        JSON.stringify(normalized),
      );
      notifyUserAIChange();
    } catch {
      // Ignore restricted storage mode
    }
  }
  return normalized;
}

/**
 * Disconnect and wipe the user's local AI key from browser `localStorage`.
 */
export function clearUserAIConfig(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(AURA_USER_AI_STORAGE_KEY);
    notifyUserAIChange();
  } catch {
    // Ignore restricted storage mode
  }
}

/**
 * Execute a chat completion directly from the browser using the user's own
 * free provider quota ($0 server cost, 0 server compute/tokens).
 */
export async function sendUserAIChat(
  config: UserAIConfig,
  messages: ChatMessageInput[],
): Promise<UserAIChatResult> {
  const started = Date.now();
  const apiKey = config.apiKey.trim();
  const model = config.model.trim() || USER_AI_PROVIDERS[config.provider].defaultModel;

  if (!apiKey) {
    return {
      ok: false,
      rateLimited: false,
      status: 401,
      message: "Missing API key. Connect a free AI provider to continue.",
    };
  }

  try {
    if (config.provider === "gemini") {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model,
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const contents = messages
        .filter((m) => m.role !== "system")
        .map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        }));

      const systemMsg = messages.find((m) => m.role === "system")?.content;
      const bodyPayload: Record<string, unknown> = { contents };
      if (systemMsg) {
        bodyPayload.systemInstruction = { parts: [{ text: systemMsg }] };
      }

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload),
      });
      const latencyMs = Math.max(1, Date.now() - started);
      const data = (await res.json().catch(() => null)) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        error?: { message?: string };
      } | null;

      if (!res.ok) {
        return {
          ok: false,
          rateLimited: res.status === 429,
          status: res.status,
          message:
            data?.error?.message ||
            (res.status === 429
              ? "Gemini free tier rate limit reached (429)."
              : `Gemini request failed (HTTP ${res.status}).`),
        };
      }

      const text =
        data?.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? "")
          .join("")
          .trim() || "";

      return { ok: true, text: text || "Empty response from Gemini.", model, latencyMs };
    }

    const endpoint =
      config.provider === "openrouter"
        ? "https://openrouter.ai/api/v1/chat/completions"
        : "https://api.groq.com/openai/v1/chat/completions";

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    };
    if (config.provider === "openrouter") {
      headers["HTTP-Referer"] = "https://axiomid.app";
      headers["X-Title"] = "AuraOS Eve AI Assistant";
    }

    const res = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        messages,
        max_tokens: 512,
      }),
    });
    const latencyMs = Math.max(1, Date.now() - started);
    const data = (await res.json().catch(() => null)) as {
      model?: string;
      choices?: Array<{ message?: { content?: string } }>;
      error?: { message?: string };
    } | null;

    if (!res.ok) {
      return {
        ok: false,
        rateLimited: res.status === 429,
        status: res.status,
        message:
          data?.error?.message ||
          (res.status === 429
            ? `${USER_AI_PROVIDERS[config.provider].name} rate limit reached (429).`
            : `${USER_AI_PROVIDERS[config.provider].name} request failed (HTTP ${res.status}).`),
      };
    }

    const text = data?.choices?.[0]?.message?.content?.trim() || "";
    return {
      ok: true,
      text: text || `Empty response from ${USER_AI_PROVIDERS[config.provider].name}.`,
      model: data?.model || model,
      latencyMs,
    };
  } catch (err) {
    return {
      ok: false,
      rateLimited: false,
      status: 0,
      message: err instanceof Error ? err.message : "Network error calling AI provider.",
    };
  }
}

/**
 * Test the user's configured AI provider & key directly from the browser.
 */
export async function testUserAIConnection(config: UserAIConfig): Promise<{
  ok: boolean;
  latencyMs: number;
  message: string;
  status?: number;
}> {
  const res = await sendUserAIChat(config, [
    { role: "user", content: "Reply with OK in one word." },
  ]);
  if (res.ok) {
    return {
      ok: true,
      latencyMs: res.latencyMs,
      message: `Connected (${res.model}) in ${res.latencyMs}ms`,
      status: 200,
    };
  }
  return {
    ok: false,
    latencyMs: 0,
    message: res.message,
    status: res.status,
  };
}
