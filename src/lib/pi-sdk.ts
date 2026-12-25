import { logger } from "@/lib/logger";

export enum PiSdkErrorCode {
  NOT_IN_PI_BROWSER = "NOT_IN_PI_BROWSER",
  SDK_NOT_AVAILABLE = "SDK_NOT_AVAILABLE",
  SDK_SCRIPT_LOAD_FAILED = "SDK_SCRIPT_LOAD_FAILED",
  SDK_SCRIPT_TIMEOUT = "SDK_SCRIPT_TIMEOUT",
  SDK_NOT_LOADED = "SDK_NOT_LOADED",
  AUTHENTICATION_FAILED = "AUTHENTICATION_FAILED",
  AUTHENTICATION_TIMEOUT = "AUTHENTICATION_TIMEOUT",
  GENERIC_ERROR = "GENERIC_ERROR",
}

export class PiSdkError extends Error {
  public readonly code: PiSdkErrorCode;
  public readonly originalError?: unknown;

  constructor(code: PiSdkErrorCode, message: string, originalError?: unknown) {
    super(message);
    this.name = "PiSdkError";
    this.code = code;
    this.originalError = originalError;
    Object.setPrototypeOf(this, PiSdkError.prototype);
  }
}

export interface PiSdkAuthResult {
  user: PiUser;
  token: string;
  stellarAddress?: string;
}

let isInitialized = false;
const initializedWindows = new WeakSet<Window>();

const DEFAULT_PINET_ORIGIN = "https://axiomid8992.pinet.com";
const DEFAULT_APP_HOST = "axiomid.app";

/**
 * Walks up same-origin parent frames to find the outermost AxiomID window.
 *
 * When `/dashboard/settings?embed=aura` runs inside an AuraOS desktop iframe,
 * `window.parent` is the same-origin AuraOS top-level shell (which sits directly
 * inside Pi Browser or the Pi Sandbox iframe). Running `Pi.init()` and
 * `Pi.authenticate()` on that host window ensures `@pi:app:sdk:*` postMessages
 * reach the Pi Browser / Pi Sandbox host instead of getting dropped by our own
 * desktop shell.
 */
export function getPiHostWindow(): Window | null {
  if (typeof window === "undefined") return null;
  let current: Window = window;
  try {
    const currentOrigin = window.location?.origin;
    if (!currentOrigin) return current;
    let depth = 0;
    while (current.parent && current.parent !== current && depth < 5) {
      depth++;
      try {
        if (current.parent.location?.origin === currentOrigin) {
          current = current.parent;
        } else {
          break;
        }
      } catch {
        // Cross-origin parent (e.g. sandbox.minepi.com) — stop walking
        break;
      }
    }
  } catch {
    return window;
  }
  return current;
}

/**
 * Returns `true` when running inside a same-origin AuraOS child iframe
 * (such as `/dashboard/settings?embed=aura`).
 */
export function isSameOriginChildFrame(): boolean {
  if (typeof window === "undefined") return false;
  const host = getPiHostWindow();
  return Boolean(host && host !== window);
}

/**
 * Builds canonical Pi Browser deep-link (`pi://`) and registered PiNet
 * (`https://axiomid8992.pinet.com`) URLs for any AxiomID path.
 */
export function buildPiBrowserUrls(targetPath = "/dashboard/settings"): {
  piNetUrl: string;
  piBrowserDeepLink: string;
  directHttpsUrl: string;
} {
  const normalizedPath = targetPath.startsWith("/") ? targetPath : `/${targetPath}`;
  const rawPiNet =
    process.env.NEXT_PUBLIC_PI_PINET_URL ||
    process.env.NEXT_PUBLIC_DEV_URL ||
    DEFAULT_PINET_ORIGIN;
  const safePiNetBase =
    rawPiNet.startsWith("https://") &&
    !rawPiNet.includes("localhost") &&
    !rawPiNet.includes("127.0.0.1")
      ? rawPiNet.replace(/\/+$/, "")
      : DEFAULT_PINET_ORIGIN;

  const rawSite = process.env.NEXT_PUBLIC_SITE_URL || `https://${DEFAULT_APP_HOST}`;
  const siteHost = safeGetHostname(rawSite);
  const appHost =
    siteHost && siteHost !== "localhost" && siteHost !== "127.0.0.1"
      ? siteHost
      : DEFAULT_APP_HOST;

  return {
    piNetUrl: `${safePiNetBase}${normalizedPath}`,
    piBrowserDeepLink: `pi://${appHost}${normalizedPath}`,
    directHttpsUrl: `https://${appHost}${normalizedPath}`,
  };
}

