// The services page's feed (decision 022): the list arrives one batch at a time, the first with the page and each next one when the
// visitor scrolls near the end of what is shown. This file is the feed's data and its pure rules: what a batch is, how a batch joins
// what is shown, and what the browser may send to ask for one. No React component, no server read: safe anywhere, unit-tested.
import type { ReactNode } from "react";

/** Services in one batch of the feed, and on one `?page=` of the list (1, 2, 3, 4 and 6 cards a row all fill their rows). */
export const FEED_BATCH = 24;

/** One service of the feed: its card, drawn by the server. `id` is the service's, so a service never shows twice. */
export type FeedCard = { id: number; node: ReactNode };

/**
 * One run of cards. In the group order it is a group (`id` is the category's, `header` its header bar); the flat view
 * (a sort, a search) is one section with `id` null and its heading for assistive technology as `header`.
 */
export type FeedSection = {
  id: number | null;
  /** The group's name: the accessible name of its section. Null for the flat view. */
  name: string | null;
  header: ReactNode;
  cards: FeedCard[];
};

/** One batch: a page of the list as the server drew it, and where the feed goes next. */
export type FeedBatch = {
  /** True in the group order (one bordered section per group), false for one flat grid. */
  grouped: boolean;
  sections: FeedSection[];
  /** The page of the list this batch is (1-based). */
  page: number;
  /** The number, in the whole list, of the first service of this batch (1-based); 0 for an empty batch. */
  from: number;
  /** Services the whole list holds. */
  total: number;
  /** The next page, or null at the end of the list. */
  nextPage: number | null;
  /** The address of the next page: what "Load more" links to (it is a real link, the way on when a batch cannot be added). Null at the end. */
  nextHref: string | null;
};

/** What the feed shows: every batch so far, joined. */
export type FeedState = Pick<FeedBatch, "grouped" | "sections" | "from" | "total" | "nextPage" | "nextHref">;

/** The first batch as the feed's state. */
export function feedStart(batch: FeedBatch): FeedState {
  const { grouped, sections, from, total, nextPage, nextHref } = batch;
  return { grouped, sections, from, total, nextPage, nextHref };
}

/** Cards on show. */
export function feedCount(sections: readonly FeedSection[]): number {
  return sections.reduce((count, section) => count + section.cards.length, 0);
}

/**
 * A batch joined to what is shown. A section that continues the last one (the same group, or the flat list) gives it its cards
 * and no second header: a group that crosses two batches stays one group. A service already on show is left out (the catalog can
 * move between two reads, and a card must never appear twice). Returns null when the batch cannot follow (the list changed its
 * shape between two reads: grouped then flat): the caller then sends the visitor to the next page's own address.
 */
export function appendBatch(shown: FeedState, batch: FeedBatch): FeedState | null {
  if (batch.grouped !== shown.grouped) return null;
  const seen = new Set(shown.sections.flatMap((section) => section.cards.map((card) => card.id)));
  const sections = shown.sections.map((section) => ({ ...section, cards: [...section.cards] }));
  for (const incoming of batch.sections) {
    const cards = incoming.cards.filter((card) => !seen.has(card.id));
    for (const card of cards) seen.add(card.id);
    if (cards.length === 0) continue;
    const last = sections.at(-1);
    if (last && last.id === incoming.id) last.cards.push(...cards);
    else sections.push({ ...incoming, cards });
  }
  return { grouped: shown.grouped, sections, from: shown.from, total: batch.total, nextPage: batch.nextPage, nextHref: batch.nextHref };
}

/** The list's query as the browser sends it back to ask for a batch: the page's own search parameters, the page left out. */
export type FeedQuery = Record<string, string | string[]>;

const QUERY_KEYS = ["q", "category", "stock", "type", "brand", "network", "country", "min", "max", "sort"] as const;
const MAX_VALUES = 60;
const MAX_LENGTH = 200;
/** The last page the feed asks for: far past any list, and a bound on what a crafted call can ask. */
export const FEED_MAX_PAGE = 5000;

/**
 * What a call may send, or null. The function that loads a batch is reachable by anyone (a POST), so its two arguments are read
 * as unknown: only the list's own parameters, each a string or a short list of strings, and a whole page number. The values
 * themselves go through the same reader as the page's URL afterwards (`readInput`, service-list.tsx).
 */
export function readFeedRequest(query: unknown, page: unknown): { query: FeedQuery; page: number } | null {
  if (typeof page !== "number" || !Number.isInteger(page) || page < 1 || page > FEED_MAX_PAGE) return null;
  if (typeof query !== "object" || query === null || Array.isArray(query)) return null;
  const out: FeedQuery = {};
  for (const key of QUERY_KEYS) {
    // Its own properties only: nothing a prototype carries is a parameter.
    if (!Object.hasOwn(query, key)) continue;
    const value: unknown = (query as Record<string, unknown>)[key];
    if (value === undefined) continue;
    const short = (text: unknown): text is string => typeof text === "string" && text.length <= MAX_LENGTH;
    if (short(value)) out[key] = value;
    else if (Array.isArray(value) && value.length <= MAX_VALUES && value.every(short)) out[key] = value as string[];
    else return null;
  }
  return { query: out, page };
}
