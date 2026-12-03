// The shop header's nav row and menu drawer follow the shop settings of `GET /store/v1/config` (decisions 014 and 015): the service-type links
// are the types the server says are on show, in the owner's order (IMEI, Server, Rent, File, Remote), and "Help center" is there only while the
// Help Center is on. A server that does not send the fields is read as the shop of before (the four types before rent, help on).
// The config read is replaced; the header's own code runs. The frame and the parts that read the visitor are stood in for, so the test reads
// only the two slots the settings change.
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const reads = vi.hoisted(() => ({ config: {} as Record<string, unknown> }));

vi.mock("next/navigation", () => ({ usePathname: () => "/en", useSearchParams: () => new URLSearchParams("") }));
vi.mock("@/lib/api/public", () => ({ getStoreConfig: async () => reads.config }));
vi.mock("@/components/search/search-enhancer", () => ({ SearchEnhancer: () => null }));
vi.mock("@/components/ui/search-input", () => ({ SearchInput: () => null }));
vi.mock("./account-area", () => ({ AccountArea: () => null }));
vi.mock("./category-menu", () => ({ CategoryDrawerList: () => null, loadMenuCategories: async () => [] }));
vi.mock("./currency-switcher-slot", () => ({ CurrencySwitcherSlot: () => null }));
vi.mock("./logo", () => ({ Logo: () => null }));
vi.mock("./logo-strip", () => ({ LogoStrip: () => null }));
vi.mock("./theme-toggle", () => ({ ThemeToggle: () => null }));
vi.mock("./store-header-frame", () => ({
  StoreHeaderFrame: ({ nav, drawerContent }: { nav: ReactNode; drawerContent: ReactNode }) => (
    <div>
      <div data-part="row">{nav}</div>
      <div data-part="drawer">{drawerContent}</div>
    </div>
  ),
}));

import { StoreHeader } from "./store-header";

const ALL_TYPES = ["imei", "server", "remote", "file", "rent"];

/** The nav row's markup and the drawer's, for the current config. */
async function draw(): Promise<{ row: string; drawer: string }> {
  const html = renderToStaticMarkup(await StoreHeader());
  const [row, drawer] = html.split('<div data-part="drawer">');
  return { row, drawer };
}

const hrefs = (html: string) => [...html.matchAll(/href="([^"]*)"/g)].map((match) => match[1]);
/** The `type` values of the catalog links, in order. */
const typesOf = (html: string) => hrefs(html).flatMap((href) => (href.startsWith("/en/services?type=") ? [href.slice("/en/services?type=".length)] : []));

beforeEach(() => {
  reads.config = {};
});

describe("the header for a server that does not send the settings yet", () => {
  it("shows the four types of before rent, in the owner's order, in the row and in the drawer", async () => {
    const { row, drawer } = await draw();
    expect(typesOf(row)).toEqual(["imei", "server", "file", "remote"]);
    expect(typesOf(drawer)).toEqual(["imei", "server", "file", "remote"]);
  });

  it("keeps the help center link in the row and in the drawer, next to Support", async () => {
    const { row, drawer } = await draw();
    for (const html of [row, drawer]) {
      expect(hrefs(html)).toContain("/en/help");
      expect(hrefs(html)).toContain("/en/support");
    }
  });
});

describe("the header with every type on show", () => {
  it("puts Rent between Server and File, in the row and in the drawer", async () => {
    reads.config = { serviceTypes: ALL_TYPES, helpCenter: true };
    const { row, drawer } = await draw();
    expect(typesOf(row)).toEqual(["imei", "server", "rent", "file", "remote"]);
    expect(typesOf(drawer)).toEqual(["imei", "server", "rent", "file", "remote"]);
    expect(row).toContain("Rent");
    expect(drawer).toContain("Rent services");
  });
});

describe("the header with hidden types (decision 015)", () => {
  it("draws only the types the server lists, in the row and in the drawer", async () => {
    reads.config = { serviceTypes: ["imei", "server", "remote"], helpCenter: true };
    const { row, drawer } = await draw();
    expect(typesOf(row)).toEqual(["imei", "server", "remote"]);
    expect(typesOf(drawer)).toEqual(["imei", "server", "remote"]);
    expect(row).not.toContain("File");
    expect(drawer).not.toContain("File services");
    expect(drawer).not.toContain("Rent");
  });

  it("keeps the other links when one type is the only one on show", async () => {
    reads.config = { serviceTypes: ["file"], helpCenter: true };
    const { row, drawer } = await draw();
    expect(typesOf(row)).toEqual(["file"]);
    for (const html of [row, drawer]) {
      expect(hrefs(html)).toContain("/en/account/orders");
      expect(hrefs(html)).toContain("/en/support");
    }
    expect(hrefs(drawer)).toContain("/en/services");
  });
});

describe("the header with the Help Center off (decision 014)", () => {
  it("has no help link in the row or in the drawer, and keeps Support", async () => {
    reads.config = { helpCenter: false };
    const { row, drawer } = await draw();
    for (const html of [row, drawer]) {
      expect(hrefs(html)).not.toContain("/en/help");
      expect(html).not.toContain("Help center");
      expect(hrefs(html)).toContain("/en/support");
      expect(hrefs(html)).toContain("/en/account/orders");
    }
  });
});
