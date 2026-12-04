// The search-engine half of the service list (feature 29): which pages ask the engine, their sorts and the search route's
// query.
import { describe, expect, it } from "vitest";
import { toQueryString } from "@/lib/api/query";
import { SEARCH_MAX_PAGE, SEARCH_MAX_PER_PAGE, storeSearchQuery } from "@/lib/api/store-query";
import {
  NO_FILTER,
  SEARCH_SORTS,
  defaultSort,
  parseSort,
  searchFilterArgs,
  searchSortQuery,
  searchesEngine,
  sortsFor,
} from "./catalog-facets";

describe("which lists ask the search engine", () => {
  it("a page with a text search asks the engine (every page: English only); a blank one does not", () => {
    expect(searchesEngine("samsung")).toBe(true);
    expect(searchesEngine("  ")).toBe(false);
    expect(searchesEngine("\u0000")).toBe(false);
  });

  it("never a text the API normalises to nothing (it would answer 422)", () => {
    for (const q of ["&", "()", "😀", "&amp;", " | ; "]) expect(searchesEngine(q), q).toBe(false);
    expect(searchesEngine("AT&amp;T")).toBe(true);
  });
});

describe("sorts of a search page", () => {
  it("Best match is first and the default; the group order is not offered", () => {
    expect(SEARCH_SORTS[0]).toBe("relevance");
    expect(sortsFor(true)).not.toContain("group");
    expect(sortsFor(false)).not.toContain("relevance");
    expect(defaultSort(true)).toBe("relevance");
    expect(defaultSort(false)).toBe("group");
    expect(parseSort("group", true)).toBe("relevance");
    expect(parseSort("featured", true)).toBe("relevance");
    expect(parseSort("relevance", false)).toBe("group");
    expect(parseSort("price_desc", true)).toBe("price_desc");
  });

  it("maps to the search route's `sort` and `order`; best match sends nothing", () => {
    expect(searchSortQuery("relevance")).toEqual({});
    expect(searchSortQuery("popular")).toEqual({ sort: "popular" });
    expect(searchSortQuery("newest")).toEqual({ sort: "listedAt", order: "desc" });
    expect(searchSortQuery("price_asc")).toEqual({ sort: "price", order: "asc" });
    expect(searchSortQuery("title")).toEqual({ sort: "title", order: "asc" });
  });
});

describe("storeSearchQuery", () => {
  it("sends q, the currency and the page size; page 1 and best match stay out", () => {
    expect(storeSearchQuery({ q: " samsung frp ", currency: "USD" })).toEqual({ q: "samsung frp", currency: "USD", perPage: 24 });
  });

  it("uses page/perPage and sort/order (not _start/_end, _sort/_order), never `locale`", () => {
    const text = toQueryString(storeSearchQuery({ q: "unlock", currency: "EUR", page: 3, perPage: 24, sort: "price", order: "desc" }));
    expect(text).toBe("?q=unlock&currency=EUR&page=3&perPage=24&sort=price&order=desc");
    expect(text).not.toMatch(/_start|_end|_sort|_order|locale/);
  });

  it("keeps paging inside the route's limits", () => {
    expect(storeSearchQuery({ q: "x", currency: "USD", page: 999, perPage: 999 })).toMatchObject({ page: SEARCH_MAX_PAGE, perPage: SEARCH_MAX_PER_PAGE });
    expect(storeSearchQuery({ q: "x", currency: "USD", page: -1, perPage: 0 })).toMatchObject({ perPage: 1 });
    expect(storeSearchQuery({ q: "x", currency: "USD", page: Number.NaN })).not.toHaveProperty("page");
  });

  it("sends no order for best sellers, and cuts the text at 100 characters", () => {
    expect(storeSearchQuery({ q: "x", currency: "USD", sort: "popular", order: "asc" })).not.toHaveProperty("order");
    expect(String(storeSearchQuery({ q: "y".repeat(150), currency: "USD" }).q)).toHaveLength(100);
  });

  it("sends the filters as repeated keys and nothing empty (the route answers 422 to an unknown or empty key)", () => {
    const args = searchFilterArgs({ ...NO_FILTER, q: "unlock", brand: ["Samsung", " "], country: ["GB"], category: [4], inStock: true, type: ["imei"], max: 20 });
    const text = toQueryString(storeSearchQuery({ q: "unlock", currency: "USD", ...args }));
    expect(text).toBe("?q=unlock&currency=USD&perPage=24&brand=Samsung&country=GB&categoryId=4&type=imei&availability=in_stock&maxPrice=20");
  });
});
