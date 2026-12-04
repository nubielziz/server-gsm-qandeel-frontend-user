import { describe, expect, it } from "vitest";
import { toQueryString } from "@/lib/api/query";
import { storeServicesQuery } from "@/lib/api/store-query";
import {
  LIST_SORTS,
  MAX_PAGE,
  NO_FILTER,
  categoryId,
  clampPage,
  cleanText,
  defaultSort,
  listFilterArgs,
  menuCategories,
  orderPriceRange,
  pageCount,
  parseSort,
  priceParam,
  requestedPage,
  resolveCategories,
  SERVICE_TYPES,
  searchSortQuery,
  sortQuery,
  type CategoryRef,
  type ListFilter,
} from "./catalog-facets";

const filter = (fields: Partial<ListFilter>): ListFilter => ({ ...NO_FILTER, ...fields });

const CATEGORIES: CategoryRef[] = [
  { id: 1, slug: "1-apple", name: "Apple" },
  { id: 2, slug: "2-samsung", name: "Samsung" },
  { id: 4, slug: "4-carrier-unlock", name: "Carrier unlock" },
];
describe("sorts", () => {
  it("knows six sorts, the group order first and the default, and takes anything else for the default", () => {
    expect(LIST_SORTS).toEqual(["group", "popular", "newest", "price_asc", "price_desc", "title"]);
    expect(defaultSort(false)).toBe("group");
    expect(parseSort("popular")).toBe("popular");
    expect(parseSort("price_desc")).toBe("price_desc");
    expect(parseSort("group")).toBe("group");
    // `featured` was the old default: a link that carries it falls back to the group order.
    for (const unknown of ["", "featured", "relevance", "Popular", "price", "listedAt", "name; drop"]) expect(parseSort(unknown)).toBe("group");
  });

  it("maps each sort to the API's `_sort` and `_order`", () => {
    expect(sortQuery("group")).toEqual({ sort: "group", order: "asc" });
    expect(sortQuery("relevance")).toEqual({});
    expect(sortQuery("popular")).toEqual({ sort: "popular", order: "desc" });
    expect(sortQuery("newest")).toEqual({ sort: "listedAt", order: "desc" });
    expect(sortQuery("price_asc")).toEqual({ sort: "price", order: "asc" });
    expect(sortQuery("price_desc")).toEqual({ sort: "price", order: "desc" });
    expect(sortQuery("title")).toEqual({ sort: "title", order: "asc" });
  });

  it("reaches the query as the group order, best sellers and new arrivals do (backend decision 090, BH §2.8)", () => {
    const base = { currency: "USD" } as const;
    expect(toQueryString(storeServicesQuery({ ...base, ...sortQuery("group") }))).toContain("_sort=group&_order=asc");
    expect(toQueryString(storeServicesQuery({ ...base, ...sortQuery("popular") }))).toContain("_sort=popular&_order=desc");
    expect(toQueryString(storeServicesQuery({ ...base, ...sortQuery("newest") }))).toContain("_sort=listedAt&_order=desc");
    expect(toQueryString(storeServicesQuery({ ...base, ...sortQuery("price_desc") }))).toContain("_sort=price&_order=desc");
    expect(toQueryString(storeServicesQuery({ ...base, ...sortQuery("relevance") }))).not.toContain("_sort");
  });

  it("the search route has no group order: it sends nothing for it", () => {
    expect(searchSortQuery("group")).toEqual({});
  });
});

describe("price range", () => {
  it("keeps a range in order and leaves one-sided ranges as they are", () => {
    expect(orderPriceRange(5, 20)).toEqual({ min: 5, max: 20 });
    expect(orderPriceRange(10, null)).toEqual({ min: 10, max: null });
    expect(orderPriceRange(null, 10)).toEqual({ min: null, max: 10 });
    expect(orderPriceRange(10, 10)).toEqual({ min: 10, max: 10 });
    expect(orderPriceRange(null, null)).toEqual({ min: null, max: null });
  });

  it("turns a reversed range round before the API sees it (it answers 422 on maxPrice)", () => {
    expect(orderPriceRange(30, 10)).toEqual({ min: 10, max: 30 });
    expect(orderPriceRange(50, 2)).toEqual({ min: 2, max: 50 });
  });

  it("takes a lowest price of 0 for no bound (one request for every spelling of the same range)", () => {
    expect(orderPriceRange(0, 20)).toEqual({ min: null, max: 20 });
    expect(orderPriceRange(0, null)).toEqual({ min: null, max: null });
    expect(orderPriceRange(20, 0)).toEqual({ min: null, max: 20 });
  });

  it("sends a bound the API accepts (whole, at most 12 digits) and leaves out anything else", () => {
    expect(priceParam(0)).toBe("0");
    expect(priceParam(26)).toBe("26");
    expect(priceParam(999_999_999_999)).toBe("999999999999");
    expect(priceParam(1_000_000_000_000)).toBeUndefined();
    expect(priceParam(null)).toBeUndefined();
    for (const bad of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 1e21]) expect(priceParam(bad)).toBeUndefined();
    expect(priceParam(26)).toMatch(/^\d{1,12}(\.\d{1,4})?$/);
  });
});