export function loadPiSdk(): Promise<unknown> {
  if (typeof window === "undefined" || typeof document === "undefined" || process.env.NODE_ENV === "test") {
    return Promise.resolve(null);
  }
  const hostWin = getPiHostWindow() ?? window;
  const hostDoc = hostWin.document ?? document;
  const win = hostWin as unknown as { Pi?: unknown };
  if (win.Pi) return Promise.resolve(win.Pi);

  return new Promise((resolve, reject) => {
    const existing = hostDoc.querySelector('script[src*="minepi.com/pi-sdk.js"]');
    if (existing) {
      let attempts = 0;
      const interval = setInterval(() => {
        attempts++;
        if (win.Pi) {
          clearInterval(interval);
          resolve(win.Pi);
        } else if (attempts > 50) {
          clearInterval(interval);
          reject(new PiSdkError(
            PiSdkErrorCode.SDK_SCRIPT_TIMEOUT,
            "Timeout waiting for existing Pi SDK script to load"
          ));
        }
      }, 100);
      return;
    }

    const script = hostDoc.createElement("script");
    script.src = "https://sdk.minepi.com/pi-sdk.js";
    // ponytail: SRI removed — Pi SDK updates without semver; stale hash silently blocks script load.
    // CSP + HTTPS provide sufficient integrity. Pi SDK is loaded from sdk.minepi.com which is
    // allowlisted in script-src, frame-src, and frame-ancestors CSP directives.
    script.async = true;
    script.onload = () => {
      if (win.Pi) {
        resolve(win.Pi);
      } else {
        reject(new PiSdkError(
          PiSdkErrorCode.SDK_NOT_AVAILABLE,
          "Pi SDK loaded but window.Pi is undefined"
        ));
      }
    };
    script.onerror = () => reject(new PiSdkError(
      PiSdkErrorCode.SDK_SCRIPT_LOAD_FAILED,
      "Failed to load Pi SDK script"
    ));
    hostDoc.head.appendChild(script);
  });
}

function extractErrorMessage(err: unknown, fallback = "Unknown error"): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "object" && err !== null && "message" in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === "string" && msg.trim().length > 0) return msg;
  }
  if (typeof err === "string" && err.trim().length > 0) return err;
  return fallback;
}

function safeGetHostname(urlStr: string): string {
  try {
    if (!urlStr || (!urlStr.startsWith("http://") && !urlStr.startsWith("https://"))) {
      return "";
    }
    return new URL(urlStr).hostname.toLowerCase();
  } catch {
    return "";
  }
}

function isSandboxHost(host: string): boolean {
  return host === "sandbox.minepi.com" || host.endsWith(".sandbox.minepi.com");
}

/**
 * Returns `true` when the current page (or its outermost same-origin AuraOS
 * host window) is loaded inside Pi's Desktop Sandbox iframe
 * (`https://sandbox.minepi.com`).
 *
 * Verified against `https://sdk.minepi.com/pi-sdk.js`:
 * `getHostPlatformURL()` returns `"https://sandbox.minepi.com"` ONLY when
 * `Pi.init({ version: "2.0", sandbox: true })` is called, and
 * `"https://app-cdn.minepi.com"` (or the `pinet.com` origin) when `sandbox: false`.
 */
