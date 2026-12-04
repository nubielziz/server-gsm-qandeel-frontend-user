// catalogList (lib/catalog.ts) with the API mocked: a text the API normalises to nothing is no search (no route is asked
// with a `q` it refuses), the group order is asked for by default and drawn only when the API took it (decision 020), a reversed
// price range is turned round, and a search shows how many matches each category holds.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ServiceListArgs, StoreSearchArgs } from "@/lib/api/store-query";
import type { SearchBody, StoreCategory, StoreServiceCard } from "@/lib/api/types";
import type { ListInput } from "./catalog-facets";

const api = vi.hoisted(() => ({
  listStoreServices: vi.fn(),
  listStoreCategories: vi.fn(),
  searchStore: vi.fn(),
}));

vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }));
vi.mock("@/lib/api/public", () => ({ listStoreServices: api.listStoreServices, listStoreCategories: api.listStoreCategories }));
vi.mock("@/lib/api/visitor", () => ({ searchStore: api.searchStore }));

import { catalogList } from "./catalog";

function card(id: number, gross: string): StoreServiceCard {
  return {
    id,
    slug: `${id}-service`,
    title: `Service ${id}`,
    summary: "",
    brand: "Samsung",
    network: "",
    country: "",
    isFeatured: false,
    type: "imei",
    deliveryTime: "1 day",
    category: { id: 1, slug: "1-general", name: "General" },
    availability: "on_request",
    deliveryMinutes: 1440,
    etaText: "",
    listedAt: null,
    imageUrl: null,
    price: { currency: "USD", fxRate: "1.00000000", net: gross, tax: "0.0000", gross, taxRate: "0", taxCountry: null },
  };
}

// The catalog's span is 5 to 50.
const CATALOG = [card(1, "5.0000"), card(2, "20.0000"), card(3, "50.0000")];
const CATEGORIES = [{ id: 1, slug: "1-general", name: "General", serviceCount: 3 }] as unknown as StoreCategory[];

function searchBody(fields: Partial<SearchBody> = {}): SearchBody {
  return {
    q: "samsung",
    engine: "typesense",
    total: 1,
    truncated: false,
    page: 1,
    perPage: 24,
    hits: [CATALOG[1]],
    facets: { brand: [{ value: "Samsung", count: 1 }], network: [], country: [], category: [], type: [], availability: { in_stock: 0, on_request: 1 } },
    // Over the matches, as if it were cut to a bound of 30.
    priceRange: { min: "20.0000", max: "29.0000" },
    didYouMean: null,
    intent: null,
    ...fields,
  };
}

const input = (fields: Partial<ListInput>): ListInput => ({
  q: "",
  min: null,
  max: null,
  category: [],
  inStock: false,
  type: [],
  brand: [],
  network: [],
  country: [],
  ...fields,
});

/** The `q` of every list read (the catalog's own reads of 100 rows have none). */
const listQueries = () => api.listStoreServices.mock.calls.map((call) => (call[0] as ServiceListArgs).q);

beforeEach(() => {
  vi.clearAllMocks();
  api.listStoreServices.mockImplementation(async () => ({ data: CATALOG, total: CATALOG.length }));
  api.listStoreCategories.mockResolvedValue(CATEGORIES);
  api.searchStore.mockImplementation(async () => searchBody());
});

/** The sort the list read asked for (the catalog-size read of one row has none). */
const listReads = () => api.listStoreServices.mock.calls.map((call) => call[0] as ServiceListArgs).filter((args) => args.end !== 1 || args.start !== 0);

describe("catalogList: a text the API normalises to nothing", () => {
  for (const q of ["&", "()", "😀", "&amp;"]) {
    it(`is no search (${q})`, async () => {
      const list = await catalogList("USD", input({ q }), "group", 1, 100);
      expect(api.searchStore).not.toHaveBeenCalled();
      expect(listQueries().every((sent) => sent === undefined)).toBe(true);
      expect(list.filter.q).toBe("");
      expect(list.search).toBeNull();
    });
  }

  it("a real search still asks the search route", async () => {
    const list = await catalogList("USD", input({ q: "AT&T unlock" }), "relevance", 1, 48);
    expect(api.searchStore).toHaveBeenCalledTimes(1);
    expect((api.searchStore.mock.calls[0][0] as StoreSearchArgs).q).toBe("AT&T unlock");
    expect(list.search?.engine).toBe("typesense");
    expect(list.grouped).toBe(false);
  });
});

