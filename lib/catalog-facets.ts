// Reading the URL of the services list and building its API requests. Pure functions: unit-tested, safe anywhere.
// - The rows and their total of `/services` come from the API (`GET /store/v1/services`: type, category, brand, carrier,
//   country, availability, price range, sorts, paging); this file builds that request from the visitor's URL
//   (`listFilterArgs`, `sortQuery`) and keeps the paging inside what the API accepts (`requestedPage`, `clampPage`).
// - The page draws no filter controls but the search box and the Categories menu (decision 020), yet a link may still carry
//   `stock`, `type`, `brand`, `network`, `country`, `min`, `max` and `sort` (the header's type row, the home page's quick links
//   and brand tiles): the page reads and sends them, and shows each as a chip.
// - A text search (feature 29) asks the search route instead (`searchFilterArgs`, `searchSortQuery`) and has its own sorts
//   ("Best match" first, no group order).
import type { ServiceListArgs, StoreSearchArgs } from "@/lib/api/store-query";
import type { ServiceType, StoreCategory } from "@/lib/api/types";
import { searchText } from "@/lib/search/terms";

/** The card fields the list can be filtered by; each is a query parameter that may repeat (`brand=A&brand=B`). */
export const FACET_KEYS = ["type", "brand", "network", "country"] as const;
export type FacetKey = (typeof FACET_KEYS)[number];

/**
 * Active filters as the list applies them. Several values of one field match any of them; different fields must all
 * match. `min` and `max` are whole units of the rows' currency (the visitor's), null for "no limit". `category` holds
 * ids of categories the API lists (see `resolveCategories`); `inStock` keeps only services the API reports `in_stock`.
 */
export type ListFilter = {
  q: string;
  min: number | null;
  max: number | null;
  category: number[];
  inStock: boolean;
} & Record<FacetKey, string[]>;

/** What the URL asks for: the same as `ListFilter`, with the categories as typed (`resolveCategories` turns them into ids). */
export type ListInput = Omit<ListFilter, "category"> & { category: string[] };

export const NO_FILTER: ListFilter = { q: "", min: null, max: null, category: [], inStock: false, type: [], brand: [], network: [], country: [] };

/**
 * The service types the API knows (`type` filter values). A type staff hid answers an empty list, never an error, so a link that
 * names one is still read (and shows as a chip the visitor can remove).
 */
export const SERVICE_TYPES: readonly ServiceType[] = ["imei", "server", "rent", "remote", "file"];

/**
 * Text from the URL without control characters. The API answers 500 to a NUL byte in `q`, `brand` or `network` (the
 * database refuses it), and a control character means nothing in a search or an option's name.
 */
export function cleanText(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f]/g, "").trim();
}

/**
 * A price range from the URL with its ends in order: a reversed range is turned round (the API answers 422 to a `maxPrice` below
 * `minPrice`), and a lowest price of 0 is no bound. Every spelling of one range is then one request (and one cache entry).
 */
export function orderPriceRange(min: number | null, max: number | null): { min: number | null; max: number | null } {
  const [from, to] = min !== null && max !== null && min > max ? [max, min] : [min, max];
  return { min: from === 0 ? null : from, max: to };
}

/**
 * A price bound as the API reads it (`^\d{1,12}(\.\d{1,4})?$`): a whole non-negative number of at most 12 digits, or
 * `undefined` (the parameter is then left out; the API answers 422 to a malformed bound).
 */
export function priceParam(bound: number | null): string | undefined {
  if (bound === null || !Number.isSafeInteger(bound) || bound < 0) return undefined;
  const text = String(bound);
  return text.length <= 12 ? text : undefined;
}

// ── Categories

/** The part of a category the list needs (`GET /store/v1/categories`). */
export type CategoryRef = Pick<StoreCategory, "id" | "slug" | "name">;

/** One `category` value of the URL, resolved against the categories the API lists. */
export type CategoryEntry = {
  /** What links carry: the API's own slug for a listed category, the text as typed otherwise. */
  value: string;
  /** The category's id; null when the text carries none. */
  id: number | null;
  /** The category's name; for an unlisted one the words of the text (`99-old-phones` → "old phones"). */
  label: string;
  /** False when the API lists no such category (an outdated link). */
  known: boolean;
};

