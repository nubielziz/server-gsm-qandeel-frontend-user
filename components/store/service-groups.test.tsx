// The two shapes of the services page's list as the server draws them and the feed places them (decisions 020 to 022): a bordered
// section per group with its header and a grid of cards, and one flat grid. A service is a card, never a line of a list.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { common } from "@/lib/i18n/messages/common";
import { store } from "@/lib/i18n/messages/store";
import { serviceCardLabels } from "./card-labels";
import { FEED_GRID, FeedSections, GROUP_PANEL, SERVICE_GRID } from "./service-feed-view";
import { feedSections, type FeedSectionsInput } from "./service-groups";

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
/** One batch of rows as the feed's sections, the way service-list.tsx asks for them. */
const sections = (rows: readonly object[], over: Partial<FeedSectionsInput> = {}) =>
  feedSections({
    rows: rows as never,
    grouped: true,
    decimals: 2,
    labels,
    categories: categories as never,
    common,
    viewGroup: { link: store.catalog.viewGroup, label: store.catalog.viewGroupLabel },
    groupHref: ({ slug }: { slug: string }) => `/en/services?category=${slug}`,
    heading: store.catalog.listHeading,
    ...over,
  });
const draw = (rows: readonly object[], over: Partial<FeedSectionsInput> = {}) =>
  renderToStaticMarkup(createElement(FeedSections, { grouped: over.grouped ?? true, sections: sections(rows, over) }));
const grouped = draw;

/** How many times `text` is in `html`. */
const times = (html: string, text: string) => html.split(text).length - 1;

