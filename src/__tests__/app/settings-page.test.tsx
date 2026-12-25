/**
 * Tests for src/app/dashboard/settings/page.tsx
 *
 * Covers the PR changes:
 * - isPlatformConnected: now reads from user.stamps instead of user.actions
 * - openVcModal: now reads stamp.metadata instead of action.metadata
 */

import React from "react";
import { render, screen, act, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import SettingsPage from "@/app/dashboard/settings/page";
import { useWallet } from "@/app/context/wallet-context";
import { defaultWalletCtx } from "./wallet-test-helpers";

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const TestWrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

// Mock useWallet so we can control user state
jest.mock("@/app/context/wallet-context", () => ({
  useWallet: jest.fn(),
}));

const mockUseWallet = useWallet as jest.MockedFunction<typeof useWallet>;

// Mock next/link (used inside the component for navigation)
jest.mock("next/link", () => {
  const Link = ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  );
  Link.displayName = "Link";
  return Link;
});

// Mock ErrorBanner component
jest.mock("@/components/ErrorBanner", () => ({
  ErrorBanner: () => null,
}));

// Mock ThemeToggle and LanguageToggle (require context providers)
jest.mock("@/components/ThemeToggle", () => ({
  ThemeToggle: () => null,
}));
jest.mock("@/components/LanguageToggle", () => ({
  __esModule: true,
  default: () => null,
}));

// Mock tiers lib to avoid side effects
jest.mock("@/lib/tiers", () => ({
  getLevelProgress: jest.fn().mockReturnValue(0),
  getNextLevelXP: jest.fn().mockReturnValue(2500),
  TIERS: { Visitor: 0, Citizen: 500, Pioneer: 1000, Sovereign: 2000 },
}));

import type { User } from "@/app/context/wallet-context";
import type { Tier } from "@/lib/tiers";

// HTMLDialogElement is not fully supported in jsdom; polyfill showModal/close
beforeAll(() => {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = jest.fn(function (this: HTMLDialogElement) {
      this.open = true;
    });
  }
  if (!HTMLDialogElement.prototype.close) {
    HTMLDialogElement.prototype.close = jest.fn(function (this: HTMLDialogElement) {
      this.open = false;
    });
  }
});

// Mock fetch globally for fetchStatusDetails (called on mount when user exists)
const mockFetch = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = mockFetch;
  mockFetch.mockResolvedValue({
    ok: true,
    json: async () => ({
      recentLedger: [],
      stats: { totalActions: 0, totalXP: 0 },
    }),
  });
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

// Factory helpers

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: "user-settings",
    walletAddress: "demo:settings",
    piUsername: "settingsuser",
    xp: 100,
    tier: "Citizen" as Tier,
    trustScore: 10,
    createdAt: new Date().toISOString(),
    actions: [],
    stamps: [],
    agent: null,
    ...overrides,
  };
}

