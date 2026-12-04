// The feed as it is drawn (decision 022). The tests run in Node, so they see two of its states: what the server sends (no script
// has run: the cards and, under them, the page links) and what the browser shows once the script runs (`useMounted` mocked to
// true: the status line and "Load more" in place of the page links). The loading itself is in service-feed-model.test.ts (how a
// batch joins) and in e2e/catalog-filters.spec.ts (scrolling in a real browser).
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mounted = vi.hoisted(() => ({ value: false }));
vi.mock("@/lib/use-mounted", () => ({ useMounted: () => mounted.value }));
// The server function is never called while drawing; its module reads the catalog and the cookies, which Node tests do not have.
vi.mock("./service-feed-load", () => ({ loadServiceBatch: vi.fn() }));

import { ServiceFeed, type ServiceFeedProps } from "./service-feed";
import type { FeedBatch } from "./service-feed-model";
import { FEED_GRID, GROUP_PANEL } from "./service-feed-view";

const card = (id: number) => ({ id, node: createElement("article", null, `Service ${id}`) });
const batch = (over: Partial<FeedBatch> = {}): FeedBatch => ({
  grouped: true,
  sections: [
    { id: 4, name: "IMEI checks", header: createElement("h2", null, "IMEI checks"), cards: [card(1), card(2)] },
    { id: 7, name: "Carrier unlocks", header: createElement("h2", null, "Carrier unlocks"), cards: [card(3)] },
  ],
  page: 1,
  from: 1,
  total: 102,
  nextPage: 2,
  nextHref: "/en/services?page=2",
  ...over,
});
const labels = { showing: "Showing {from} to {to} of {total}", more: "Load more", loading: "Loading more services", failed: "Could not load" };
const draw = (over: Partial<ServiceFeedProps> = {}) =>
  renderToStaticMarkup(
    createElement(
      ServiceFeed,
      { initial: batch(), query: {}, labels, skeleton: createElement("i", null, "skeleton"), ...over } as ServiceFeedProps,
      createElement("nav", { "aria-label": "Pagination" }, "page links"),
    ),
  );

beforeEach(() => {
  mounted.value = false;
});

describe("ServiceFeed, as the server sends it", () => {
  it("draws the first batch: a bordered section per group with its header and its cards", () => {
    const html = draw();
    expect(html.match(/<section/g)).toHaveLength(2);
    expect(html).toContain(`<section aria-label="IMEI checks" class="${GROUP_PANEL}"><h2>IMEI checks</h2><div class="${FEED_GRID}"><article>Service 1</article><article>Service 2</article></div></section>`);
    expect(html.match(/<article/g)).toHaveLength(3);
  });

  it("keeps the page links under the cards, and none of the script's controls: this is the server's HTML", () => {
    const html = draw();
    expect(html).toContain('<nav aria-label="Pagination">page links</nav>');
    expect(html).not.toContain("Load more");
    expect(html).not.toContain('role="status"');
    expect(html).not.toContain("skeleton");
  });

  it("hides no card: nothing is set to wait before the script runs", () => {
    expect(draw()).not.toContain("data-reveal");
  });
});

describe("ServiceFeed, once the script runs", () => {
  beforeEach(() => {
    mounted.value = true;
  });

  it("replaces the page links by the status of what is shown and Load more, a link to the next page", () => {
    const html = draw();
    expect(html).not.toContain("page links");
    expect(html).toContain('<p role="status" class="text-small text-ink-subtle">Showing 1 to 3 of 102</p>');
    expect(html).toMatch(/<a [^>]*href="\/en\/services\?page=2"[^>]*>Load more<\/a>/);
    expect(html).toMatch(/<a [^>]*rel="next"/);
    // Nothing is loading yet: no skeleton.
    expect(html).not.toContain("skeleton");
  });

  it("counts from where the page starts: a later page of the list says its own numbers", () => {
    const html = draw({ initial: batch({ page: 3, from: 49, nextPage: 4, nextHref: "/en/services?page=4" }) });
    expect(html).toContain("Showing 49 to 51 of 102");
    expect(html).toContain('href="/en/services?page=4"');
  });

  it("has no Load more at the end of the list, and still says what is shown", () => {
    const html = draw({ initial: batch({ page: 5, from: 97, nextPage: null, nextHref: null }) });
    expect(html).toContain("Showing 97 to 99 of 102");
    expect(html).not.toContain("Load more");
    expect(html).not.toContain("page links");
  });

  it("leaves a list of one page as it is: the page links line stays, no status, no Load more", () => {
    const html = draw({ initial: batch({ total: 3, nextPage: null, nextHref: null }) });
    expect(html).toContain("page links");
    expect(html).not.toContain('role="status"');
    expect(html).not.toContain("Load more");
  });

  it("draws the flat view as one grid under its heading", () => {
    const flat = batch({ grouped: false, sections: [{ id: null, name: null, header: createElement("h2", { className: "sr-only" }, "Services"), cards: [card(1), card(2)] }] });
    const html = draw({ initial: flat });
    expect(html.match(/<section/g)).toBeNull();
    expect(html).toContain(`<h2 class="sr-only">Services</h2><div class="${FEED_GRID}"><article>Service 1</article><article>Service 2</article></div>`);
  });
});
