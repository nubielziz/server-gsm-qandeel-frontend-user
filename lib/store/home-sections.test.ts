import { describe, expect, it } from "vitest";
import type { StoreServiceCard } from "@/lib/api/types";
import { MAX_HOME_SECTIONS, readHomeSections } from "./home-sections";

const hash = "7db48410b0249faa175969aa2caa6d316adf34466f57a071ce6ad60e7bb1e022";

/** A card as `GET /store/v1/services` writes it (the fields the page checks and the card reads). */
const card = (id: number, patch: Record<string, unknown> = {}): StoreServiceCard =>
  ({
    id,
    slug: `service-${id}`,
    title: `Service ${id}`,
    summary: "",
    brand: "Apple",
    network: "",
    country: "",
    isFeatured: false,
    type: "imei",
    deliveryTime: "",
    category: { id: 4, slug: "4-carrier-unlock", name: "Carrier Unlock" },
    availability: "on_request",
    deliveryMinutes: 60,
    etaText: "",
    listedAt: null,
    imageUrl: null,
    price: { currency: "USD", fxRate: "1.00000000", net: "9.0000", tax: "0.0000", gross: "9.0000", taxRate: "0.00", taxCountry: null },
    ...patch,
  }) as StoreServiceCard;

/** A `services` section of the server's answer. */
const services = (id: number, patch: Record<string, unknown> = {}) => ({
  id,
  title: `Section ${id}`,
  kind: "services",
  source: "manual",
  category: null,
  services: [card(id * 10 + 1), card(id * 10 + 2)],
  images: [],
  ...patch,
});

const picture = (id: number, patch: Record<string, unknown> = {}) => ({
  id,
  title: `Offer ${id}`,
  linkUrl: null,
  imageUrl: `/store/v1/media/${hash}.jpg`,
  width: 1200,
  height: 400,
  ...patch,
});

/** An `images` section of the server's answer. */
const images = (id: number, patch: Record<string, unknown> = {}) => ({
  id,
  title: `Pictures ${id}`,
  kind: "images",
  source: null,
  category: null,
  services: [],
  images: [picture(id * 10 + 1)],
  ...patch,
});

describe("readHomeSections: what the page draws", () => {
  it("keeps the server's order and both kinds", () => {
    const sections = readHomeSections([services(1), images(2), services(3)]);
    expect(sections.map((s) => [s.kind, s.id, s.title])).toEqual([
      ["services", 1, "Section 1"],
      ["images", 2, "Pictures 2"],
      ["services", 3, "Section 3"],
    ]);
  });

  it("gives a services section its cards as the server sent them, and a pictures section its pictures", () => {
    const [first, second] = readHomeSections([services(1), images(2)]);
    expect(first.kind === "services" && first.services.map((c) => c.id)).toEqual([11, 12]);
    expect(second.kind === "images" && second.pictures.map((p) => p.id)).toEqual([21]);
  });

  it("takes at most 12 sections", () => {
    const rows = Array.from({ length: MAX_HOME_SECTIONS + 3 }, (_, i) => services(i + 1));
    const sections = readHomeSections(rows);
    expect(sections).toHaveLength(12);
    expect(sections.map((s) => s.id)).toEqual(rows.slice(0, 12).map((s) => s.id));
  });

  it("counts only the sections it draws against the limit", () => {
    const broken = Array.from({ length: 5 }, (_, i) => services(100 + i, { services: [] }));
    const good = Array.from({ length: MAX_HOME_SECTIONS }, (_, i) => services(i + 1));
    expect(readHomeSections([...broken, ...good])).toHaveLength(MAX_HOME_SECTIONS);
  });

  it("is empty for no sections", () => {
    expect(readHomeSections([])).toEqual([]);
  });
});

describe("readHomeSections: a section the page cannot draw is left out, the others stay", () => {
  it("drops an unknown kind", () => {
    expect(readHomeSections([services(1, { kind: "video" }), images(2, { kind: "" }), services(3, { kind: undefined }), services(4)]).map((s) => s.id)).toEqual([4]);
  });

  it("drops a services section without a card, or whose services are not a list", () => {
    const rows = [services(1, { services: [] }), services(2, { services: null }), services(3, { services: "x" }), services(4, { services: undefined }), services(5)];
    expect(readHomeSections(rows).map((s) => s.id)).toEqual([5]);
  });

  it("drops an images section without a usable picture, or whose pictures are not a list", () => {
    const rows = [images(1, { images: [] }), images(2, { images: null }), images(3, { images: {} }), images(4, { images: [picture(41, { width: 0 })] }), images(5)];
    expect(readHomeSections(rows).map((s) => s.id)).toEqual([5]);
  });

  it("drops a section without a title or a usable id", () => {
    const rows = [services(1, { title: "" }), services(2, { title: "   " }), services(3, { title: 5 }), services(4, { id: 0 }), services(5, { id: "7" }), services(6, { id: 1.5 }), services(7)];
    expect(readHomeSections(rows).map((s) => s.id)).toEqual([7]);
  });

  it("keeps the cards the service card can draw and drops the others of the same section", () => {
    const bad = [
      null,
      "card",
      card(1, { id: "1" }),
      card(2, { slug: "" }),
      card(3, { title: "  " }),
      card(4, { type: undefined }),
      card(5, { price: null }),
      card(6, { price: { currency: "USD" } }),
      card(7, { price: { gross: 9, currency: "USD" } }),
    ];
    const [section] = readHomeSections([services(1, { services: [...bad, card(8)] })]);
    expect(section.kind === "services" && section.services.map((c) => c.id)).toEqual([8]);
  });

  it("never throws on an answer that is not a list of sections", () => {
    for (const answer of [null, undefined, "sections", 5, true, {}, { sections: [services(1)] }]) {
      expect(readHomeSections(answer), String(answer)).toEqual([]);
    }
    expect(readHomeSections([null, undefined, 5, "x", [], {}, [services(1)]])).toEqual([]);
  });
});

