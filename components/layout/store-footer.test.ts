// The footer's link columns: one merchants link that explains how a merchant account is opened, and no link to a merchant area;
// the Help column follows the Help Center switch (decision 014).
import { describe, expect, it } from "vitest";
import { sitePath } from "@/lib/site-path";
import { footerColumns } from "./store-footer";

describe("footerColumns", () => {
  const columns = footerColumns(sitePath);
  const links = columns.flatMap((column) => column.links);

  it("the merchants column has one link, to the page that explains how a merchant account is opened", () => {
    const merchants = columns.find((column) => column.title === "Merchants");
    expect(merchants?.links).toEqual([{ href: "/en/become-a-merchant", label: "Become a merchant" }]);
  });

  it("no link goes to a merchant area, and none says merchant portal", () => {
    for (const link of links) {
      expect(link.href, link.label).not.toContain("/merchant");
      expect(link.label).not.toMatch(/portal/i);
    }
  });

  it("every other column keeps its links", () => {
    expect(links.map((link) => link.href)).toEqual(
      expect.arrayContaining(["/en/services", "/en/account/orders", "/en/help", "/en/support", "/en/pages/terms", "/en/pages/privacy"]),
    );
  });

  it("the shop column leads to the account's orders, not to the retired Track Order pages (decision 013)", () => {
    const shop = columns.find((column) => column.title === "Shop");
    expect(shop?.links).toEqual([
      { href: "/en/services", label: "All services" },
      { href: "/en/account/orders", label: "My orders" },
    ]);
    for (const link of links) expect(link.href, link.label).not.toContain("/track");
  });

  it("the help column leads to the Help Center and to Support while the Help Center is on (the default)", () => {
    const help = columns.find((column) => column.title === "Help");
    expect(help?.links).toEqual([
      { href: "/en/help", label: "Help center" },
      { href: "/en/support", label: "Support" },
    ]);
    expect(footerColumns(sitePath, { helpCenter: true })).toEqual(columns);
  });

  it("with the Help Center off the help column keeps only Support and no link goes to /help (decision 014)", () => {
    const off = footerColumns(sitePath, { helpCenter: false });
    expect(off.find((column) => column.title === "Help")?.links).toEqual([{ href: "/en/support", label: "Support" }]);
    for (const link of off.flatMap((column) => column.links)) expect(link.href, link.label).not.toMatch(/\/help(\/|$)/);
    expect(off.map((column) => column.title)).toEqual(columns.map((column) => column.title));
  });
});
