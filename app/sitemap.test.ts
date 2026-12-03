// sitemap.xml and the Help Center switch (decision 014): `/help` and the help articles are listed while the Help Center is on (and for a
// server that does not send the switch); with it off they are left out, and the articles are not even asked for. The API reads are
// replaced; the sitemap's own code runs.
import { beforeEach, describe, expect, it, vi } from "vitest";

const reads = vi.hoisted(() => ({
  config: {} as Record<string, unknown>,
  articles: [{ slug: "3-where-is-my-order", updatedAt: "2026-11-01T00:00:00.000Z" }],
  helpAsked: 0,
}));

vi.mock("@/lib/api/public", () => ({
  getStoreConfig: async () => ({ legalDocuments: [], ...reads.config }),
  listContentPages: async () => ({ data: [], total: 0 }),
  listHelpArticles: async () => {
    reads.helpAsked += 1;
    return { data: reads.articles, total: reads.articles.length };
  },
}));
vi.mock("@/lib/catalog", () => ({ allListedServices: async () => [{ slug: "1-icloud-check" }] }));

import sitemap from "./sitemap";

const paths = async () => (await sitemap()).map((entry) => new URL(entry.url).pathname);

beforeEach(() => {
  reads.config = {};
  reads.helpAsked = 0;
});

describe("sitemap.xml", () => {
  it("lists the help center and its articles for a server that does not send the switch (a deploy can lag)", async () => {
    const listed = await paths();
    expect(listed).toEqual(["/en", "/en/services", "/en/help", "/en/services/1-icloud-check", "/en/help/3-where-is-my-order"]);
  });

  it("lists them while the help center is on", async () => {
    reads.config = { helpCenter: true };
    const listed = await paths();
    expect(listed).toContain("/en/help");
    expect(listed).toContain("/en/help/3-where-is-my-order");
  });

  it("leaves /help and the help articles out while the help center is off, and keeps everything else", async () => {
    reads.config = { helpCenter: false };
    const listed = await paths();
    expect(listed).toEqual(["/en", "/en/services", "/en/services/1-icloud-check"]);
    expect(listed.filter((path) => path.startsWith("/en/help"))).toEqual([]);
    expect(reads.helpAsked).toBe(0);
  });
});
