import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { store } from "@/lib/i18n/messages/store";
import type { HomeBalance } from "@/lib/wallet/home-balance";
import { WelcomeCardSkeleton, WelcomeCardView } from "./welcome-card";

const draw = (state: HomeBalance) => renderToStaticMarkup(<WelcomeCardView state={state} t={store.home.welcome} />);

describe("WelcomeCardView", () => {
  it("a visitor who is not signed in gets the welcome, the way to sign in and to register, and no amount", () => {
    const html = draw({ kind: "signedOut" });
    expect(html).toContain("Welcome to IMEI-HUB");
    expect(html).toContain("Sign in to order, track and manage your wallet.");
    expect(html).toContain('href="/en/sign-in"');
    expect(html).toContain('href="/en/sign-up"');
    expect(html).toContain("Register");
    expect(html).not.toContain("$");
  });

  it("an account sees the available amount, Add funds and the wallet", () => {
    const html = draw({ kind: "balance", available: "12.5000", canAddFunds: true });
    expect(html).toContain("Welcome back");
    expect(html).toContain("12.50");
    expect(html).toContain('href="/en/account/wallet/add-funds"');
    expect(html).toContain('href="/en/account/wallet"');
    expect(html).not.toContain("sign-in");
  });

  it("every rank adds funds at the one account address, and no address leads to a merchant area", () => {
    // The state carries no rank: a merchant rank's balance and a retail rank's are drawn with the same addresses.
    const html = draw({ kind: "balance", available: "250.0000", canAddFunds: true });
    expect(html).toContain("250.00");
    expect(html).toContain('href="/en/account/wallet/add-funds"');
    expect(html).toContain('href="/en/account/wallet"');
    expect(html).not.toContain("/merchant");
  });

  it("no Add funds while the wallet is switched off, and the wallet link takes the whole row", () => {
    const html = draw({ kind: "balance", available: "3.0000", canAddFunds: false });
    expect(html).not.toContain("add-funds");
    expect(html).toContain('href="/en/account/wallet"');
    expect(html).toContain("col-span-2");
  });

  it("an account without a balance to show gets the way to its account, the same for every rank", () => {
    const html = draw({ kind: "noWallet" });
    expect(html).toContain('href="/en/account"');
    expect(html).toContain("My account");
    expect(html).not.toContain("Merchant portal");
    expect(html).not.toContain("/merchant");
  });

  it("is one region named by its heading", () => {
    const html = draw({ kind: "signedOut" });
    expect(html).toContain('aria-labelledby="home-welcome"');
    expect(html).toContain('<h2 id="home-welcome"');
  });

  it("the skeleton keeps the heading while the session is read", () => {
    expect(renderToStaticMarkup(<WelcomeCardSkeleton />)).toContain("Welcome to IMEI-HUB");
  });
});
