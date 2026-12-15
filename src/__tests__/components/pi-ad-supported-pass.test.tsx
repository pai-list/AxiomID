import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PiAdSupportedPassButton } from "@/components/plans/PiAdSupportedPassButton";
import { showRewardedAd } from "@/lib/pi-sdk";

jest.mock("@/lib/pi-sdk", () => ({
  showRewardedAd: jest.fn(),
}));

jest.mock("sonner", () => ({
  toast: {
    info: jest.fn(),
    error: jest.fn(),
    success: jest.fn(),
  },
}));

describe("PiAdSupportedPassButton", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
  });

  it("runs Pi.Ads rewarded flow via showRewardedAd and verifies reward on /api/pi/ads/verify", async () => {
    (showRewardedAd as jest.Mock).mockResolvedValue({ success: true, adId: "ad-2026-xyz" });
    localStorage.setItem("pi_access_token", "pi-tok-abc");
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, xpEarned: 10 }),
    }) as unknown as typeof fetch;

    render(<PiAdSupportedPassButton />);
    fireEvent.click(screen.getByTestId("pi-ad-unlock-btn"));

    await waitFor(() => {
      expect(showRewardedAd).toHaveBeenCalledTimes(1);
      expect(global.fetch).toHaveBeenCalledWith(
        "/api/pi/ads/verify",
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({ Authorization: "Bearer pi-tok-abc" }),
          body: JSON.stringify({ adId: "ad-2026-xyz" }),
        }),
      );
      expect(screen.getByTestId("pi-ad-unlock-btn")).toHaveTextContent(
        "Free AuraOS Pass Unlocked",
      );
    });
  });
});
