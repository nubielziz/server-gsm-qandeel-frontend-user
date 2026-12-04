// The feed's pure rules (decision 022): how a batch joins what is shown, and what a call for a batch may send.
import { describe, expect, it } from "vitest";
import { FEED_BATCH, FEED_MAX_PAGE, appendBatch, feedCount, feedStart, readFeedRequest, type FeedBatch, type FeedSection } from "./service-feed-model";

const section = (id: number | null, ids: number[]): FeedSection => ({
  id,
  name: id === null ? null : `Group ${id}`,
  header: `header ${id}`,
  cards: ids.map((card) => ({ id: card, node: `card ${card}` })),
});
const batch = (page: number, sections: FeedSection[], over: Partial<FeedBatch> = {}): FeedBatch => ({
  grouped: true,
  sections,
  page,
  from: (page - 1) * FEED_BATCH + 1,
  total: 60,
  nextPage: page + 1,
  nextHref: `/en/services?page=${page + 1}`,
  ...over,
});
const shape = (sections: readonly FeedSection[]) => sections.map((entry) => [entry.id, entry.cards.map((card) => card.id)]);

describe("FEED_BATCH", () => {
  it("fills whole rows of 1, 2, 3 and 4 cards", () => {
    for (const columns of [1, 2, 3, 4]) expect(FEED_BATCH % columns).toBe(0);
  });
});

describe("appendBatch", () => {
  const first = feedStart(batch(1, [section(4, [1, 2]), section(7, [3])]));

  it("starts with the first batch as it came", () => {
    expect(shape(first.sections)).toEqual([[4, [1, 2]], [7, [3]]]);
    expect(first.from).toBe(1);
    expect(first.nextPage).toBe(2);
    expect(feedCount(first.sections)).toBe(3);
  });

  it("gives a group that goes on in the next batch its cards, and no second header", () => {
    const next = appendBatch(first, batch(2, [section(7, [4, 5]), section(9, [6])]));
    expect(next && shape(next.sections)).toEqual([[4, [1, 2]], [7, [3, 4, 5]], [9, [6]]]);
    // The group keeps the header it had: the one of the batch that brought it.
    expect(next?.sections[1].header).toBe(first.sections[1].header);
    expect(next && feedCount(next.sections)).toBe(6);
  });

  it("opens a new group for a batch that starts another group", () => {
    const next = appendBatch(first, batch(2, [section(9, [4])]));
    expect(next && shape(next.sections)).toEqual([[4, [1, 2]], [7, [3]], [9, [4]]]);
  });

  it("takes the place in the list from the first batch and the way on from the last", () => {
    const next = appendBatch(first, batch(2, [section(9, [4])], { total: 61, nextPage: null, nextHref: null }));
    expect(next?.from).toBe(1);
    expect(next?.total).toBe(61);
    expect(next?.nextPage).toBeNull();
    expect(next?.nextHref).toBeNull();
    const later = feedStart(batch(3, [section(4, [50])]));
    expect(appendBatch(later, batch(4, [section(4, [51])]))?.from).toBe(2 * FEED_BATCH + 1);
  });

  it("never shows a service twice: one that is already on the page is left out of the new batch", () => {
    const next = appendBatch(first, batch(2, [section(7, [3, 4]), section(9, [1, 5])]));
    expect(next && shape(next.sections)).toEqual([[4, [1, 2]], [7, [3, 4]], [9, [5]]]);
    // A batch of nothing new adds no empty group.
    const same = appendBatch(first, batch(2, [section(9, [1, 2])]));
    expect(same && shape(same.sections)).toEqual([[4, [1, 2]], [7, [3]]]);
  });

  it("does not change what was shown (a new state each time)", () => {
    appendBatch(first, batch(2, [section(7, [4])]));
    expect(shape(first.sections)).toEqual([[4, [1, 2]], [7, [3]]]);
  });

  it("joins the flat list into its one section", () => {
    const flat = feedStart(batch(1, [section(null, [1, 2])], { grouped: false }));
    const next = appendBatch(flat, batch(2, [section(null, [3, 4])], { grouped: false }));
    expect(next && shape(next.sections)).toEqual([[null, [1, 2, 3, 4]]]);
  });

  it("refuses a batch of the other shape (grouped then flat): the caller falls back to the next page's link", () => {
    expect(appendBatch(first, batch(2, [section(null, [4])], { grouped: false }))).toBeNull();
  });
});

describe("readFeedRequest", () => {
  it("takes the list's own parameters, as strings or lists of strings, and a whole page number", () => {
    const query = { q: "iphone", category: ["4-imei-checks"], brand: ["Apple", "Samsung"], stock: "1", sort: "popular", min: "5", max: "20" };
    expect(readFeedRequest(query, 3)).toEqual({ query, page: 3 });
    expect(readFeedRequest({}, 2)).toEqual({ query: {}, page: 2 });
  });

  it("drops what is not a parameter of the list", () => {
    expect(readFeedRequest({ q: "a", page: "9", evil: "x", __proto__: { type: ["imei"] } }, 2)).toEqual({ query: { q: "a" }, page: 2 });
  });

  it("refuses a page that is not a whole number in range", () => {
    for (const page of [0, -1, 1.5, Number.NaN, Infinity, FEED_MAX_PAGE + 1, "2", null, undefined, [2], {}]) {
      expect(readFeedRequest({}, page)).toBeNull();
    }
    expect(readFeedRequest({}, FEED_MAX_PAGE)).not.toBeNull();
  });

  it("refuses a query that is not a plain record of short strings", () => {
    for (const query of [null, undefined, "q=a", 5, ["q", "a"]]) expect(readFeedRequest(query, 2)).toBeNull();
    expect(readFeedRequest({ q: 5 }, 2)).toBeNull();
    expect(readFeedRequest({ q: { toString: () => "a" } }, 2)).toBeNull();
    expect(readFeedRequest({ brand: ["Apple", 5] }, 2)).toBeNull();
    expect(readFeedRequest({ brand: [["Apple"]] }, 2)).toBeNull();
    expect(readFeedRequest({ q: "a".repeat(201) }, 2)).toBeNull();
    expect(readFeedRequest({ brand: Array.from({ length: 61 }, (_, i) => `b${i}`) }, 2)).toBeNull();
    expect(readFeedRequest({ q: "a".repeat(200), brand: Array.from({ length: 60 }, (_, i) => `b${i}`) }, 2)).not.toBeNull();
  });
});
