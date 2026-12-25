import { logger } from "@/lib/logger";

const PI_API_ORIGIN = "https://api.minepi.com";
const SAFE_PI_PAYMENT_ID_RE = /^[A-Za-z0-9_-]{3,128}$/;

/**
 * Sanitizes a Pi Platform API key loaded from environment variables:
 * trims whitespace/newlines, strips wrapping quotes, and removes any accidental
 * leading "Key " prefix so headers never send "Authorization: Key Key ...".
 */
export function sanitizePiApiKey(raw: string): string {
  return raw
    .replace(/[\r\n]+/g, "")
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/^Key\s+/i, "")
    .trim();
}

function assertSafePaymentId(paymentId: string): string {
  const trimmed = paymentId.trim();
  if (!SAFE_PI_PAYMENT_ID_RE.test(trimmed)) {
    throw new PimaticApiError(400, "Invalid Pi payment identifier");
  }
  return trimmed;
}

function buildPiPaymentUrl(paymentId: string, action?: "approve" | "complete"): string {
  const safeId = assertSafePaymentId(paymentId);
  const path = action ? `/v2/payments/${safeId}/${action}` : `/v2/payments/${safeId}`;
  return new URL(path, PI_API_ORIGIN).toString();
}

function assertPiPlatformUrl(url: string): string {
  const parsed = new URL(url);
  if (
    parsed.protocol !== "https:" ||
    parsed.hostname !== "api.minepi.com" ||
    !parsed.pathname.startsWith("/v2/payments/") ||
    parsed.pathname.includes("..")
  ) {
    throw new PimaticApiError(400, "Disallowed Pi Platform API URL");
  }
  return parsed.toString();
}

export interface PiPlatformPayment {
  identifier: string;
  user_uid: string;
  amount: number;
  memo?: string;
  network?: string;
  metadata?: Record<string, unknown>;
  status?: {
    developer_approved?: boolean;
    transaction_verified?: boolean;
    developer_completed?: boolean;
    cancelled?: boolean;
    user_cancelled?: boolean;
  };
  transaction?: {
    txid?: string;
    verified?: boolean;
  } | null;
}

export class PimaticApiError extends Error {
  public readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "PimaticApiError";
    this.status = status;
  }
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || (status >= 500 && status <= 599);
}

/**
 * Calls the Pi Platform API with bounded retries on transient 429/5xx or network errors.
 * Prevents spurious Incomplete Payment states caused by brief upstream hiccups.
 */
export async function fetchPiApiWithRetry(
  url: string,
  init: RequestInit,
  maxRetries = process.env.NODE_ENV === "test" ? 0 : 2,
): Promise<Response> {
  const validatedUrl = assertPiPlatformUrl(url);
  let lastError: unknown = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(validatedUrl, {
        ...init,
        signal: init.signal ?? AbortSignal.timeout(10000),
      });

      if (response.ok || !isRetryableStatus(response.status) || attempt === maxRetries) {
        return response;
      }

      logger.warn(
        `[Pimatic] Transient Pi API ${response.status} on ${url} (attempt ${attempt + 1}/${maxRetries + 1})`,
      );
      await response.body?.cancel().catch(() => {});
    } catch (err) {
      lastError = err;
      if (attempt === maxRetries) {
        throw err;
      }
      logger.warn(
        `[Pimatic] Network error on ${url} (attempt ${attempt + 1}/${maxRetries + 1}):`,
        err instanceof Error ? err.message : String(err),
      );
    }

    await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)));
  }

  throw lastError instanceof Error ? lastError : new Error("Pi API request failed");
}

async function readTruncatedErrorBody(res: Response): Promise<string> {
  try {
    if (typeof res.text === "function") return (await res.text()).slice(0, 300);
    if (typeof res.json === "function") return JSON.stringify(await res.json()).slice(0, 300);
  } catch {
    // ignore unreadable error body
  }
  return "";
}