describe("categories", () => {
  it("reads the id as the number before the first hyphen", () => {
    expect(categoryId("4-carrier-unlock")).toBe(4);
    expect(categoryId("12")).toBe(12);
    expect(categoryId(" 7-apple ")).toBe(7);
    for (const none of ["", "carrier-unlock", "-4", "0-x", "x4-y", "4x", "1.5", "9999999999-x"]) expect(categoryId(none)).toBeNull();
  });

  it("resolves a listed category to the API's own slug and name, by id whatever the rest says", () => {
    const { entries, ids } = resolveCategories(["4", "2-old-name"], CATEGORIES);
    expect(entries).toEqual([
      { value: "4-carrier-unlock", id: 4, label: "Carrier unlock", known: true },
      { value: "2-samsung", id: 2, label: "Samsung", known: true },
    ]);
    expect(ids).toEqual([4, 2]);
  });

  it("counts the same category once, however it is spelled", () => {
    const { entries, ids } = resolveCategories(["4-carrier-unlock", "4", "4-whatever", "1-apple"], CATEGORIES);
    expect(entries.map((entry) => entry.value)).toEqual(["4-carrier-unlock", "1-apple"]);
    expect(ids).toEqual([4, 1]);
  });

  it("ignores an unlisted category (not sent to the API) but keeps a removable entry for it", () => {
    const { entries, ids } = resolveCategories(["99-old-phones", "zz", "1-apple"], CATEGORIES);
    expect(ids).toEqual([1]);
    expect(entries).toEqual([
      { value: "99-old-phones", id: 99, label: "old phones", known: false },
      { value: "zz", id: null, label: "zz", known: false },
      { value: "1-apple", id: 1, label: "Apple", known: true },
    ]);
    expect(resolveCategories(["99"], CATEGORIES).entries[0]?.label).toBe("99");
    expect(resolveCategories(["99-x"], []).ids).toEqual([]);
  });
});

describe("the Categories menu's groups (decision 024)", () => {
  const groups = [
    { id: 1, type: "imei", serviceCount: 5 },
    { id: 2, type: "server", serviceCount: 3 },
    { id: 3, type: "imei", serviceCount: 0 },
    { id: 4, type: "remote", serviceCount: 2 },
    { id: 5, type: "server", serviceCount: 0 },
  ] as const;
  const ids = (...args: Parameters<typeof menuCategories>) => menuCategories(...args).map((group) => group.id);
  const none = new Set<number>();

  it("lists every group that holds a service, in the API's order, while the list is narrowed to no type", () => {
    expect(ids(groups, [], none)).toEqual([1, 2, 4]);
  });

  it("lists only the groups of the type the list is narrowed to: the IMEI page has no server group", () => {
    expect(ids(groups, ["imei"], none)).toEqual([1]);
    expect(ids(groups, ["server"], none)).toEqual([2]);
    expect(ids(groups, ["file"], none)).toEqual([]);
  });

  it("lists the groups of every type a link names", () => {
    expect(ids(groups, ["imei", "remote"], none)).toEqual([1, 4]);
  });

  it("always keeps a chosen group, of another type or empty, so the menu can name it", () => {
    expect(ids(groups, ["imei"], new Set([2]))).toEqual([1, 2]);
    expect(ids(groups, ["imei"], new Set([5]))).toEqual([1, 5]);
    expect(ids(groups, [], new Set([3]))).toEqual([1, 2, 3, 4]);
  });

  it("returns the groups themselves, with everything they carry", () => {
    const [first] = menuCategories([{ id: 9, type: "imei", serviceCount: 1, slug: "9-x", name: "X" }], ["imei"], none);
    expect(first).toEqual({ id: 9, type: "imei", serviceCount: 1, slug: "9-x", name: "X" });
  });
});

