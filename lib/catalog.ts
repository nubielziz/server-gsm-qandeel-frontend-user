// Catalog lookups the API does not offer directly. There is no lookup by service id (handoff §5.2, trap 16), so these
// read the whole listed catalog (pages of 100, cached like the catalog) and index it. The services page (`/services`)
// takes its rows and total from the API, which filters, sorts and pages (`GET /store/v1/services`, plan D12); the page draws
// no option counts or price slider any more (decision 020), so one tiny read of the unfiltered list only tells it whether
// anything is listed at all. Shared data only.
// A text search (feature 29, backend plan §7) is read for the visitor, never from the cache (lib/api/visitor.ts), from
// the search engine (`GET /store/v1/search`: rows, how many matches each category holds, "Did you mean"). When the engine is
// down the search route answers from the database without those counts (`engine: 'fallback'`).
import { cacheLife, cacheTag } from "next/cache";
import { listStoreCategories, listStoreServices } from "@/lib/api/public";
import { MAX_PAGE_SIZE, SEARCH_MAX_PAGE, SEARCH_MAX_PER_PAGE } from "@/lib/api/store-query";
import type { SearchEngineName, StoreCategory, StoreServiceCard } from "@/lib/api/types";
import { searchStore } from "@/lib/api/visitor";
import {
  clampPage,
  cleanText,
  listFilterArgs,
  orderPriceRange,
  pageCount,
  requestedPage,
  resolveCategories,
  searchFilterArgs,
  searchSortQuery,
  searchesEngine,
  sortQuery,
  type CategoryEntry,
  type ListFilter,
  type ListInput,
  type ListSort,
} from "@/lib/catalog-facets";
import { compareMoney } from "@/lib/format";
import { imeiFromQuery, searchText } from "@/lib/search/terms";

const PAGE = 100;
const MAX_ROWS = 1000;

/**
 * Every listed service card (no tax), at most 1000, in the API's default order (featured first, then the staff's order,
 * then by title). Prices in `currency`: USD unless a price is shown.
 */
export async function allListedServices(currency = "USD"): Promise<StoreServiceCard[]> {
  "use cache";
  cacheLife("catalog");
  cacheTag("store-services");
  const rows: StoreServiceCard[] = [];
  for (let start = 0; start < MAX_ROWS; start += PAGE) {
    const page = await listStoreServices({ currency, start, end: start + PAGE });
    rows.push(...page.data);
    if (rows.length >= page.total || page.data.length < PAGE) break;
  }
  return rows;
}

/** The slug of a service's page, or null when it is not listed. */
export async function slugForService(serviceId: number): Promise<string | null> {
  const rows = await allListedServices();
  return rows.find((row) => row.id === serviceId)?.slug ?? null;
}

export type CatalogCount = { name: string; count: number };