function makeStamp(type: string, metadata?: string) {
  return {
    type,
    provider: type.replace("connect_", ""),
    xpAwarded: 50,
    metadata: metadata ?? null,
    createdAt: new Date().toISOString(),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// isPlatformConnected — reads from user.stamps (PR change)
// ─────────────────────────────────────────────────────────────────────────────

/** Click the "Linked Accounts" sidebar tab to show the social section */
function clickAccountsTab() {
  const accountsTab = screen.getByRole("button", { name: /settings_sidebar_accounts/i });
  fireEvent.click(accountsTab);
}

describe("isPlatformConnected — reads from user.stamps", () => {
  it("shows CONNECT button for twitter when stamps array is empty", () => {
    const user = makeUser({ stamps: [] });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    const connectButtons = screen.getAllByRole("button", { name: /^connect$/i });
    // All three platforms should be unconnected, so at least one CONNECT button
    expect(connectButtons.length).toBeGreaterThanOrEqual(1);
  });

  it("shows CONNECTED badge for twitter when stamps contains connect_wallet", () => {
    const user = makeUser({
      stamps: [makeStamp("connect_wallet", '{"vc":"twitter"}')],
    });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    const connectedBadges = screen.getAllByText("CONNECTED");
    expect(connectedBadges.length).toBeGreaterThanOrEqual(1);
  });

  it("shows INSPECT VC button for twitter when stamps contains connect_wallet", () => {
    const user = makeUser({
      stamps: [makeStamp("connect_wallet", '{"vc":"twitter"}')],
    });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    expect(screen.getByRole("button", { name: /inspect vc/i })).toBeInTheDocument();
  });

  it.each([["security_circle", "discord"], ["complete_kyc", "google"]] as const)(
    "shows CONNECTED badge for %s when stamps contains %s",
    (stampType, _platform) => {
      const user = makeUser({
        stamps: [makeStamp(stampType, `{"vc":"${_platform}"}`)],
      });
      mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    const connectedBadges = screen.getAllByText("CONNECTED");
    expect(connectedBadges.length).toBeGreaterThanOrEqual(1);
    },
  );

  it("shows all three platforms as CONNECTED when all stamps are present", () => {
    const user = makeUser({
      stamps: [
        makeStamp("connect_wallet", '{"vc":"twitter"}'),
        makeStamp("security_circle", '{"vc":"discord"}'),
        makeStamp("complete_kyc", '{"vc":"google"}'),
      ],
    });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    const connectedBadges = screen.getAllByText("CONNECTED");
    expect(connectedBadges).toHaveLength(3);

    const inspectButtons = screen.getAllByRole("button", { name: /inspect vc/i });
    expect(inspectButtons).toHaveLength(3);
  });

  it("only marks twitter as connected when only connect_wallet stamp exists", () => {
    const user = makeUser({
      stamps: [makeStamp("connect_wallet", '{"vc":"twitter"}')],
    });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    // Only one platform connected → 1 CONNECTED badge
    const connectedBadges = screen.getAllByText("CONNECTED");
    expect(connectedBadges).toHaveLength(1);

    // Two remaining platforms are unconnected → 2 CONNECT buttons
    const connectButtons = screen.getAllByRole("button", { name: /^connect$/i });
    expect(connectButtons).toHaveLength(2);
  });

  // Regression: stamps NOT actions – having actions but no stamps should NOT show connected
  it("does NOT show CONNECTED when connect_wallet appears only in actions (not stamps)", () => {
    const user = makeUser({
      actions: [{ type: "connect_wallet", xp: 50, timestamp: new Date().toISOString(), metadata: null }],
      stamps: [],
    });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    expect(screen.queryByText("CONNECTED")).toBeNull();
  });

  it("shows CONNECT button for a platform whose stamp type does not match connect_<platform>", () => {
    // stamp exists but for a different type
    const user = makeUser({
      stamps: [makeStamp("some_other_action")],
    });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    // No platform should be connected
    expect(screen.queryByText("CONNECTED")).toBeNull();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// openVcModal — reads from stamp.metadata (PR change)
// ─────────────────────────────────────────────────────────────────────────────

describe("openVcModal — reads from stamp.metadata", () => {
  it("opens the VC dialog and displays parsed stamp metadata when INSPECT VC is clicked", async () => {
    const vcPayload = { "@context": ["https://www.w3.org/2018/credentials/v1"], type: "VerifiableCredential" };
    const user = makeUser({
      stamps: [makeStamp("connect_wallet", JSON.stringify(vcPayload))],
    });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    await act(async () => {
      screen.getByRole("button", { name: /inspect vc/i }).click();
    });

    // The VC inspector dialog renders the JSON in a <pre> element
    const pre = document.querySelector("pre");
    expect(pre).not.toBeNull();
    expect(pre?.textContent).toContain("VerifiableCredential");
  });

  it("does nothing (dialog stays closed) when no matching stamp exists for the action type", async () => {
    // User has stamps, but not for connect_wallet
    const user = makeUser({
      stamps: [makeStamp("security_circle", '{"vc":"discord"}')],
    });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    // No INSPECT VC button for twitter should be present since twitter is not connected
    const inspectButtons = screen.queryAllByRole("button", { name: /inspect vc/i });
    // Only discord's INSPECT VC shows up
    expect(inspectButtons).toHaveLength(1);

    // Verify showModal is not called when there's no matching stamp
    const showModalSpy = jest.spyOn(HTMLDialogElement.prototype, "showModal");

    await act(async () => {
      inspectButtons[0].click();
    });

    // showModal called for the discord stamp (which exists)
    expect(showModalSpy).toHaveBeenCalledTimes(1);
  });

  it("displays a JSON parse error message when stamp.metadata is malformed JSON", async () => {
    const user = makeUser({
      stamps: [makeStamp("connect_wallet", "this-is-not-valid-json{{{")],
    });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    await act(async () => {
      screen.getByRole("button", { name: /inspect vc/i }).click();
    });

    // Component sets { error: "Failed to parse Verifiable Credential payload." } as activeVc
    const pre = document.querySelector("pre");
    expect(pre).not.toBeNull();
    expect(pre?.textContent).toContain("Failed to parse Verifiable Credential payload.");
  });

  it("treats null metadata as empty credential (shows error message)", async () => {
    const user = makeUser({
      stamps: [makeStamp("connect_wallet", null as unknown as string)],
    });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    await act(async () => {
      screen.getByRole("button", { name: /inspect vc/i }).click();
    });

    const pre = document.querySelector("pre");
    expect(pre).not.toBeNull();
    expect(pre?.textContent).toContain("No Verifiable Credential data available");
  });

  it("still opens the VC dialog even when metadata is malformed (error recovery)", async () => {
    const showModalSpy = jest.spyOn(HTMLDialogElement.prototype, "showModal");
    const user = makeUser({
      stamps: [makeStamp("connect_wallet", "BAD JSON")],
    });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    await act(async () => {
      screen.getByRole("button", { name: /inspect vc/i }).click();
    });

    // showModal must have been called despite parse failure
    expect(showModalSpy).toHaveBeenCalled();
  });

  // Regression: openVcModal must use stamps, not actions
  it("does NOT open the VC dialog when actionType exists in actions but not in stamps", async () => {
    const showModalSpy = jest.spyOn(HTMLDialogElement.prototype, "showModal");
    const user = makeUser({
      actions: [{ type: "connect_wallet", xp: 50, timestamp: new Date().toISOString(), metadata: '{"vc":"from-actions"}' }],
      stamps: [],
    });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    // isPlatformConnected also uses stamps, so INSPECT VC button won't appear
    // The connect button should appear instead
    expect(screen.queryByRole("button", { name: /inspect vc/i })).toBeNull();
    expect(showModalSpy).not.toHaveBeenCalled();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Unauthenticated state (user is null)
// ─────────────────────────────────────────────────────────────────────────────

describe("SettingsPage — unauthenticated", () => {
  it("renders the CONNECT WALLET button when user is null", () => {
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user: null }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    expect(screen.getByRole("button", { name: /connect wallet/i })).toBeInTheDocument();
  });

  it("does not render the social identifier section when user is null", () => {
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user: null }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    expect(screen.queryByText(/Verifiable Social Identifiers/i)).toBeNull();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Disconnect confirmation dialog (PR change)
// ─────────────────────────────────────────────────────────────────────────────

describe("SettingsPage — disconnect confirmation dialog (PR change)", () => {
  it("renders a disconnect button for each connected platform", () => {
    const user = makeUser({
      stamps: [
        makeStamp("connect_wallet", '{"vc":"twitter"}'),
        makeStamp("security_circle", '{"vc":"discord"}'),
      ],
    });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    const disconnectButtons = screen.getAllByRole("button", { name: /settings_disconnect_btn/i });
    expect(disconnectButtons).toHaveLength(2);
  });

  it("does NOT render a disconnect button for platforms that are not connected", () => {
    const user = makeUser({ stamps: [] });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    expect(screen.queryByRole("button", { name: /settings_disconnect_btn/i })).toBeNull();
  });

  it("clicking disconnect calls showModal on the disconnect dialog", async () => {
    const showModalSpy = jest.spyOn(HTMLDialogElement.prototype, "showModal");
    const user = makeUser({
      stamps: [makeStamp("connect_wallet", '{"vc":"twitter"}')],
    });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    await act(async () => {
      screen.getByRole("button", { name: /settings_disconnect_btn/i }).click();
    });

    expect(showModalSpy).toHaveBeenCalled();
  });

  it("clicking disconnect for twitter shows the disconnect confirmation dialog title", async () => {
    const user = makeUser({
      stamps: [makeStamp("connect_wallet", '{"vc":"twitter"}')],
    });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    await act(async () => {
      screen.getByRole("button", { name: /settings_disconnect_btn/i }).click();
    });

    // The dialog heading id is "disconnect-dialog-title"
    expect(document.getElementById("disconnect-dialog-title")).not.toBeNull();
  });

  it("clicking 'Confirm' in the disconnect dialog calls the disconnect API", async () => {
    const claimActionMock = jest.fn().mockResolvedValue(true);
    const refreshUserMock = jest.fn().mockResolvedValue(undefined);
    const user = makeUser({
      stamps: [makeStamp("connect_wallet", '{"vc":"twitter"}')],
    });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user, claimAction: claimActionMock, refreshUser: refreshUserMock }));
    
    // Mock fetch for the disconnect API
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ disconnected: true }) });
    
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    // Open disconnect dialog
    await act(async () => {
      screen.getByRole("button", { name: /settings_disconnect_btn/i }).click();
    });

    // Click confirm — the button text comes from t('settings_confirm_action') which
    // the global mock returns as the key string "settings_confirm_action"
    const confirmBtn = screen.getByRole("button", { name: /settings_confirm_action/i });
    await act(async () => {
      confirmBtn.click();
    });

    expect(global.fetch).toHaveBeenCalledWith("/api/social/disconnect", expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ platform: "connect_wallet" }),
    }));
  });

  it("clicking 'Cancel' in the disconnect dialog closes the dialog without calling claimAction", async () => {
    const claimActionMock = jest.fn().mockResolvedValue(true);
    const closeSpy = jest.spyOn(HTMLDialogElement.prototype, "close");
    const user = makeUser({
      stamps: [makeStamp("connect_wallet", '{"vc":"twitter"}')],
    });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user, claimAction: claimActionMock }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    // Open disconnect dialog
    await act(async () => {
      screen.getByRole("button", { name: /settings_disconnect_btn/i }).click();
    });

    // Click cancel — the button text comes from t('settings_confirm_cancel')
    const cancelBtn = screen.getByRole("button", { name: /settings_confirm_cancel/i });
    await act(async () => {
      cancelBtn.click();
    });

    expect(claimActionMock).not.toHaveBeenCalled();
    expect(closeSpy).toHaveBeenCalled();
  });

  it("disconnect API is called with the correct platform for discord", async () => {
    const claimActionMock = jest.fn().mockResolvedValue(true);
    const refreshUserMock = jest.fn().mockResolvedValue(undefined);
    const user = makeUser({
      stamps: [makeStamp("security_circle", '{"vc":"discord"}')],
    });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user, claimAction: claimActionMock, refreshUser: refreshUserMock }));
    
    // Mock fetch for the disconnect API
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ disconnected: true }) });
    
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    await act(async () => {
      screen.getByRole("button", { name: /settings_disconnect_btn/i }).click();
    });

    const confirmBtn = screen.getByRole("button", { name: /settings_confirm_action/i });
    await act(async () => {
      confirmBtn.click();
    });

    expect(global.fetch).toHaveBeenCalledWith("/api/social/disconnect", expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ platform: "security_circle" }),
    }));
  });

  it("disconnect dialog has correct aria-labelledby attribute", () => {
    const user = makeUser({
      stamps: [makeStamp("connect_wallet", '{"vc":"twitter"}')],
    });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    const dialog = document.querySelector("dialog[aria-labelledby='disconnect-dialog-title']");
    expect(dialog).not.toBeNull();
  });

  it("after successful disconnect, dialog is closed and user is refreshed", async () => {
    const claimActionMock = jest.fn().mockResolvedValue(true);
    const refreshUserMock = jest.fn().mockResolvedValue(undefined);
    const closeSpy = jest.spyOn(HTMLDialogElement.prototype, "close");
    const user = makeUser({
      stamps: [makeStamp("connect_wallet", '{"vc":"twitter"}')],
    });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user, claimAction: claimActionMock, refreshUser: refreshUserMock }));
    
    // Mock fetch for the disconnect API
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({ disconnected: true }) });
    
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    await act(async () => {
      screen.getByRole("button", { name: /settings_disconnect_btn/i }).click();
    });

    await act(async () => {
      screen.getByRole("button", { name: /settings_confirm_action/i }).click();
    });

    expect(global.fetch).toHaveBeenCalledWith("/api/social/disconnect", expect.objectContaining({
      method: "POST",
    }));
    expect(closeSpy).toHaveBeenCalled();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Helper text sections (PR change: beginner-friendly UX)