describe("listFilterArgs", () => {
  it("is empty for no filter, so the request carries nothing but the currency and page", () => {
    expect(listFilterArgs(NO_FILTER)).toEqual({});
    const query = storeServicesQuery({ currency: "USD", ...listFilterArgs(NO_FILTER), start: 0, end: 24 });
    expect(query).toStrictEqual({ _start: 0, _end: 24, currency: "USD" });
  });

  it("carries every filter of the list: category ids, stock, type, brand, carrier, country, price range, search", () => {
    const args = listFilterArgs(
      filter({ q: " unlock ", category: [4, 1], inStock: true, type: ["imei"], brand: ["Samsung", "Apple"], network: ["EE"], country: ["US", "GB"], min: 5, max: 20 }),
    );
    expect(args).toEqual({
      q: "unlock",
      categoryId: [1, 4],
      availability: "in_stock",
      type: ["imei"],
      brand: ["Apple", "Samsung"],
      network: ["EE"],
      country: ["GB", "US"],
      minPrice: "5",
      maxPrice: "20",
    });
    const text = toQueryString(storeServicesQuery({ currency: "JOD", ...args }));
    expect(text).toContain("categoryId=1&categoryId=4");
    expect(text).toContain("availability=in_stock");
    expect(text).toContain("brand=Apple&brand=Samsung");
    expect(text).toContain("minPrice=5&maxPrice=20");
    expect(text).toContain("currency=JOD");
  });

  it("sends the same request for every order of the same filter (one cache entry)", () => {
    const a = listFilterArgs(filter({ brand: ["B", "A"], country: ["US", "GB"], category: [4, 1] }));
    const b = listFilterArgs(filter({ brand: ["A", "B"], country: ["GB", "US"], category: [1, 4] }));
    expect(a).toEqual(b);
  });

  it("drops what the API would answer 422 or 500 to: unknown types, malformed bounds, control characters, empty text", () => {
    const args = listFilterArgs(
      filter({ q: "\u0000 ", type: ["bogus", "file"], brand: ["\u0000", "Ap\u0000ple", "  "], network: ["\u0000x"], country: [], min: 1.5, max: 1e21 }),
    );
    expect(args).toEqual({ type: ["file"], brand: ["Apple"], network: ["x"] });
    expect(JSON.stringify(args)).not.toContain("\\u0000");
  });

  it("sends the type rent, and a type staff hid, as the visitor's link names it (the API answers an empty list)", () => {
    expect(SERVICE_TYPES).toEqual(["imei", "server", "rent", "remote", "file"]);
    expect(listFilterArgs(filter({ type: ["rent", "imei"] })).type).toEqual(["imei", "rent"]);
  });

  it("never sends a reversed range once it is fitted", () => {
    const fitted = orderPriceRange(30, 10);
    const args = listFilterArgs(filter(fitted));
    expect(Number(args.minPrice)).toBeLessThanOrEqual(Number(args.maxPrice));
  });
});

describe("cleanText", () => {
  it("removes control characters (the API answers 500 to a NUL byte) and trims", () => {
    expect(cleanText("  Apple ")).toBe("Apple");
    expect(cleanText("a\u0000b\tc\nd\u007f")).toBe("abcd");
    expect(cleanText("\u0000")).toBe("");
    expect(cleanText("فحص iCloud")).toBe("فحص iCloud");
  });
});

describe("paging", () => {
  it("reads a page number as a whole number from 1 to the cap", () => {
    expect(requestedPage(3)).toBe(3);
    expect(requestedPage(2.9)).toBe(2);
    for (const bad of [0, -4, Number.NaN, Number.NEGATIVE_INFINITY]) expect(requestedPage(bad)).toBe(1);
    expect(requestedPage(1e21)).toBe(MAX_PAGE);
    expect(requestedPage(Number.POSITIVE_INFINITY)).toBe(1);
    // 24 a page at the cap stays far below the API's `_start` limit of 10 000 000.
    expect((MAX_PAGE - 1) * 100).toBeLessThan(10_000_000);
  });

  it("counts pages, and an empty list is still page 1", () => {
    expect(pageCount(0, 24)).toBe(1);
    expect(pageCount(24, 24)).toBe(1);
    expect(pageCount(25, 24)).toBe(2);
    expect(pageCount(11, 8)).toBe(2);
    expect(pageCount(5, 0)).toBe(5);
  });

  it("turns a page past the end into the last page", () => {
    expect(clampPage(2, 11, 8)).toBe(2);
    expect(clampPage(3, 11, 8)).toBe(2);
    expect(clampPage(999, 11, 8)).toBe(2);
    expect(clampPage(5, 0, 8)).toBe(1);
    expect(clampPage(-1, 11, 8)).toBe(1);
    expect(clampPage(1e21, 100, 24)).toBe(5);
  });
});
