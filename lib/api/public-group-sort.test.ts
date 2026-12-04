// The group sort of the services list (decision 020, backend decision 090) against a stubbed `fetch`: the shop may be released before
// the backend that knows `_sort=group`, which answers 422 to an unknown sort. `listStoreServices` then reads the same page once more
// without a sort, only for that case, and says so (`refused`).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.7" }),
  cookies: async () => ({ toString: () => "" }),
}));
vi.mock("next/server", () => ({ connection: async () => {} }));

import { isApiError } from "./errors";
import { listStoreServices } from "./public";

/** The URLs asked for, and the statuses the stub answers in turn (the last one repeats). */
let urls: string[] = [];
let statuses: number[] = [];

const ROW = { id: 1, slug: "1-service", title: "Service", category: { id: 4, slug: "4-checks", name: "Checks" } };

beforeEach(() => {
  urls = [];
  statuses = [200];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      urls.push(url);
      const status = statuses[Math.min(urls.length - 1, statuses.length - 1)];
      const ok = status < 400;
      return new Response(JSON.stringify(ok ? [ROW] : { status, code: "VALIDATION_FAILED", title: "Unprocessable" }), {
        status,
        headers: { "content-type": ok ? "application/json" : "application/problem+json", "x-total-count": "1" },
      });
    }),
  );
});

afterEach(() => vi.unstubAllGlobals());

/** The query keys of a requested URL. */
const keysOf = (url: string) => [...new URL(url).searchParams.keys()];

describe("listStoreServices with the group sort", () => {
  it("asks for the group order once, and says the API took it", async () => {
    const page = await listStoreServices({ currency: "USD", sort: "group", start: 0, end: 100 });
    expect(urls).toHaveLength(1);
    expect(new URL(urls[0]).searchParams.get("_sort")).toBe("group");
    expect(new URL(urls[0]).searchParams.get("_order")).toBe("asc");
    expect(page.refused).toBe(false);
    expect(page.total).toBe(1);
    expect(page.data).toEqual([ROW]);
  });

  it("reads the same page again without a sort when the API answers 422, and says it was refused", async () => {
    statuses = [422, 200];
    const page = await listStoreServices({ currency: "USD", sort: "group", categoryId: [4], brand: ["Apple"], start: 100, end: 200 });
    expect(urls).toHaveLength(2);
    const [first, retry] = urls.map((url) => new URL(url).searchParams);
    expect(first.get("_sort")).toBe("group");
    // The same window and filters, and neither `_sort` nor `_order` (an order alone is a 422 too).
    expect(retry.has("_sort")).toBe(false);
    expect(retry.has("_order")).toBe(false);
    expect(retry.get("_start")).toBe("100");
    expect(retry.get("_end")).toBe("200");
    expect(retry.get("currency")).toBe("USD");
    expect(retry.getAll("categoryId")).toEqual(["4"]);
    expect(retry.getAll("brand")).toEqual(["Apple"]);
    expect(page.refused).toBe(true);
    expect(page.data).toEqual([ROW]);
  });

  it("retries once only: a second 422 is the page's failure", async () => {
    statuses = [422];
    const failure = await listStoreServices({ currency: "USD", sort: "group" }).catch((error: unknown) => error);
    expect(urls).toHaveLength(2);
    expect(isApiError(failure) && failure.status).toBe(422);
  });

  it("does not retry any other failure of the group sort", async () => {
    statuses = [500];
    const failure = await listStoreServices({ currency: "USD", sort: "group" }).catch((error: unknown) => error);
    expect(urls).toHaveLength(1);
    expect(isApiError(failure) && failure.status).toBe(500);
  });
});

describe("listStoreServices with any other sort or none", () => {
  it("never retries a 422 of another sort: it is the page's failure, after one request", async () => {
    statuses = [422];
    for (const sort of ["popular", "price", undefined] as const) {
      urls = [];
      const failure = await listStoreServices({ currency: "USD", sort }).catch((error: unknown) => error);
      expect(urls, String(sort)).toHaveLength(1);
      expect(isApiError(failure) && failure.status, String(sort)).toBe(422);
    }
  });

  it("answers `refused: false` and sends no group sort", async () => {
    const page = await listStoreServices({ currency: "USD", sort: "popular" });
    expect(page.refused).toBe(false);
    expect(new URL(urls[0]).searchParams.get("_sort")).toBe("popular");
    expect(keysOf(urls[0])).not.toContain("locale");
  });
});