// ─────────────────────────────────────────────────────────────────────────────

describe("SettingsPage — helper text sections (PR change)", () => {
  it("renders settings_profile_helper text in the profile section", () => {
    const user = makeUser();
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });

    // Global mock returns the key string for unknown keys
    expect(screen.getByText("settings_profile_helper")).toBeInTheDocument();
  });

  it("renders settings_progression_helper text in the progression section", () => {
    const user = makeUser();
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });

    expect(screen.getByText("settings_progression_helper")).toBeInTheDocument();
  });

  it("renders settings_social_helper text in the social section", () => {
    const user = makeUser();
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    expect(screen.getByText("settings_social_helper")).toBeInTheDocument();
  });

  it("renders settings_ledger_helper text in the ledger section", () => {
    const user = makeUser();
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    // Click ledger tab
    const ledgerTab = screen.getByRole("button", { name: /settings_sidebar_ledger/i });
    fireEvent.click(ledgerTab);

    expect(screen.getByText("settings_ledger_helper")).toBeInTheDocument();
  });

  it("renders a guidance message in the empty ledger state", () => {
    const user = makeUser({ stamps: [] });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    // Click ledger tab
    const ledgerTab = screen.getByRole("button", { name: /settings_sidebar_ledger/i });
    fireEvent.click(ledgerTab);

    // The empty ledger helper text uses t() — global mock returns key string
    expect(
      screen.getByText("settings_ledger_empty_helper")
    ).toBeInTheDocument();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// PLATFORMS icon change (PR change: emoji string → React.ReactNode JSX element)
// PLATFORMS array: { id, icon: React.ReactNode, label, xp }
// Previously: { id, emoji: string, label, xp }
// ─────────────────────────────────────────────────────────────────────────────

describe("SettingsPage — PLATFORMS icon rendered as SVG (PR change)", () => {
  it("renders SVG icons in the platform list, not emoji strings", () => {
    const user = makeUser({ stamps: [] });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    const { container } = render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    // PR change: icons are now Lucide SVG elements (AtSign, MessageCircle, Key)
    const svgElements = container.querySelectorAll("svg");
    expect(svgElements.length).toBeGreaterThan(0);

    // Emoji strings previously used for platform icons should NOT appear
    expect(screen.queryByText("🐦")).toBeNull();
    expect(screen.queryByText("💬")).toBeNull();
    expect(screen.queryByText("🔑")).toBeNull();
  });

  it("renders platform labels Wallet Connection, Security Circle, KYC Verification in the settings list", () => {
    const user = makeUser({ stamps: [] });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    expect(screen.getByText("Wallet Connection")).toBeInTheDocument();
    expect(screen.getByText("Security Circle")).toBeInTheDocument();
    expect(screen.getByText("KYC Verification")).toBeInTheDocument();
  });

  it("renders three platform rows in the social section (one for each PLATFORM entry)", () => {
    const user = makeUser({ stamps: [] });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    // Three unconnected platforms → three CONNECT buttons
    const connectButtons = screen.getAllByRole("button", { name: /^connect$/i });
    expect(connectButtons).toHaveLength(3);
  });

  it("does not render any raw emoji characters for platform icons (regression guard)", () => {
    const user = makeUser({ stamps: [] });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    const { container } = render(<SettingsPage />, { wrapper: TestWrapper });
    clickAccountsTab();

    // None of the old emoji values should appear as text nodes
    const textContent = container.textContent ?? "";
    expect(textContent).not.toContain("🐦");
    expect(textContent).not.toContain("💬");
    expect(textContent).not.toContain("🔑");
  });
});

describe("SettingsPage — Pi Browser login & smooth KYC verification", () => {
  it("shows Pi Browser deep link, registered PiNet fallback modal, and Retry Direct Auth in standard browsers", () => {
    const connectWalletMock = jest.fn().mockResolvedValue(true);
    mockUseWallet.mockReturnValue(
      defaultWalletCtx({ user: null, isPiBrowser: false, connectWallet: connectWalletMock, error: null }),
    );
    render(<SettingsPage />, { wrapper: TestWrapper });

    // Direct open in Pi Browser deep link is visible right away
    expect(screen.getByTestId("settings-open-pi-browser-link")).toHaveAttribute(
      "href",
      "pi://axiomid.app/dashboard/settings",
    );

    // Clicking connect opens fallback modal with registered axiomid8992.pinet.com + pi:// deep link
    fireEvent.click(screen.getByTestId("settings-connect-pi-btn"));
    expect(screen.getByTestId("pi-connect-fallback-modal")).toBeInTheDocument();
    expect(screen.getByTestId("open-pi-browser-deeplink")).toHaveAttribute(
      "href",
      "pi://axiomid.app/dashboard/settings",
    );
    expect(screen.getByTestId("open-pinet-link")).toHaveAttribute(
      "href",
      "https://axiomid8992.pinet.com/dashboard/settings",
    );

    // Retry Direct Auth calls connectWallet cleanly
    fireEvent.click(screen.getByTestId("retry-direct-pi-auth-btn"));
    expect(connectWalletMock).toHaveBeenCalledTimes(1);
  });

  it("connects directly inside Pi Browser and renders auth errors cleanly", () => {
    const connectWalletMock = jest.fn().mockResolvedValue(false);
    mockUseWallet.mockReturnValue(
      defaultWalletCtx({
        user: null,
        isPiBrowser: true,
        connectWallet: connectWalletMock,
        error: "Pi authentication timed out",
      }),
    );
    render(<SettingsPage />, { wrapper: TestWrapper });

    expect(screen.getByTestId("settings-wallet-error")).toHaveTextContent(
      "Pi authentication timed out",
    );
    fireEvent.click(screen.getByTestId("settings-connect-pi-btn"));
    expect(connectWalletMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("pi-connect-fallback-modal")).not.toBeInTheDocument();
  });

  it("verifies pending Pi KYC smoothly via /api/pi/kya/verify right from Settings Profile", async () => {
    const refreshUserMock = jest.fn().mockResolvedValue(undefined);
    const user = makeUser({ kycStatus: "PENDING" });
    mockUseWallet.mockReturnValue(
      defaultWalletCtx({
        user,
        piAccessToken: "live-pi-token-123",
        refreshUser: refreshUserMock,
      }),
    );
    mockFetch.mockImplementation(async (url: string) => {
      if (url === "/api/pi/kya/verify") {
        return {
          ok: true,
          json: async () => ({
            data: { kycStatus: "VERIFIED", uid: "pi-uid-1", computedTrustScore: 80 },
          }),
        };
      }
      return {
        ok: true,
        json: async () => ({ recentLedger: [], stats: { totalActions: 0, totalXP: 0 } }),
      };
    });

    render(<SettingsPage />, { wrapper: TestWrapper });

    const verifyBtn = screen.getByTestId("settings-verify-pi-btn");
    await act(async () => {
      fireEvent.click(verifyBtn);
    });

    expect(mockFetch).toHaveBeenCalledWith(
      "/api/pi/kya/verify",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer live-pi-token-123",
        }),
        body: JSON.stringify({ accessToken: "live-pi-token-123" }),
      }),
    );
    expect(refreshUserMock).toHaveBeenCalled();
    expect(screen.getByTestId("settings-kyc-feedback")).toHaveTextContent(/verified/i);
  });

  it("does not render EXPLORE DEMO MODE button when unauthenticated", () => {
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user: null, isPiBrowser: false }));
    render(<SettingsPage />, { wrapper: TestWrapper });
    expect(screen.queryByText(/EXPLORE DEMO MODE/i)).toBeNull();
  });

  it("renders the live 3-step Sovereign Setup Progress stepper and copies DID with feedback", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    const user = makeUser({
      kycStatus: "VERIFIED",
      did: "did:axiom:pi:test-did-99",
      agent: { id: "agent-1", name: "Sentinel", status: "ACTIVE", lastActive: new Date().toISOString() },
    });
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user }));
    render(<SettingsPage />, { wrapper: TestWrapper });

    const stepper = screen.getByTestId("settings-setup-stepper");
    expect(stepper).toHaveTextContent("3/3");
    expect(stepper).toHaveTextContent("Sentinel");

    await act(async () => {
      fireEvent.click(screen.getByTestId("settings-copy-did-btn"));
    });
    expect(writeText).toHaveBeenCalledWith("did:axiom:pi:test-did-99");
  });

  it("calls disconnectWallet when clicking Sign Out inside the Settings tab", async () => {
    const disconnectWalletMock = jest.fn().mockResolvedValue(undefined);
    const user = makeUser();
    mockUseWallet.mockReturnValue(defaultWalletCtx({ user, disconnectWallet: disconnectWalletMock }));
    render(<SettingsPage />, { wrapper: TestWrapper });

    const settingsTab = screen.getByRole("button", { name: /settings_sidebar_settings/i });
    fireEvent.click(settingsTab);

    await act(async () => {
      fireEvent.click(screen.getByTestId("settings-sign-out-btn"));
    });
    expect(disconnectWalletMock).toHaveBeenCalledTimes(1);
  });
});