export async function pimaticGetPayment(
  paymentId: string,
  apiKey: string,
  maxRetries?: number,
): Promise<PiPlatformPayment> {
  const cleanKey = sanitizePiApiKey(apiKey);
  const res = await fetchPiApiWithRetry(
    buildPiPaymentUrl(paymentId),
    {
      method: "GET",
      headers: { Authorization: `Key ${cleanKey}` },
    },
    maxRetries,
  );

  if (!res.ok) {
    const errText = await readTruncatedErrorBody(res);
    logger.error("[Pimatic] Pi API get payment failed:", res.status, errText);
    throw new PimaticApiError(res.status, `Failed to retrieve payment: ${res.status}`);
  }

  return (await res.json()) as PiPlatformPayment;
}

/**
 * Idempotent Pimatic server approval:
 * 1. Fetches canonical payment state from Pi Platform API
 * 2. Verifies payer UID matches authenticated Pioneer (caller checks IDOR)
 * 3. Only calls `/approve` if `developer_approved` is not yet true
 */
export async function pimaticApprovePayment(params: {
  paymentId: string;
  apiKey: string;
  expectedPiUid: string;
  maxRetries?: number;
}): Promise<{ paymentData: PiPlatformPayment; alreadyApproved: boolean }> {
  const paymentData = await pimaticGetPayment(params.paymentId, params.apiKey, params.maxRetries);

  if (!params.expectedPiUid || paymentData.user_uid !== params.expectedPiUid) {
    throw new PimaticApiError(403, "Payment payer UID does not match authenticated user");
  }

  if (paymentData.status?.developer_approved) {
    return { paymentData, alreadyApproved: true };
  }

  const cleanKey = sanitizePiApiKey(params.apiKey);
  const approveRes = await fetchPiApiWithRetry(
    buildPiPaymentUrl(params.paymentId, "approve"),
    {
      method: "POST",
      headers: {
        Authorization: `Key ${cleanKey}`,
        "Content-Type": "application/json",
      },
    },
    params.maxRetries,
  );

  if (!approveRes.ok) {
    const errText = await readTruncatedErrorBody(approveRes);
    logger.error("[Pimatic] Pi API approve failed:", approveRes.status, errText);
    throw new PimaticApiError(approveRes.status, `Pi API error: ${approveRes.status}`);
  }

  await approveRes.json().catch(() => ({}));
  return { paymentData, alreadyApproved: false };
}

/**
 * Idempotent Pimatic server completion:
 * Calls `/complete` with retry protection and gracefully handles payments
 * already marked `developer_completed` on Pi's servers.
 */
export async function pimaticCompletePayment(params: {
  paymentId: string;
  txid: string;
  apiKey: string;
  maxRetries?: number;
}): Promise<{ alreadyCompleted: boolean; data: { network?: unknown } & Record<string, unknown> }> {
  const cleanKey = sanitizePiApiKey(params.apiKey);
  const completeRes = await fetchPiApiWithRetry(
    buildPiPaymentUrl(params.paymentId, "complete"),
    {
      method: "POST",
      headers: {
        Authorization: `Key ${cleanKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ txid: params.txid }),
    },
    params.maxRetries,
  );

  if (completeRes.ok) {
    const data = (await completeRes.json().catch(() => ({}))) as Record<string, unknown>;
    return { alreadyCompleted: false, data };
  }

  // Check if Pi already completed it (e.g. from a racing client retry)
  if (completeRes.status === 400 || completeRes.status === 409) {
    const latest = await pimaticGetPayment(params.paymentId, cleanKey, params.maxRetries).catch(() => null);
    if (latest?.status?.developer_completed) {
      return { alreadyCompleted: true, data: latest as unknown as Record<string, unknown> };
    }
  }

  const errText = await readTruncatedErrorBody(completeRes);
  logger.error("[Pimatic] Pi API complete failed:", completeRes.status, errText);
  throw new PimaticApiError(completeRes.status, `Pi API error: ${completeRes.status}`);
}