/** The id of a category slug: the number before the first hyphen (`4-carrier-unlock` → 4, `4` → 4); null when there is none. */
export function categoryId(text: string): number | null {
  const match = /^(\d{1,9})(?:-|$)/.exec(text.trim());
  const id = match ? Number(match[1]) : 0;
  return id > 0 ? id : null;
}

/** The words of a slug without its id, for the chip of a category the API does not list. */
function categoryWords(text: string): string {
  return text.replace(/^\d+-?/, "").replace(/-+/g, " ").trim() || text;
}

/**
 * The `category` values of the URL against the categories the API lists, one entry each (the same category twice, by
 * id or by slug, counts once). `ids` are the listed ones only: an unlisted id is not sent to the API (it would show an
 * empty list for a link that is merely outdated) but keeps its entry, so
 * it still shows as a chip the visitor can remove.
 */
export function resolveCategories(raw: readonly string[], categories: readonly CategoryRef[]): { entries: CategoryEntry[]; ids: number[] } {
  const listed = new Map(categories.map((category) => [category.id, category]));
  const seen = new Set<string>();
  const entries: CategoryEntry[] = [];
  for (const text of raw) {
    const id = categoryId(text);
    const category = id === null ? undefined : listed.get(id);
    const key = category ? `id:${category.id}` : `text:${text.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push(
      category
        ? { value: category.slug, id: category.id, label: category.name, known: true }
        : { value: text, id, label: categoryWords(text), known: false },
    );
  }
  return { entries, ids: entries.flatMap((entry) => (entry.known && entry.id !== null ? [entry.id] : [])) };
}

/**
 * The groups the Categories menu lists, in the API's order: those that hold a service and, when the list is narrowed to service
 * types (`?type=imei`, the header's type links), only the groups of those types. A group belongs to one type, so on the IMEI
 * services page a group of server services would only ever lead to an empty list (decision 024). A chosen group is always
 * listed, whatever its type or its count, so the menu can name it.
 * @param categories the categories the API lists
 * @param types the service types the list is narrowed to (none: every type)
 * @param chosen the ids of the categories the URL names
 */
export function menuCategories<T extends Pick<StoreCategory, "id" | "type" | "serviceCount">>(
  categories: readonly T[],
  types: readonly string[],
  chosen: ReadonlySet<number>,
): T[] {
  return categories.filter(
    (category) => chosen.has(category.id) || (category.serviceCount > 0 && (types.length === 0 || types.includes(category.type))),
  );
}

// ── Sorts

/**
 * The sorts of a list without a text search (decision 020). `group` is the default: the rows in the order of the groups, one
 * panel per group (`sortQuery` asks the API for `_sort=group`); the others show one flat panel. No sort control is drawn: a link
 * names one (`?sort=popular`) and the page shows it as a chip. An old `?sort=featured` is no sort any more: the default applies.
 */
export const LIST_SORTS = ["group", "popular", "newest", "price_asc", "price_desc", "title"] as const;
/**
 * The sorts of a page with a text search (backend plan 29 §7): "Best match" (`relevance`) first and the
 * default, so it never shows in the URL; the group order is not offered there.
 */
export const SEARCH_SORTS = ["relevance", "popular", "newest", "price_asc", "price_desc", "title"] as const;
export type ListSort = (typeof LIST_SORTS)[number] | (typeof SEARCH_SORTS)[number];

/**
 * Whether a list page is answered by the search engine (`GET /store/v1/search`): a text search the API accepts
 * (`searchText`: not empty after its normalising, so `&`, `()` or an emoji alone is no search and the route never
 * answers 422). Every text search goes there (English only, decision 039).
 */
export function searchesEngine(q: string): boolean {
  return searchText(q) !== "";
}

/** The sorts a page offers, in display order. */
export function sortsFor(search: boolean): readonly ListSort[] {
  return search ? SEARCH_SORTS : LIST_SORTS;
}

/** The sort a page uses when the URL names none (and leaves out of its links). */
export function defaultSort(search: boolean): ListSort {
  return search ? "relevance" : "group";
}

/** The `sort` value of the URL; anything the page does not offer is its default. */
export function parseSort(value: string, search = false): ListSort {
  return (sortsFor(search) as readonly string[]).includes(value) ? (value as ListSort) : defaultSort(search);
}

/**
 * What a sort asks the API for (`_sort` and `_order`): the group order = `group` asc, best sellers = `popular` desc, new
 * arrivals = `listedAt` desc.
 */
export function sortQuery(sort: ListSort): Pick<ServiceListArgs, "sort" | "order"> {
  switch (sort) {
    case "group":
      return { sort: "group", order: "asc" };
    case "popular":
      return { sort: "popular", order: "desc" };
    case "newest":
      return { sort: "listedAt", order: "desc" };
    case "price_asc":
      return { sort: "price", order: "asc" };
    case "price_desc":
      return { sort: "price", order: "desc" };
    case "title":
      return { sort: "title", order: "asc" };
    case "relevance":
      return {};
  }
}

/** The same for the search route (`sort`/`order`): best match sends nothing, and the search route has no group order. */
export function searchSortQuery(sort: ListSort): Pick<StoreSearchArgs, "sort" | "order"> {
  switch (sort) {
    case "popular":
      return { sort: "popular" };
    case "newest":
      return { sort: "listedAt", order: "desc" };
    case "price_asc":
      return { sort: "price", order: "asc" };
    case "price_desc":
      return { sort: "price", order: "desc" };
    case "title":
      return { sort: "title", order: "asc" };
    case "group":
    case "relevance":
      return {};
  }
}

// ── Requests

type FilterArgs = Pick<ServiceListArgs, "q" | "type" | "categoryId" | "brand" | "network" | "country" | "availability" | "minPrice" | "maxPrice">;

/**
 * The API filters of an applied list filter (`catalogList` fits the price range and the categories first). Only what is
 * set: an empty list or text is left out, control characters are removed (`cleanText`), and arrays are sorted, so every
 * spelling of one filter is one cached request.
 */
export function listFilterArgs(filter: ListFilter): FilterArgs {
  const args: FilterArgs = {};
  const q = cleanText(filter.q);
  if (q) args.q = q;
  const types = filter.type.filter((value): value is ServiceType => (SERVICE_TYPES as readonly string[]).includes(value));
  if (types.length > 0) args.type = [...types].sort();
  if (filter.category.length > 0) args.categoryId = [...filter.category].sort((a, b) => a - b);
  for (const key of ["brand", "network", "country"] as const) {
    const values = filter[key].map(cleanText).filter(Boolean);
    if (values.length > 0) args[key] = values.sort();
  }
  if (filter.inStock) args.availability = "in_stock";
  const min = priceParam(filter.min);
  const max = priceParam(filter.max);
  if (min !== undefined) args.minPrice = min;
  if (max !== undefined) args.maxPrice = max;
  return args;
}

/** The search route's filters of an applied list filter (the same values as `listFilterArgs`, without `q`). */
export function searchFilterArgs(filter: ListFilter): Omit<StoreSearchArgs, "q" | "currency" | "page" | "perPage" | "sort" | "order"> {
  const { type, categoryId, brand, network, country, minPrice, maxPrice } = listFilterArgs(filter);
  return { type, categoryId, brand, network, country, minPrice, maxPrice, availability: filter.inStock ? "in_stock" : undefined };
}

// ── Paging

/** The highest page served: the API refuses a `_start` above 10 000 000, and nobody pages that far. */
export const MAX_PAGE = 10_000;

/** The page number a URL asks for: a whole number from 1 to `MAX_PAGE` (anything else is page 1, or the cap). */
export function requestedPage(page: number): number {
  if (!Number.isFinite(page) || page < 1) return 1;
  return Math.min(Math.floor(page), MAX_PAGE);
}

/** How many pages `total` rows make (at least 1, so an empty list is still page 1). */
export function pageCount(total: number, perPage: number): number {
  return Math.max(1, Math.ceil(total / Math.max(1, perPage)));
}

/** A page past the end becomes the last one. */
export function clampPage(page: number, total: number, perPage: number): number {
  return Math.min(requestedPage(page), pageCount(total, perPage));
}