export function isPiSandboxIframe(): boolean {
  if (typeof window === "undefined") return false;
  const targets: Window[] = [window];
  const hostWin = getPiHostWindow();
  if (hostWin && hostWin !== window) targets.push(hostWin);

  for (const target of targets) {
    try {
      if (target.self === target.top) continue;
      const doc = target === window && typeof document !== "undefined" ? document : target.document;
      const referrer = doc?.referrer || "";
      if (referrer && isSandboxHost(safeGetHostname(referrer))) {
        return true;
      }
      const ancestors = (target.location as (Location & { ancestorOrigins?: DOMStringList }) | undefined)?.ancestorOrigins;
      if (ancestors && ancestors.length > 0) {
        for (let i = 0; i < ancestors.length; i++) {
          if (isSandboxHost(safeGetHostname(ancestors[i]))) {
            return true;
          }
        }
      }
    } catch {
      // Ignore cross-origin frame access errors
    }
  }
  return false;
}

/**
 * Determines whether `Pi.init({ version: "2.0", sandbox })` should enable
 * Pi Desktop Sandbox transport (`sandbox: true` -> `https://sandbox.minepi.com`).
 *
 * Critical Pi SDK v2 invariant:
 * - Inside Pi Desktop Sandbox iframe (`sandbox.minepi.com`) -> MUST be `true`.
 * - Inside real Pi Browser (both Pi Testnet and Pi Mainnet apps) -> MUST be `false`.
 *   Testnet vs Mainnet in Pi Browser is controlled exclusively by the Pi Developer
 *   Portal app configuration and `PI_API_KEY`, never by `Pi.init({ sandbox: true })`.
 */
export function determineSandboxMode(): boolean {
  if (typeof window === "undefined" || !window.location) return false;
  if ((window as unknown as { __E2E_NO_SANDBOX__?: boolean }).__E2E_NO_SANDBOX__ === true) return false;

  // 1. Desktop Pi Sandbox iframe (`sandbox.minepi.com`) ALWAYS requires `sandbox: true`
  if (isPiSandboxIframe()) {
    return true;
  }

  // 2. Real Pi Browser / PiNet ALWAYS requires `sandbox: false` — even when
  //    `NEXT_PUBLIC_PI_NETWORK=testnet` or `NEXT_PUBLIC_PI_SANDBOX=true`.
  if (checkPiBrowser()) {
    return false;
  }

  // 3. Explicit URL query override (`?sandbox=true` / `?sandbox=false`) for local testing
  try {
    const params = new URLSearchParams(window.location.search);
    const sandboxParam = params.get("sandbox");
    if (sandboxParam === "true") return true;
    if (sandboxParam === "false") return false;
  } catch {}

  // 4. Explicit SDK sandbox env override (decoupled from NEXT_PUBLIC_PI_NETWORK)
  if (process.env.NEXT_PUBLIC_PI_SANDBOX !== undefined) {
    return process.env.NEXT_PUBLIC_PI_SANDBOX === "true";
  }

  const hostname = (window.location.hostname || "").toLowerCase();

  // 5. Production domains default to `sandbox: false`
  if (
    hostname === "axiomid.app" ||
    hostname.endsWith(".axiomid.app") ||
    hostname === "pinet.com" ||
    hostname.endsWith(".pinet.com")
  ) {
    return false;
  }

  // Staging/Dev fallback overrides
  if (process.env.NEXT_PUBLIC_SANDBOX_OVERRIDE === "true") {
    return true;
  }
  if (process.env.NEXT_PUBLIC_SANDBOX_OVERRIDE === "false") {
    return false;
  }

  // Local network / LAN sandboxing standard fallback
  if (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.startsWith("192.168.") ||
    hostname.startsWith("10.")
  ) {
    return true;
  }
  if (hostname.includes("staging")) {
    return true;
  }

  return false;
}