describe("readHomeSections: the View all address of a services section", () => {
  const viewAll = (patch: Record<string, unknown>) => {
    const [section] = readHomeSections([services(1, patch)]);
    return section.kind === "services" ? section.viewAll : "not a services section";
  };

  it("opens the catalog in the sort of the section", () => {
    expect(viewAll({ source: "popular" })).toBe("/en/services?sort=popular");
    expect(viewAll({ source: "newest" })).toBe("/en/services?sort=newest");
  });

  it("opens the whole catalog for the featured services", () => {
    expect(viewAll({ source: "featured" })).toBe("/en/services");
  });

  it("opens the catalog filtered by the group, as the category menu does", () => {
    expect(viewAll({ source: "category", category: { id: 4, slug: "4-carrier-unlock", name: "Carrier Unlock" } })).toBe(
      "/en/services?category=4-carrier-unlock",
    );
    expect(viewAll({ source: "category", category: { id: 9, slug: "9-a&b c", name: "A&B C" } })).toBe("/en/services?category=9-a%26b%20c");
  });

  it("has none for a manual pick, an unknown source or a group that is gone", () => {
    expect(viewAll({ source: "manual" })).toBeNull();
    expect(viewAll({ source: "random" })).toBeNull();
    expect(viewAll({ source: null })).toBeNull();
    expect(viewAll({ source: "category", category: null })).toBeNull();
    expect(viewAll({ source: "category", category: { id: 4, slug: "", name: "Carrier Unlock" } })).toBeNull();
    expect(viewAll({ source: "category" })).toBeNull();
  });
});

describe("readHomeSections: the pictures of an images section", () => {
  const pictures = (rows: unknown[]) => {
    const [section] = readHomeSections([images(1, { images: rows })]);
    return section?.kind === "images" ? section.pictures : [];
  };

  it("keeps the order, the alt text, the size and the media path", () => {
    expect(pictures([picture(1), picture(2, { width: 800, height: 600 })])).toEqual([
      { id: 1, title: "Offer 1", imageUrl: `/store/v1/media/${hash}.jpg`, width: 1200, height: 400, link: null },
      { id: 2, title: "Offer 2", imageUrl: `/store/v1/media/${hash}.jpg`, width: 800, height: 600, link: null },
    ]);
  });

  it("drops a picture whose image is not a media path of this site", () => {
    const rows = [
      picture(1, { imageUrl: "https://evil.example/a.jpg" }),
      picture(2, { imageUrl: "/images/home-hero.jpg" }),
      picture(3, { imageUrl: "//evil.example/store/v1/media/a.jpg" }),
      picture(4, { imageUrl: "/store/v1/media/" }),
      picture(5, { imageUrl: null }),
      picture(6, { imageUrl: 5 }),
      picture(7, { imageUrl: undefined }),
      picture(8),
    ];
    expect(pictures(rows).map((p) => p.id)).toEqual([8]);
  });

  it("drops a picture whose width or height is not a positive number", () => {
    const rows = [
      picture(1, { width: 0 }),
      picture(2, { height: 0 }),
      picture(3, { width: -5 }),
      picture(4, { height: -1 }),
      picture(5, { width: "1200" }),
      picture(6, { height: null }),
      picture(7, { width: Number.NaN }),
      picture(8, { height: Number.POSITIVE_INFINITY }),
      picture(9, { width: undefined }),
      picture(10),
    ];
    expect(pictures(rows).map((p) => p.id)).toEqual([10]);
  });

  it("drops a picture without a title or a usable id, and anything that is not a row", () => {
    const rows = [picture(1, { title: "" }), picture(2, { title: "  " }), picture(3, { title: null }), picture(4, { id: 0 }), null, "x", [], picture(5)];
    expect(pictures(rows).map((p) => p.id)).toEqual([5]);
  });

  it("reads a link like a banner's: a site path inside the site, an https address in a new tab", () => {
    const links = pictures([
      picture(1, { linkUrl: "/services" }),
      picture(2, { linkUrl: "/en/services?sort=newest" }),
      picture(3, { linkUrl: "https://example.com/offer?a=1" }),
    ]).map((p) => p.link);
    expect(links).toEqual([
      { href: "/en/services", external: false },
      { href: "/en/services?sort=newest", external: false },
      { href: "https://example.com/offer?a=1", external: true },
    ]);
  });

  it("has no link without one, and keeps the picture when the link is not safe", () => {
    const rows = [
      picture(1),
      picture(2, { linkUrl: "" }),
      picture(3, { linkUrl: "javascript:alert(1)" }),
      picture(4, { linkUrl: "http://example.com" }),
      picture(5, { linkUrl: "//evil.example/x" }),
      picture(6, { linkUrl: "data:text/html,<p>x</p>" }),
      picture(7, { linkUrl: "services" }),
      picture(8, { linkUrl: 5 }),
    ];
    const read = pictures(rows);
    expect(read.map((p) => p.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const p of read) expect(p.link, String(p.id)).toBeNull();
  });
});
