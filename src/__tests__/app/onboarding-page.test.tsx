import OnboardingRedirectPage from "@/app/onboarding/page";

const mockPermanentRedirect = jest.fn();
jest.mock("next/navigation", () => ({
  permanentRedirect: (...args: unknown[]) => mockPermanentRedirect(...args),
}));

describe("OnboardingRedirectPage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("permanently redirects legacy /onboarding to canonical /claim", () => {
    OnboardingRedirectPage();
    expect(mockPermanentRedirect).toHaveBeenCalledWith("/claim");
  });
});