export async function ensurePiInitialized(pushLog?: (msg: string) => void): Promise<unknown> {
  if (typeof window === "undefined") return null;
  const hostWin = getPiHostWindow() ?? window;
  const win = hostWin as unknown as {
    Pi?: { init: (args: { version: string; sandbox: boolean }) => void };
    __AXIOM_PI_SDK_INIT__?: boolean;
  };

  if (process.env.NODE_ENV === "test" && win.Pi) {
    return win.Pi;
  }

  pushLog?.("Loading Pi SDK script...");
  const Pi = await loadPiSdk();
  if (!Pi) {
    if (win.Pi) return win.Pi;
    throw new PiSdkError(
      PiSdkErrorCode.SDK_NOT_AVAILABLE,
      "Pi SDK is not available in this environment."
    );
  }

  const piInstance = Pi as { init: (args: { version: string; sandbox: boolean }) => void };
  const alreadyInit = Boolean(win.__AXIOM_PI_SDK_INIT__) || (isInitialized && initializedWindows.has(hostWin));

  if (!alreadyInit) {
    try {
      pushLog?.("Initializing Pi SDK v2.0...");
      const sandbox = determineSandboxMode();
      piInstance.init({
        version: "2.0",
        sandbox,
      });
      isInitialized = true;
      initializedWindows.add(hostWin);
      win.__AXIOM_PI_SDK_INIT__ = true;
      pushLog?.("Pi SDK initialized successfully.");
    } catch (err: unknown) {
      const errMsg = extractErrorMessage(err, String(err));
      if (errMsg.includes("already initialized")) {
        isInitialized = true;
        initializedWindows.add(hostWin);
        win.__AXIOM_PI_SDK_INIT__ = true;
        pushLog?.("Pi SDK was already initialized.");
      } else {
        // A genuine init failure: surface it instead of returning an
        // uninitialized SDK that callers would treat as usable.
        pushLog?.(`Pi SDK init failed: ${errMsg}`);
        throw new PiSdkError(
          PiSdkErrorCode.SDK_NOT_AVAILABLE,
          `Pi SDK initialization failed: ${errMsg}`,
          err
        );
      }
    }
  }
  return Pi;
}

function isPiHostDomain(host: string): boolean {
  return (
    host === "minepi.com" ||
    host.endsWith(".minepi.com") ||
    host === "pinet.com" ||
    host.endsWith(".pinet.com")
  );
}

export function checkPiBrowser(): boolean {
  if (typeof window === "undefined") return false;
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  // Match both "Pi Browser" and mobile WebView "PiBrowser/x.y" (no space)
  if (/Pi\s?Browser|minepi|PiApp/i.test(ua)) return true;

  const targets: Window[] = [window];
  const hostWin = getPiHostWindow();
  if (hostWin && hostWin !== window) targets.push(hostWin);

  for (const target of targets) {
    try {
      if (target.self !== target.top) {
        const doc = target === window && typeof document !== "undefined" ? document : target.document;
        const referrer = doc?.referrer || "";
        if (referrer) {
          const referrerHost = safeGetHostname(referrer);
          if (isPiHostDomain(referrerHost)) return true;
        }
        const ancestors = (target.location as (Location & { ancestorOrigins?: DOMStringList }) | undefined)?.ancestorOrigins;
        if (ancestors && ancestors.length > 0) {
          for (let i = 0; i < ancestors.length; i++) {
            if (isPiHostDomain(safeGetHostname(ancestors[i]))) return true;
          }
        }
      }
    } catch {}
    try {
      if (typeof target.location !== "undefined" && target.location?.hostname) {
        const host = target.location.hostname.toLowerCase();
        if (isPiHostDomain(host)) return true;
      }
    } catch {}
  }
  return false;
}

/**
 * Authenticates the user with the Pi Browser wallet.
 *
 * @param pushLog - Optional callback for logging progress messages
 * @returns An object containing the authenticated user information and access token
 * @throws PiSdkError if authentication fails or the Pi Browser environment is not available
 */
