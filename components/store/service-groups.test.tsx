// The two shapes of the services page's rows as the server draws them (decision 020): a panel per group, and one flat panel.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { common } from "@/lib/i18n/messages/common";
import { store } from "@/lib/i18n/messages/store";
import { serviceCardLabels } from "./card-labels";
import { FlatRows, GroupedRows, type GroupedRowsProps } from "./service-groups";

const labels = serviceCardLabels(store, common);
const GROUPS = {
  4: { id: 4, slug: "4-imei-checks", name: "IMEI checks" },
  7: { id: 7, slug: "7-carrier-unlocks", name: "Carrier unlocks" },
};
const row = (id: number, group: keyof typeof GROUPS, type = "imei") => ({
  id,
  slug: `service-${id}`,
  title: `Service ${id}`,
  summary: "",
  type,
  brand: "Apple",
  network: "",
  country: "",
  imageUrl: null,
  availability: "on_request",
  etaText: "",
  deliveryMinutes: 60,
  category: GROUPS[group],
  price: { currency: "USD", net: "1.0000", gross: "1.0000" },
});
const categories = [
  { id: 4, slug: "4-imei-checks", name: "IMEI checks", type: "imei", serviceCount: 2 },
  { id: 7, slug: "7-carrier-unlocks", name: "Carrier unlocks", type: "imei", serviceCount: 1 },
];
const grouped = (rows: ReturnType<typeof row>[], over: Partial<GroupedRowsProps> = {}) =>
  renderToStaticMarkup(
    createElement(GroupedRows, {
      rows: rows as never,
      decimals: 2,
      labels,
      categories: categories as never,
      common,
      viewGroup: { link: store.catalog.viewGroup, label: store.catalog.viewGroupLabel },
      groupHref: ({ slug }: { slug: string }) => `/en/services?category=${slug}`,
      ...over,
    }),
  );

describe("GroupedRows", () => {
  const html = grouped([row(1, 4), row(2, 4), row(3, 7)]);

  it("draws one panel per group, in the order the rows come, each named by an h2", () => {
    const names = [...html.matchAll(/<h2[^>]*><span[^>]*><\/span><bdi[^>]*>([^<]+)<\/bdi><\/h2>/g)].map((match) => match[1]);
    expect(names).toEqual(["IMEI checks", "Carrier unlocks"]);
    expect(html.match(/<section[^>]*aria-label="[^"]+"/g)).toHaveLength(2);
    expect(html).toContain('aria-label="IMEI checks"');
  });

  it("puts each group's rows in a list inside its panel, with a hairline between them", () => {
    const panels = html.split("<section").slice(1);
    expect(panels).toHaveLength(2);
    expect(panels[0].match(/<article/g)).toHaveLength(2);
    expect(panels[1].match(/<article/g)).toHaveLength(1);
    expect(panels[0]).toMatch(/<ul class="[^"]*divide-y[^"]*">/);
    expect(panels[0]).toContain(">Service 1<");
    expect(panels[1]).toContain(">Service 3<");
  });

  it("draws the header as a tinted strip with a bottom border and the group's service type as a tag", () => {
    expect(html).toMatch(/<div class="[^"]*border-b border-line bg-surface-muted[^"]*">/);
    expect(html).toContain(common.serviceType.imei);
    // A group's type is its category's; a group the list does not know falls back to its first service's.
    const server = grouped([row(5, 7, "server")], { categories: [] });
    expect(server).toContain(common.serviceType.server);
    expect(server).not.toContain(common.serviceType.imei);
    expect(grouped([row(5, 7, "server")])).toContain(common.serviceType.imei);
  });

  it("links each group to that group alone, with a name of its own for a screen reader", () => {
    expect(html).toContain('href="/en/services?category=4-imei-checks"');
    expect(html).toContain('aria-label="View group: IMEI checks"');
    expect(html).toContain('aria-label="View group: Carrier unlocks"');
    expect(html.match(/>View group</g)).toHaveLength(2);
  });

  it("leaves the link out where the list is already narrowed to that group", () => {
    const narrowed = grouped([row(1, 4), row(2, 4)], { groupHref: () => null });
    expect(narrowed).not.toContain("View group");
    expect(narrowed.match(/<section/g)).toHaveLength(1);
  });

  it("does not merge two runs of one group: the header shows again where the order broke the run", () => {
    const again = grouped([row(1, 4), row(2, 7), row(3, 4)]);
    expect(again.match(/<section/g)).toHaveLength(3);
  });

  it("draws no group names under the titles (the panel says them) and no group caption", () => {
    expect(html.match(/<p[^>]*><bdi>IMEI checks<\/bdi><\/p>/g)).toBeNull();
  });
});

describe("FlatRows", () => {
  const html = renderToStaticMarkup(
    createElement(FlatRows, { rows: [row(1, 4), row(2, 7), row(3, 4)] as never, decimals: 2, labels, heading: store.catalog.listHeading }),
  );

  it("is one panel with no group headers, named for assistive technology only", () => {
    expect(html.match(/<section/g)).toBeNull();
    expect(html.match(/<h2[^>]*>/g)).toHaveLength(1);
    expect(html).toContain(`<h2 class="sr-only">${store.catalog.listHeading}</h2>`);
    expect(html).not.toContain("View group");
  });

  it("keeps every row in the order it came, each with its group's name under the title", () => {
    expect(html.match(/<article/g)).toHaveLength(3);
    const titles = [...html.matchAll(/>(Service \d)<\/a>/g)].map((match) => match[1]);
    expect(titles).toEqual(["Service 1", "Service 2", "Service 3"]);
    const captions = [...html.matchAll(/<p[^>]*><bdi>([^<]+)<\/bdi><\/p>/g)].map((match) => match[1]);
    expect(captions).toEqual(["IMEI checks", "Carrier unlocks", "IMEI checks"]);
  });
});