describe("catalogList: the group order (decision 020)", () => {
  it("asks the API for the group sort, ascending, and says the rows are in group order", async () => {
    const list = await catalogList("USD", input({}), "group", 1, 100);
    const [read] = listReads();
    expect(read).toMatchObject({ currency: "USD", sort: "group", order: "asc", start: 0, end: 100 });
    expect(list.grouped).toBe(true);
    expect(list.rows).toEqual(CATALOG);
    expect(list.total).toBe(CATALOG.length);
    expect(list.categories).toEqual(CATEGORIES);
  });

  it("asks for the page's own window and keeps the filters beside the sort", async () => {
    api.listStoreServices.mockImplementation(async () => ({ data: CATALOG, total: 250 }));
    const list = await catalogList("USD", input({ category: ["1-general"], brand: ["Samsung"] }), "group", 2, 100);
    const [read] = listReads();
    expect(read).toMatchObject({ categoryId: [1], brand: ["Samsung"], sort: "group", order: "asc", start: 100, end: 200 });
    expect(list.page).toBe(2);
  });

  it("an explicit sort is flat: it is sent as it is and the rows are not in group order", async () => {
    const list = await catalogList("USD", input({}), "popular", 1, 100);
    expect(listReads()[0]).toMatchObject({ sort: "popular", order: "desc" });
    expect(list.grouped).toBe(false);
  });

  it("the page's rows are not in group order when the API did not take the sort (it answered 422, the read sent them unsorted)", async () => {
    api.listStoreServices.mockImplementation(async (args: ServiceListArgs) =>
      args.sort === "group" ? { data: CATALOG, total: CATALOG.length, refused: true } : { data: CATALOG, total: CATALOG.length, refused: false },
    );
    const list = await catalogList("USD", input({}), "group", 1, 100);
    expect(list.rows).toEqual(CATALOG);
    expect(list.grouped).toBe(false);
  });

  it("knows how many services are listed at all, whatever the filters", async () => {
    api.listStoreServices.mockImplementation(async (args: ServiceListArgs) =>
      args.brand ? { data: [], total: 0 } : { data: CATALOG.slice(0, args.end ?? 3), total: 3 },
    );
    const list = await catalogList("USD", input({ brand: ["NoSuchBrand"] }), "group", 1, 100);
    expect(list.total).toBe(0);
    expect(list.catalogSize).toBe(3);
  });
});

describe("catalogList: a price range", () => {
  it("turns a reversed range round before the API sees it (it answers 422 on maxPrice) and sends the bounds as they are", async () => {
    const list = await catalogList("USD", input({ min: 30, max: 10 }), "group", 1, 100);
    expect(list.filter).toMatchObject({ min: 10, max: 30 });
    expect(listReads()[0]).toMatchObject({ minPrice: "10", maxPrice: "30" });
  });

  it("holds no limit a lowest price of 0 and keeps a bound the catalog does not reach (nothing is fitted to a span)", async () => {
    const list = await catalogList("USD", input({ min: 0, max: 999_999 }), "group", 1, 100);
    expect(list.filter).toMatchObject({ min: null, max: 999_999 });
    const [read] = listReads();
    expect(read).not.toHaveProperty("minPrice");
    expect(read).toMatchObject({ maxPrice: "999999" });
  });

  it("applies the same range to a search", async () => {
    await catalogList("USD", input({ q: "samsung", min: 20, max: 5 }), "relevance", 1, 48);
    expect(api.searchStore.mock.calls[0][0]).toMatchObject({ minPrice: "5", maxPrice: "20" });
  });
});

describe("catalogList: the categories of a search", () => {
  it("show how many matches each holds (the engine's facet counts); a group with no match counts 0", async () => {
    const categories = [
      { id: 1, slug: "1-general", name: "General", type: "imei", serviceCount: 3 },
      { id: 2, slug: "2-other", name: "Other", type: "imei", serviceCount: 7 },
    ] as unknown as StoreCategory[];
    api.listStoreCategories.mockResolvedValue(categories);
    api.searchStore.mockImplementation(async () =>
      searchBody({ facets: { brand: [], network: [], country: [], category: [{ id: 2, name: "Other", count: 4 }], type: [], availability: { in_stock: 0, on_request: 4 } } }),
    );
    const list = await catalogList("USD", input({ q: "samsung" }), "relevance", 1, 48);
    expect(list.categories.map((category) => [category.id, category.serviceCount])).toEqual([
      [1, 0],
      [2, 4],
    ]);
    expect(list.counts).toBe(true);
  });

  it("keep the API's counts, flagged as not real, while the database answers instead of the engine", async () => {
    api.searchStore.mockImplementation(async () => searchBody({ engine: "fallback", facets: null, priceRange: null }));
    const list = await catalogList("USD", input({ q: "samsung" }), "relevance", 1, 48);
    expect(list.categories).toEqual(CATEGORIES);
    expect(list.counts).toBe(false);
    expect(list.search?.engine).toBe("fallback");
  });
});