export async function connectPi(pushLog?: (msg: string) => void): Promise<PiSdkAuthResult> {
  try {
    pushLog?.("[DEBUG] Starting Pi authentication flow...");
    
    if (typeof window === "undefined") {
      pushLog?.("[DEBUG] Not in browser environment");
      throw new PiSdkError(
        PiSdkErrorCode.NOT_IN_PI_BROWSER,
        "Pi Browser required. Pi SDK authenticate function not available."
      );
    }

    pushLog?.("[DEBUG] Browser environment detected — loading Pi SDK...");
    const Pi = await ensurePiInitialized(pushLog);

    const piInstance = Pi as { authenticate: (scopes: string[], onIncompletePaymentFound: (payment: PiPaymentDTO) => void) => Promise<unknown> };
    if (piInstance && typeof piInstance.authenticate === "function") {
      pushLog?.("[DEBUG] Pi SDK loaded successfully");
      pushLog?.(`[DEBUG] Sandbox mode: ${determineSandboxMode()}`);
      pushLog?.("[DEBUG] Environment variables check:");
      pushLog?.(`[DEBUG]   NEXT_PUBLIC_PI_NETWORK: ${process.env.NEXT_PUBLIC_PI_NETWORK ?? "not set"}`);
      pushLog?.(`[DEBUG]   NEXT_PUBLIC_PI_SANDBOX: ${process.env.NEXT_PUBLIC_PI_SANDBOX ?? "not set"}`);
      pushLog?.(`[DEBUG]   NEXT_PUBLIC_PI_OAUTH_CLIENT_ID: ${process.env.NEXT_PUBLIC_PI_OAUTH_CLIENT_ID ? "set" : "not set"}`);
      pushLog?.("[DEBUG] Requesting Pi authentication token...");

      const onIncompletePaymentFound = async (payment: PiPaymentDTO) => {
        logger.info("[Pi Auth] Incomplete payment found:", payment);
        pushLog?.("Incomplete payment detected — resolving...");

        // Pi SDK provides payment.status to know what steps remain
        if (payment.status?.developer_completed) {
          pushLog?.("Payment already completed — skipping.");
          return;
        }

        const paymentId = payment.identifier;
        const txid = payment.transaction?.txid || "";

        try {
          const headers: Record<string, string> = { "Content-Type": "application/json" };
          const token = typeof window !== "undefined" ? window.localStorage.getItem("pi_access_token") : null;
          if (token) headers["Authorization"] = `Bearer ${token}`;

          // Step 1: Approve if not yet approved
          if (!payment.status?.developer_approved) {
            pushLog?.("Approving incomplete payment...");
            const approveRes = await fetch("/api/pi/payment/approve", {
              method: "POST",
              headers,
              body: JSON.stringify({ paymentId }),
            });
            if (!approveRes.ok) {
              logger.error("[Pi Auth] Incomplete payment approval failed:", approveRes.status);
              pushLog?.("Failed to approve incomplete payment.");
              return;
            }
            pushLog?.("Payment approved.");
          }

          // Step 2: Complete the payment
          pushLog?.("Completing payment...");
          const completeRes = await fetch("/api/pi/payment/complete", {
            method: "POST",
            headers,
            body: JSON.stringify({ paymentId, txid }),
          });
          if (completeRes.ok) {
            pushLog?.("Incomplete payment resolved successfully.");
          } else {
            logger.error("[Pi Auth] Incomplete payment completion failed:", completeRes.status);
            pushLog?.("Failed to complete incomplete payment.");
          }
        } catch (err) {
          logger.error("[Pi Auth] Incomplete payment resolution error:", err);
        }
      };

      // Defensive: authenticate() can reject with "SDK was not initialized" if
      // the module-scoped init guard is stale relative to the actual SDK
      // instance (e.g. after a script reload). If that specific error occurs,
      // force a re-init and retry authentication exactly once.
      const authenticateWithTimeout = () => {
        let timer: ReturnType<typeof setTimeout>;
        const timeout = new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new PiSdkError(
            PiSdkErrorCode.AUTHENTICATION_TIMEOUT,
            "Pi authentication timed out"
          )), 45000);
        });
        // Clear the timer once the race settles so the loser's timer does not
        // keep running (and, on the timeout branch, does not reject an
        // unobserved promise on a subsequent retry).
        return Promise.race([
          piInstance.authenticate(["username", "payments", "wallet_address"], onIncompletePaymentFound),
          timeout,
        ]).finally(() => clearTimeout(timer));
      };

      let result: { user: { uid: string; username: string; name: string; stellarAddress?: string }; accessToken: string };
      try {
        pushLog?.("[DEBUG] Calling Pi.authenticate() with timeout (45s)...");
        result = await authenticateWithTimeout() as typeof result;
        pushLog?.("[DEBUG] Pi.authenticate() returned successfully");
      } catch (authErr) {
        const authMsg = extractErrorMessage(authErr, String(authErr));
        pushLog?.(`[DEBUG] Authentication error: ${authMsg}`);
        if (/not\s*initialized|init\(\)/i.test(authMsg)) {
          pushLog?.("[DEBUG] Pi SDK reported not initialized — re-initializing and retrying...");
          isInitialized = false;
          const hostWin = getPiHostWindow() ?? window;
          initializedWindows.delete(hostWin);
          delete (hostWin as unknown as { __AXIOM_PI_SDK_INIT__?: boolean }).__AXIOM_PI_SDK_INIT__;
          await ensurePiInitialized(pushLog);
          result = await authenticateWithTimeout() as typeof result;
        } else {
          throw authErr;
        }
      }

      if (!result?.user) {
        pushLog?.("[DEBUG] Authentication failed - no user data received");
        throw new PiSdkError(
          PiSdkErrorCode.AUTHENTICATION_FAILED,
          "Authentication failed - no user data received"
        );
      }
      pushLog?.(`[DEBUG] User data received (uid: ${result.user.uid.substring(0, 8)}..., username: ${result.user.username || 'unspecified'})`);
      
      if (!result.accessToken) {
        pushLog?.("[DEBUG] Authentication failed - no token received");
        throw new PiSdkError(
          PiSdkErrorCode.AUTHENTICATION_FAILED,
          "Authentication failed - no token received"
        );
      }
      pushLog?.(`[DEBUG] Access token received (length: ${result.accessToken.length})`);
      pushLog?.(`Authenticated: ${result.user.name || result.user.uid}`);
      if (!result.user.uid) {
        throw new PiSdkError(
          PiSdkErrorCode.AUTHENTICATION_FAILED,
          "Authentication failed - no UID received from Pi SDK"
        );
      }
      return {
        user: {
          uid: result.user.uid,
          username: result.user.username ?? result.user.name,
          name: result.user.name,
          stellarAddress: result.user.stellarAddress,
        },
        token: result.accessToken,
        stellarAddress: result.user.stellarAddress,
      };
    }
    pushLog?.("[DEBUG] Pi SDK authenticate function not available");
    throw new PiSdkError(
      PiSdkErrorCode.NOT_IN_PI_BROWSER,
      "Pi Browser required. Pi SDK authenticate function not available."
    );
  } catch (error) {
    // If it's already a PiSdkError, re-throw it
    if (error instanceof PiSdkError) {
      pushLog?.(`[DEBUG] PiSdkError: ${error.code} - ${error.message}`);
      throw error;
    }
    const message = extractErrorMessage(error, "Unknown error");
    pushLog?.(`[DEBUG] Generic error: ${message}`);
    pushLog?.(`Auth error: ${message}`);
    throw new PiSdkError(
      PiSdkErrorCode.GENERIC_ERROR,
      `Pi authentication failed: ${message}`,
      error
    );
  }
}