/** The brands and carriers with how many listed services each has (largest first, then by name), and the catalog size. */
export async function catalogCounts(): Promise<{ total: number; brands: CatalogCount[]; networks: CatalogCount[] }> {
  const rows = await allListedServices();
  const count = (pick: (row: StoreServiceCard) => string): CatalogCount[] => {
    const counts = new Map<string, number>();
    for (const row of rows) {
      const name = pick(row);
      if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return [...counts].map(([name, n]) => ({ name, count: n })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  };
  return { total: rows.length, brands: count((r) => r.brand), networks: count((r) => r.network) };
}

export type CatalogList = {
  /** Listed services, whatever the filters (the `x-total-count` of the unfiltered list; 0 for an empty catalog). */
  catalogSize: number;
  /** Services that pass the filters (the API's `x-total-count`). */
  total: number;
  /** The page shown (a page past the end becomes the last one). */
  page: number;
  /** The page's rows, filtered, sorted and paged by the API. */
  rows: StoreServiceCard[];
  /** The categories the API lists, in its order (the staff's order of the groups), each with `serviceCount`. */
  categories: StoreCategory[];
  /** The `category` values of the URL resolved against `categories` (listed or not). */
  categoryEntries: CategoryEntry[];
  /** The filter as applied: listed categories only, the price range in order. */
  filter: ListFilter;
  /**
   * Whether the rows come in the order of the groups: the list was asked for the `group` sort and the API took it. False for every
   * other sort, a text search, and a backend that answered 422 to `group` (the rows then came in the API's own order).
   */
  grouped: boolean;
  /** Whether the numbers beside the categories are real (false on a search the database answered: it has no counts). */
  counts: boolean;
  /** What only a text search has; null on every other list. */
  search: SearchInfo | null;
};

/** The extras of a search-engine page (`GET /store/v1/search`). */
export type SearchInfo = {
  engine: SearchEngineName;
  /** The corrected query ("Did you mean …?"), or null. */
  didYouMean: string | null;
  /** The IMEI the text holds, or null. */
  imei: string | null;
  /** A price sort or price bounds ran over the best 1000 matches and more matched. */
  truncated: boolean;
};

/**
 * One page of the services list (`/services`), priced in `currency`. The size of the catalog and the category list come first:
 * the request to the API needs the listed category ids (so every spelling of one filter is one cached request). A page past the end is
 * read again as the last page. The `group` sort is the default order of a list without a text search; a backend that does not
 * know it yet answers 422, and the page is then read again without a sort (see `grouped`).
 */
export async function catalogList(
  currency: string,
  input: ListInput,
  sort: ListSort,
  page: number,
  perPage: number,
): Promise<CatalogList> {
  const [listed, categories] = await Promise.all([listStoreServices({ currency, start: 0, end: 1 }), listStoreCategories()]);
  const catalogSize = listed.total;
  const { entries, ids } = resolveCategories(input.category, categories);
  const applied: ListFilter = { ...input, category: ids, ...orderPriceRange(input.min, input.max) };
  // A text the API normalises to nothing (`&`, `()`, an emoji) is no search: the route would answer 422
  // (backend plan 29 §5.3: `q` is 1-100 characters after normalising), so the page shows the plain list instead.
  if (searchText(applied.q) === "") applied.q = "";

  if (searchesEngine(applied.q)) return searchList({ catalogSize, categories, entries, applied, currency, sort, page, perPage });

  // No text search is left here (`applied.q` is ""): the list is the cached one. A backend that does not know the `group` sort
  // yet answers 422: `listStoreServices` then reads the same page without a sort and sets `refused` (decision 020).
  const size = Math.min(Math.max(1, Math.floor(perPage)), MAX_PAGE_SIZE);
  const read = (n: number) => listStoreServices({ currency, ...listFilterArgs(applied), ...sortQuery(sort), start: (n - 1) * size, end: n * size });
  const wanted = requestedPage(page);
  let result = await read(wanted);
  const current = clampPage(wanted, result.total, size);
  // Past the end the API answers no rows with the true total; an empty list stays on page 1 without another read.
  if (current !== wanted && result.total > 0) result = await read(current);

  return {
    catalogSize,
    total: result.total,
    page: current,
    rows: result.data,
    categories,
    categoryEntries: entries,
    filter: applied,
    grouped: sort === "group" && !result.refused,
    counts: true,
    search: null,
  };
}

type SearchListInput = {
  catalogSize: number;
  categories: StoreCategory[];
  entries: CategoryEntry[];
  applied: ListFilter;
  currency: string;
  sort: ListSort;
  page: number;
  perPage: number;
};

/**
 * One search page from the search engine: its rows and total, how many matches each category holds (the engine's facet counts,
 * so the Categories menu shows the numbers of the search and leaves out a group with no match), "Did you mean". Pages stop at 50
 * (the route's limit). When the database answered (`engine: 'fallback'`, no facets), the categories keep the API's counts and
 * `counts` is false: the numbers are hidden.
 */
async function searchList({ catalogSize, categories, entries, applied, currency, sort, page, perPage }: SearchListInput): Promise<CatalogList> {
  const size = Math.min(Math.max(1, Math.floor(perPage)), SEARCH_MAX_PER_PAGE);
  const read = (n: number) =>
    searchStore({ q: cleanText(applied.q), currency, page: n, perPage: size, ...searchFilterArgs(applied), ...searchSortQuery(sort) });
  const wanted = Math.min(requestedPage(page), SEARCH_MAX_PAGE);
  let result = await read(wanted);
  const current = Math.min(wanted, pageCount(result.total, size), SEARCH_MAX_PAGE);
  // Past the end the route answers no rows with the true total; an empty result stays on page 1 without another read.
  if (current !== wanted && result.total > 0) result = await read(current);

  const facets = result.engine === "typesense" ? result.facets : null;
  // The categories keep the API's order and slugs; on a search their number is how many matches each holds.
  const matches = facets ? new Map(facets.category.map((category) => [category.id, category.count])) : null;
  const counted = matches ? categories.map((category) => ({ ...category, serviceCount: matches.get(category.id) ?? 0 })) : categories;
  return {
    catalogSize,
    total: result.total,
    page: current,
    rows: Array.isArray(result.hits) ? result.hits : [],
    categories: counted,
    categoryEntries: entries,
    filter: applied,
    grouped: false,
    counts: facets !== null,
    search: {
      engine: result.engine,
      didYouMean: result.didYouMean?.trim() || null,
      imei: result.intent === "imei" ? imeiFromQuery(applied.q) : null,
      truncated: Boolean(result.truncated),
    },
  };
}

/** The lowest listed price in `currency` (what its card shows: no tax), or null for an empty catalog. */
export async function lowestPrice(currency: string): Promise<StoreServiceCard["price"] | null> {
  const rows = await allListedServices(currency);
  let lowest: StoreServiceCard["price"] | null = null;
  for (const row of rows) {
    if (!lowest || compareMoney(row.price.gross, lowest.gross) < 0) lowest = row.price;
  }
  return lowest;
}