describe("the group order", () => {
  const html = grouped([row(1, 4), row(2, 4), row(3, 7)]);

  it("draws one group per run of rows, in the order the rows come, each named by an h2", () => {
    const names = [...html.matchAll(/<h2[^>]*><span[^>]*><\/span><bdi[^>]*>([^<]+)<\/bdi><\/h2>/g)].map((match) => match[1]);
    expect(names).toEqual(["IMEI checks", "Carrier unlocks"]);
    expect(html.match(/<section[^>]*aria-label="[^"]+"/g)).toHaveLength(2);
    expect(html).toContain('aria-label="IMEI checks"');
  });

  it("puts each group's services under its header as a grid of cards", () => {
    const groups = html.split("<section").slice(1);
    expect(groups).toHaveLength(2);
    expect(groups[0].match(/<article/g)).toHaveLength(2);
    expect(groups[1].match(/<article/g)).toHaveLength(1);
    // One grid per group, holding the cards themselves.
    expect(times(html, `<div class="${FEED_GRID}"><article`)).toBe(2);
    expect(groups[0]).toContain(">Service 1<");
    expect(groups[1]).toContain(">Service 3<");
  });

  it("draws a service as a card: its own box, with the price and the order link under a rule, and never as a line of a list", () => {
    // The card's frame (service-card.tsx): a rounded, bordered surface with the shadow of a card.
    expect(html.match(/<article class="[^"]*rounded-card border border-line bg-surface shadow-card[^"]*">/g)).toHaveLength(3);
    expect(html.match(/<div class="[^"]*border-t border-line[^"]*">/g)).toHaveLength(3);
    expect(html).toContain('href="/en/checkout?service=service-1"');
    expect(html).toContain('href="/en/quick-view/service-1"');
    // No list of rows with hairlines between them (the look of decision 020).
    expect(html).not.toContain("divide-y");
    expect(html).not.toContain("row-link");
    expect(html).not.toMatch(/<li><article/);
  });

  it("makes the grid one card a row on a phone and up to four on a wide screen", () => {
    expect(SERVICE_GRID.split(" ")).toEqual(expect.arrayContaining(["grid", "sm:grid-cols-2", "lg:grid-cols-3", "xl:grid-cols-4"]));
    expect(SERVICE_GRID).not.toMatch(/(^| )grid-cols-/);
    // The feed's grid is the same grid with the cards' entrance; a skeleton's grid makes none.
    expect(FEED_GRID.split(" ")).toEqual(["card-feed", ...SERVICE_GRID.split(" ")]);
    expect(SERVICE_GRID).not.toContain("card-feed");
  });

  it("puts a border around each group: the header and the group's cards inside one rounded frame (decision 022)", () => {
    expect(GROUP_PANEL.split(" ")).toEqual(expect.arrayContaining(["rounded-panel", "border", "border-line-strong"]));
    const frames = [...html.matchAll(/<section aria-label="([^"]+)" class="([^"]+)">/g)];
    expect(frames.map((frame) => frame[1])).toEqual(["IMEI checks", "Carrier unlocks"]);
    for (const frame of frames) expect(frame[2]).toBe(GROUP_PANEL);
    // Inside a frame: the header bar first, then the grid, and nothing of the group outside it.
    for (const group of html.split("<section").slice(1)) {
      expect(group).toMatch(new RegExp(`^[^>]*><div class="[^"]*bg-surface-muted[^"]*"><h2.*?</div><div class="${FEED_GRID}"><article`));
    }
    expect(html.endsWith("</article></div></section></div>")).toBe(true);
  });

  it("draws the header as a tinted, bordered bar with the group's service type as a tag", () => {
    expect(html.match(/<div class="[^"]*rounded-card border border-line bg-surface-muted[^"]*"><h2/g)).toHaveLength(2);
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

  it("draws no group caption on the cards: the header says the group", () => {
    expect(html.match(/<p[^>]*><bdi>IMEI checks<\/bdi><\/p>/g)).toBeNull();
  });

  it("preloads the art of the page's first card only when asked (the first page of a list)", () => {
    const picture = (id: number) => ({ ...row(id, 4), imageUrl: `/store/v1/media/${id}.png` });
    // A preloaded picture is not lazy and comes with a preload link (next/image `preload`); the others stay lazy.
    const first = grouped([picture(1), picture(2), { ...picture(3), category: GROUPS[7] }], { first: true, priority: true });
    expect(times(first, '<link rel="preload" as="image"')).toBe(1);
    expect(times(first, 'loading="lazy"')).toBe(2);
    const none = grouped([picture(1), picture(2)], { first: true });
    expect(times(none, '<link rel="preload" as="image"')).toBe(0);
    expect(times(none, 'loading="lazy"')).toBe(2);
    // A batch that arrives by scrolling never preloads, whatever page it is.
    const later = grouped([picture(1), picture(2)], { priority: true });
    expect(times(later, '<link rel="preload" as="image"')).toBe(0);
  });

  it("gives each card its service's id, counted on from one group to the next", () => {
    const made = sections([row(11, 4), row(12, 4), row(13, 7)]);
    expect(made.map((section) => [section.id, section.name, section.cards.map((card) => card.id)])).toEqual([
      [4, "IMEI checks", [11, 12]],
      [7, "Carrier unlocks", [13]],
    ]);
    expect(sections([])).toEqual([]);
  });
});

describe("the flat view", () => {
  const html = draw([row(1, 4), row(2, 7), row(3, 4)], { grouped: false });

  it("is one section of the feed, with no group id", () => {
    const made = sections([row(1, 4), row(2, 7)], { grouped: false });
    expect(made).toHaveLength(1);
    expect(made[0].id).toBeNull();
    expect(made[0].name).toBeNull();
    expect(made[0].cards.map((card) => card.id)).toEqual([1, 2]);
  });

  it("is one grid with no group headers, named for assistive technology only", () => {
    expect(html.match(/<section/g)).toBeNull();
    expect(html.match(/<h2[^>]*>/g)).toHaveLength(1);
    expect(html).toContain(`<h2 class="sr-only">${store.catalog.listHeading}</h2>`);
    expect(html).not.toContain("View group");
  });

  it("keeps every service in the order it came, as cards of one grid, each with its group's name above the title", () => {
    expect(html.match(/<article/g)).toHaveLength(3);
    expect(times(html, `<div class="${FEED_GRID}"><article`)).toBe(1);
    const titles = [...html.matchAll(/>(Service \d)<\/a>/g)].map((match) => match[1]);
    expect(titles).toEqual(["Service 1", "Service 2", "Service 3"]);
    const captions = [...html.matchAll(/<p[^>]*><bdi>([^<]+)<\/bdi><\/p><h3/g)].map((match) => match[1]);
    expect(captions).toEqual(["IMEI checks", "Carrier unlocks", "IMEI checks"]);
    // The group is the first paragraph of a card (the e2e reads it there).
    for (const card of html.split("<article").slice(1)) expect(/<p(?: [^>]*)?>(.*?)<\/p>/.exec(card)?.[1]).toBe(`<bdi>${/Service [13]</.test(card) ? "IMEI checks" : "Carrier unlocks"}</bdi>`);
  });
});