export function isPiSdkLoaded(): boolean {
  if (typeof window === "undefined") return false;
  const hostWin = getPiHostWindow() ?? window;
  return !!(hostWin.Pi && typeof hostWin.Pi.authenticate === "function");
}

function assertPiSdkLoaded(): void {
  if (!isPiSdkLoaded()) {
    throw new PiSdkError(
      PiSdkErrorCode.SDK_NOT_LOADED,
      "Pi SDK not loaded"
    );
  }
}

export async function runWalletTest(pushLog?: (msg: string) => void): Promise<void> {
  assertPiSdkLoaded();
  try {
    const hostWin = getPiHostWindow() ?? (typeof window !== "undefined" ? window : null);
    if (hostWin && typeof hostWin.Pi?.authenticate === "function") {
      const result = await hostWin.Pi.authenticate(["username"], (payment: PiPaymentDTO) => {
        logger.info("[Pi Wallet Test] Incomplete payment found:", payment);
      }) as unknown as PiSdkAuthResult;
      pushLog?.(`Wallet test passed: ${result?.user?.username || result?.user?.uid || "unknown"}`);
      return;
    }
    throw new PiSdkError(
      PiSdkErrorCode.NOT_IN_PI_BROWSER,
      "Pi Browser required for wallet test"
    );
  } catch (error) {
    const message = extractErrorMessage(error, "Wallet test failed");
    pushLog?.(`Wallet test failed: ${message}`);
    throw error;
  }
}

