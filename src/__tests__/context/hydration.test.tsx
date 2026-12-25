import React from "react";
import { renderToString } from "react-dom/server";
import { WalletProvider, useWallet } from "@/app/context/wallet-context";

const { LanguageProvider, useLanguage } = jest.requireActual<
  typeof import("@/app/context/language-context")
>("@/app/context/language-context");

function LangProbe() {
  const { language, config } = useLanguage();
  return (
    <span data-lang={language} data-dir={config.dir}>
      {`${language}:${config.dir}`}
    </span>
  );
}

function WalletProbe() {
  const { isLoading, piAccessToken } = useWallet();
  return <span>{`${String(isLoading)}:${String(piAccessToken)}`}</span>;
}

describe("SSR Hydration determinism", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("renders LanguageProvider from defaultLanguage ignoring localStorage during SSR/initial pass", () => {
    window.localStorage.setItem("axiomid-language", "ar");
    const html = renderToString(
      <LanguageProvider defaultLanguage="en">
        <LangProbe />
      </LanguageProvider>,
    );
    expect(html).toContain("en:ltr");
    expect(html).not.toContain("ar:rtl");
  });

  it("renders Arabic when SSR passes defaultLanguage='ar'", () => {
    const html = renderToString(
      <LanguageProvider defaultLanguage="ar">
        <LangProbe />
      </LanguageProvider>,
    );
    expect(html).toContain("ar:rtl");
  });

  it("renders WalletProvider deterministically with isLoading=true and null token on SSR pass", () => {
    window.localStorage.setItem("axiomid_logged_out", "true");
    window.localStorage.setItem("pi_access_token", "stale-token");
    const html = renderToString(
      <WalletProvider>
        <WalletProbe />
      </WalletProvider>,
    );
    expect(html).toContain("true:null");
  });
});
