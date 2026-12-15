/**
 * @jest-environment jsdom
 */

import {
  getPiNativeFeatures,
  isPiFeatureSupported,
  sharePassport,
  requestKycConsent,
} from "@/lib/pi-native-features";

describe("pi-native-features (Pi SDK v2)", () => {
  const originalShare = navigator.share;
  const originalClipboard = navigator.clipboard;

  beforeEach(() => {
    jest.clearAllMocks();
    delete window.Pi;
  });

  afterEach(() => {
    delete window.Pi;
    Object.defineProperty(navigator, "share", { value: originalShare, configurable: true, writable: true });
    Object.defineProperty(navigator, "clipboard", { value: originalClipboard, configurable: true, writable: true });
  });

  it("calls official top-level window.Pi.openShareDialog(title, message)", async () => {
    const openShareDialog = jest.fn();
    window.Pi = {
      init: jest.fn(),
      authenticate: jest.fn(),
      createPayment: jest.fn(),
      openShareDialog,
      Ads: { isAdReady: jest.fn(), requestAd: jest.fn(), showAd: jest.fn() },
    };

    await sharePassport({
      title: "My Axiom Passport",
      text: "Verify my identity",
      url: "https://axiomid.app/passport/alice",
    });

    expect(openShareDialog).toHaveBeenCalledWith(
      "My Axiom Passport",
      "Verify my identity\nhttps://axiomid.app/passport/alice"
    );
  });

  it("does not duplicate url in message when text already contains url", async () => {
    const openShareDialog = jest.fn();
    window.Pi = {
      init: jest.fn(),
      authenticate: jest.fn(),
      createPayment: jest.fn(),
      openShareDialog,
      Ads: { isAdReady: jest.fn(), requestAd: jest.fn(), showAd: jest.fn() },
    };

    await sharePassport({
      title: "Passport",
      text: "Check https://axiomid.app/passport/alice",
      url: "https://axiomid.app/passport/alice",
    });

    expect(openShareDialog).toHaveBeenCalledWith(
      "Passport",
      "Check https://axiomid.app/passport/alice"
    );
  });

  it("falls back to navigator.share and then clipboard outside Pi Browser", async () => {
    const shareMock = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { value: shareMock, configurable: true, writable: true });

    await sharePassport({
      title: "Passport",
      text: "Hello",
      url: "https://axiomid.app/passport/bob",
    });

    expect(shareMock).toHaveBeenCalledWith({
      title: "Passport",
      text: "Hello",
      url: "https://axiomid.app/passport/bob",
    });

    Object.defineProperty(navigator, "share", { value: undefined, configurable: true, writable: true });
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true, writable: true });

    await sharePassport({
      title: "Passport",
      text: "Hello",
      url: "https://axiomid.app/passport/bob",
    });

    expect(writeText).toHaveBeenCalledWith("https://axiomid.app/passport/bob");
  });

  it("reads supported capabilities from window.Pi.nativeFeaturesList()", async () => {
    window.Pi = {
      init: jest.fn(),
      authenticate: jest.fn(),
      createPayment: jest.fn(),
      nativeFeaturesList: jest.fn().mockResolvedValue(["inline_media", "ad_network"]),
      Ads: { isAdReady: jest.fn(), requestAd: jest.fn(), showAd: jest.fn() },
    };

    await expect(getPiNativeFeatures()).resolves.toEqual(["inline_media", "ad_network"]);
    await expect(isPiFeatureSupported("ad_network")).resolves.toBe(true);
    await expect(isPiFeatureSupported("unknown_feature")).resolves.toBe(false);
  });

  it("returns empty features outside Pi Browser and null for requestKycConsent", async () => {
    await expect(getPiNativeFeatures()).resolves.toEqual([]);
    await expect(isPiFeatureSupported("ad_network")).resolves.toBe(false);
    await expect(
      requestKycConsent({ header: "KYC", description: "Desc", consentItems: [] })
    ).resolves.toBeNull();
  });
});