function readStoredPiToken(): string | null {
  try {
    return typeof window !== "undefined" ? window.localStorage.getItem("pi_access_token") : null;
  } catch {
    return null;
  }
}

function extractApiErrorMessage(body: unknown, fallback: string): string {
  if (typeof body === "object" && body !== null) {
    const rec = body as Record<string, unknown>;
    if (typeof rec.message === "string" && rec.message.trim().length > 0) return rec.message;
    if (typeof rec.error === "string" && rec.error.trim().length > 0) return rec.error;
  }
  return fallback;
}

export async function createPiPayment(amount: number, memo: string, metadata?: Record<string, unknown>): Promise<string> {
  assertPiSdkLoaded();
  const hostWin = getPiHostWindow() ?? window;
  const token = readStoredPiToken();

  return new Promise((resolve, reject) => {
    let settled = false;
    const resolveOnce = (value: string) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const rejectOnce = (err: PiSdkError) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    try {
      hostWin.Pi!.createPayment(
        {
          amount,
          memo,
          metadata: metadata || {},
        },
        {
          onReadyForServerApproval: async (paymentId: string) => {
            try {
              const headers: Record<string, string> = { "Content-Type": "application/json" };
              if (token) headers["Authorization"] = `Bearer ${token}`;
              const response = await fetch("/api/pi/payment/approve", {
                method: "POST",
                headers,
                body: JSON.stringify({ paymentId }),
              });
              if (!response.ok) {
                const body: unknown = await response.json().catch(() => ({}));
                const msg = extractApiErrorMessage(body, response.statusText || `HTTP ${response.status}`);
                logger.error("[Pi Payment] Server approval failed:", msg);
                rejectOnce(new PiSdkError(PiSdkErrorCode.GENERIC_ERROR, `Server approval failed: ${msg}`));
              }
            } catch (err) {
              const msg = err instanceof Error ? err.message : String(err);
              logger.error("[Pi Payment] Server approval error:", err);
              rejectOnce(new PiSdkError(PiSdkErrorCode.GENERIC_ERROR, `Server approval error: ${msg}`, err));
            }
          },
          onReadyForServerCompletion: async (paymentId: string, txid: string) => {
            try {
              const headers: Record<string, string> = { "Content-Type": "application/json" };
              if (token) headers["Authorization"] = `Bearer ${token}`;
              const response = await fetch("/api/pi/payment/complete", {
                method: "POST",
                headers,
                body: JSON.stringify({ paymentId, txid }),
              });
              if (!response.ok) {
                const body: unknown = await response.json().catch(() => ({}));
                const msg = extractApiErrorMessage(body, response.statusText || `HTTP ${response.status}`);
                logger.error("[Pi Payment] Server completion failed:", body);
                rejectOnce(new PiSdkError(PiSdkErrorCode.GENERIC_ERROR, `Server completion failed: ${msg}`));
                return;
              }
            } catch (err) {
              logger.error("[Pi Payment] Server completion error:", err);
              rejectOnce(
                new PiSdkError(
                  PiSdkErrorCode.GENERIC_ERROR,
                  `Server completion error: ${err instanceof Error ? err.message : String(err)}`,
                  err
                )
              );
              return;
            }
            resolveOnce(txid);
          },
          onError: (error: Error) => {
            logger.error("[Pi Payment] Error:", error);
            rejectOnce(
              new PiSdkError(
                PiSdkErrorCode.GENERIC_ERROR,
                `Payment failed: ${extractErrorMessage(error, "Payment error")}`,
                error
              )
            );
          },
          onCancel: () => {
            logger.info("[Pi Payment] Payment cancelled by user");
            rejectOnce(
              new PiSdkError(
                PiSdkErrorCode.GENERIC_ERROR,
                "Payment cancelled by user"
              )
            );
          },
        }
      );
    } catch (err) {
      const msg = extractErrorMessage(err, String(err));
      logger.error("[Pi Payment] createPayment invocation failed:", err);
      rejectOnce(new PiSdkError(PiSdkErrorCode.GENERIC_ERROR, `Payment failed: ${msg}`, err));
    }
  });
}

