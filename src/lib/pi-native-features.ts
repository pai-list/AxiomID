/**
 * Pi Browser Native Feature wrappers (Pi SDK v2).
 *
 * Uses official top-level `window.Pi.openShareDialog(title, message)` and
 * `window.Pi.nativeFeaturesList()` APIs, with graceful Web API fallbacks
 * (`navigator.share`, `navigator.clipboard`) outside Pi Browser.
 */

import { logger } from "@/lib/logger";

/**
 * Query supported native capabilities from Pi Browser (`Pi.nativeFeaturesList()`).
 * Returns an empty array outside Pi Browser or if the API is unavailable.
 */
export async function getPiNativeFeatures(): Promise<string[]> {
  if (typeof window === "undefined") return [];
  const pi = window.Pi;
  if (typeof pi?.nativeFeaturesList !== "function") return [];

  try {
    const features = await pi.nativeFeaturesList();
    return Array.isArray(features) ? features.filter((f): f is string => typeof f === "string") : [];
  } catch (err) {
    logger.warn("[Pi Native] nativeFeaturesList failed:", err);
    return [];
  }
}

/**
 * Check whether a specific Pi Browser native feature (e.g. "ad_network",
 * "inline_media", "request_permission") is supported in the current session.
 */
export async function isPiFeatureSupported(feature: string): Promise<boolean> {
  const features = await getPiNativeFeatures();
  return features.includes(feature);
}

/**
 * Open Pi Browser's native share dialog (`Pi.openShareDialog(title, message)`).
 *
 * Falls back to `navigator.share` → `navigator.clipboard` when running outside
 * Pi Browser or if the native share sheet fails.
 */
export async function sharePassport(data: {
  title: string;
  text: string;
  url: string;
}): Promise<void> {
  if (typeof window === "undefined") return;

  const trimmedText = data.text.trim();
  const message = trimmedText
    ? trimmedText.includes(data.url)
      ? trimmedText
      : `${trimmedText}\n${data.url}`
    : data.url;

  const pi = window.Pi;
  if (typeof pi?.openShareDialog === "function") {
    try {
      await pi.openShareDialog(data.title, message);
      return;
    } catch (err) {
      logger.warn("[Pi Native] openShareDialog failed, falling back:", err);
    }
  }

  // Fallback: Web Share API → clipboard
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    await navigator.share(data);
    return;
  }

  if (typeof navigator !== "undefined" && typeof navigator.clipboard?.writeText === "function") {
    await navigator.clipboard.writeText(data.url);
  }
}

/**
 * Pi SDK v2 does not expose a native KYC consent dialog API.
 * Retained for backwards compatibility: returns `null` so callers proceed
 * with their standard web consent / server verification flow.
 */
export async function requestKycConsent(_data: {
  header: string;
  description: string;
  consentItems: { label: string; value: boolean }[];
}): Promise<Record<string, boolean> | null> {
  if (typeof window === "undefined") return null;
  return null;
}
