/**
 * Pi Network payment network classification helpers.
 *
 * Pi Platform API v2 PaymentDTO includes a `network` field:
 * - `"Pi Network"` (or `"Pi Mainnet"`): real Mainnet payment (requires Pi KYC).
 * - `"Pi Testnet"`: Sandbox / Testnet payment (does NOT prove real Mainnet KYC).
 */

export function isPiTestnetNetwork(network?: string | null): boolean {
  if (!network) return false;
  const normalized = network.trim().toLowerCase();
  return normalized.includes("testnet") || normalized.includes("sandbox");
}

export function isPiMainnetPayment(network?: string | null): boolean {
  if (!network) return false;
  if (isPiTestnetNetwork(network)) return false;
  const normalized = network.trim().toLowerCase();
  return (
    normalized === "pi network" ||
    normalized === "pi mainnet" ||
    normalized === "mainnet"
  );
}

export function resolvePiPaymentNetwork(
  apiNetwork?: unknown,
  fallbackNetwork?: string | null
): string {
  if (typeof apiNetwork === "string" && apiNetwork.trim().length > 0) {
    return apiNetwork.trim();
  }
  if (typeof fallbackNetwork === "string" && fallbackNetwork.trim().length > 0) {
    return fallbackNetwork.trim();
  }
  const envNet = process.env.NEXT_PUBLIC_PI_NETWORK?.toLowerCase();
  if (envNet === "testnet" || process.env.NEXT_PUBLIC_PI_SANDBOX === "true") {
    return "Pi Testnet";
  }
  return "Pi Network";
}