export async function showRewardedAd(pushLog?: (msg: string) => void): Promise<{ success: boolean; adId?: string }> {
  assertPiSdkLoaded();
  try {
    const hostWin = getPiHostWindow() ?? (typeof window !== "undefined" ? window : null);
    const pi = hostWin?.Pi;
    if (pi && typeof pi.Ads?.showAd === "function") {
      pushLog?.("Initializing rewarded ad request...");

      if (typeof pi.nativeFeaturesList === "function") {
        const supportedFeatures = await pi.nativeFeaturesList().catch(() => null);
        if (Array.isArray(supportedFeatures) && !supportedFeatures.includes("ad_network")) {
          throw new PiSdkError(
            PiSdkErrorCode.SDK_NOT_AVAILABLE,
            "Pi Ad Network is not supported in this Pi Browser version"
          );
        }
      }

      // Pi SDK v2 returns `{ type: "rewarded", ready: boolean }` (while older mocks may return boolean).
      const readyResult = await pi.Ads.isAdReady("rewarded");
      const isReady = typeof readyResult === "boolean" ? readyResult : Boolean(readyResult?.ready);

      if (!isReady) {
        pushLog?.("Ad not cached. Requesting ad load...");
        const requestResult = await pi.Ads.requestAd("rewarded");
        if (
          requestResult &&
          typeof requestResult === "object" &&
          "result" in requestResult &&
          requestResult.result !== "AD_LOADED"
        ) {
          throw new PiSdkError(
            PiSdkErrorCode.GENERIC_ERROR,
            `Rewarded ad could not be loaded: ${requestResult.result}`
          );
        }
      }

      pushLog?.("Displaying rewarded ad...");
      const response = await pi.Ads.showAd("rewarded");

      if (response.result === "AD_REWARDED") {
        pushLog?.(`Ad watched successfully! adId: ${response.adId || "none"}`);
        return { success: true, adId: response.adId };
      } else if (response.result === "AD_CLOSED") {
        pushLog?.("Ad was closed before completion.");
        return { success: false };
      } else {
        throw new PiSdkError(
          PiSdkErrorCode.GENERIC_ERROR,
          `Ad playback error occurred: ${response.result}`
        );
      }
    }
    throw new PiSdkError(
      PiSdkErrorCode.NOT_IN_PI_BROWSER,
      "Pi Browser and SDK required to display ads"
    );
  } catch (error) {
    const message = extractErrorMessage(error, "Ad display failed");
    pushLog?.(`Ad error: ${message}`);
    throw error;
  }
}

