import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { StoreCategory } from "@/lib/api/types";
import { store } from "@/lib/i18n/messages/store";
import { ActionBar } from "./action-bar";
import { QuickLinks, quickLinkHref } from "./quick-links";
import { TopCategories, TopCategoriesSkeleton } from "./top-categories";

describe("ActionBar", () => {
  const html = renderToStaticMarkup(<ActionBar t={store.home.actions} />);

  it("has the three shortcuts with their captions, and no Track Order cell", () => {
    for (const text of ["Add Funds", "Top up your wallet", "Place Order", "Pick a service", "My Orders", "Codes &amp; history"]) {
      expect(html, text).toContain(text);
    }
    expect(html.match(/<li/g)).toHaveLength(3);
    expect(html).not.toContain("Track Order");
  });

  it("leads to the wallet, the catalog and the orders, and never to the retired tracking pages", () => {
    for (const href of ["/en/account/wallet/add-funds", "/en/services", "/en/account/orders"]) {
      expect(html, href).toContain(`href="${href}"`);
    }
    expect(html).not.toContain("/merchant");
    expect(html).not.toContain("/track");
  });
});

describe("QuickLinks", () => {
  const html = renderToStaticMarkup(<QuickLinks t={store.home.quickLinks} />);

  it("opens the catalog in a sort, or whole", () => {
    expect(quickLinkHref("popular")).toBe("/en/services?sort=popular");
    expect(quickLinkHref()).toBe("/en/services");
    for (const href of ["/en/services?sort=popular", "/en/services?sort=newest", "/en/services?sort=price_asc", "/en/services"]) {
      expect(html, href).toContain(`href="${href}"`);
    }
  });

  it("names every row and the card", () => {
    for (const text of ["Quick Links", "Best Sellers", "Most ordered services", "New Arrivals", "Latest tools added", "Best Prices", "Lowest price first", "All Services", "Browse the full catalogue"]) {
      expect(html, text).toContain(text);
    }
    expect(html).toContain('aria-labelledby="home-quick-links"');
  });
});

describe("TopCategories", () => {
  const rows: StoreCategory[] = [
    { id: 4, slug: "4-carrier-unlock", name: "Carrier Unlock", type: "imei", serviceCount: 9 },
    { id: 7, slug: "7-samsung-frp", name: "Samsung FRP", type: "server", serviceCount: 4 },
  ];

  it("lists each category as a link to the catalog filtered by it, and the way to the whole catalog", () => {
    const html = renderToStaticMarkup(<TopCategories categories={rows} t={store.home.categories} />);
    expect(html).toContain("Top Categories");
    expect(html).toContain('href="/en/services?category=4-carrier-unlock"');
    expect(html).toContain('href="/en/services?category=7-samsung-frp"');
    expect(html).toContain("View all categories");
    expect(html).toContain('href="/en/services"');
    // A logo name gets the logo, the other a type icon.
    expect(html).toContain("samsung.png");
  });

  it("draws nothing, not even the column, without categories", () => {
    expect(renderToStaticMarkup(<TopCategories categories={[]} t={store.home.categories} />)).toBe("");
  });

  it("the skeleton keeps the column and its nine rows", () => {
    const html = renderToStaticMarkup(<TopCategoriesSkeleton />);
    expect(html).toContain("xl:w-56");
    expect(html.match(/size-7 shrink-0/g)).toHaveLength(9);
  });
});
