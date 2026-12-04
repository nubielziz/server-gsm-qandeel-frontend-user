// The sections of the home page (decision 019): a services section and a pictures section drawn from the checked sections, the
// way the page draws them, and the read that fails soft. The API reads are replaced; the components run as they are.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { common } from "@/lib/i18n/messages/common";
import { store } from "@/lib/i18n/messages/store";
import { readHomeSections, type HomeSectionView, type ImagesSectionView, type ServicesSectionView } from "@/lib/store/home-sections";
import { serviceCardLabels } from "@/components/store/card-labels";

const reads = vi.hoisted(() => ({
  sections: vi.fn<(currency: string) => Promise<unknown>>(),
  currency: { code: "USD", decimals: 2 },
}));

vi.mock("@/lib/api/public", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/public")>()),
  listHomeSections: reads.sections,
}));
vi.mock("@/lib/currency", () => ({ getCurrency: async () => reads.currency }));

import { HomeSectionList, HomeSections, HomeSectionsSkeleton } from "./home-sections";
import { ImagesSection } from "./images-section";
import { ServicesSection } from "./services-section";

const t = store.home.sections;
const cardLabels = serviceCardLabels(store, common);
const hash = "7db48410b0249faa175969aa2caa6d316adf34466f57a071ce6ad60e7bb1e022";

const card = (id: number, patch: Record<string, unknown> = {}) => ({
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
});

const rawServices = (id: number, count: number, patch: Record<string, unknown> = {}) => ({
  id,
  title: "Black discount",
  kind: "services",
  source: "popular",
  category: null,
  services: Array.from({ length: count }, (_, i) => card(id * 100 + i + 1)),
  images: [],
  ...patch,
});

const rawPicture = (id: number, patch: Record<string, unknown> = {}) => ({
  id,
  title: `Offer ${id}`,
  linkUrl: null,
  imageUrl: `/store/v1/media/${hash}.jpg`,
  width: 1200,
  height: 400,
  ...patch,
});

const rawImages = (id: number, pictures: unknown[], patch: Record<string, unknown> = {}) => ({
  id,
  title: "Weekend offers",
  kind: "images",
  source: null,
  category: null,
  services: [],
  images: pictures,
  ...patch,
});

/** The section the reader makes of one row of the answer. */
function read<T extends HomeSectionView>(row: unknown): T {
  const [section] = readHomeSections([row]);
  return section as T;
}

const servicesHtml = (row: unknown) =>
  renderToStaticMarkup(<ServicesSection section={read<ServicesSectionView>(row)} decimals={2} cardLabels={cardLabels} t={t} />);
const imagesHtml = (row: unknown) => renderToStaticMarkup(<ImagesSection section={read<ImagesSectionView>(row)} t={t} />);
const count = (html: string, text: string) => html.split(text).length - 1;

describe("a services section", () => {
  it("is a region named by its title, with one full card for each service", () => {
    const html = servicesHtml(rawServices(5, 3));
    expect(html).toContain('aria-labelledby="home-section-5"');
    expect(html).toContain('<h2 id="home-section-5"');
    expect(html).toContain("<bdi>Black discount</bdi>");
    expect(count(html, "<article")).toBe(3);
    for (const title of ["Service 501", "Service 502", "Service 503"]) expect(html).toContain(title);
    // The price and the order link are the card's own.
    expect(html).toContain("$9.00");
    expect(html).toContain('href="/en/checkout?service=service-501"');
    expect(html).toContain('href="/en/services/service-501"');
  });

  it("is one list of items in one line that scrolls sideways and snaps", () => {
    const html = servicesHtml(rawServices(5, 3));
    expect(html).toContain('<ul role="list"');
    expect(html).toContain("overflow-x-auto");
    expect(html).toContain("snap-x snap-proximity");
    expect(html).toContain("[scrollbar-width:none]");
    expect(html).toContain("[scroll-padding-inline:var(--gutter)]");
    expect(count(html, '<li class="grid w-[15rem] shrink-0 snap-start sm:w-[17rem]">')).toBe(3);
  });

  it("has the two buttons, named, hidden until the script has measured the row", () => {
    const html = servicesHtml(rawServices(5, 8));
    expect(html).toMatch(/<div hidden="" class="[^"]*max-lg:hidden[^"]*"><button[^>]*aria-label="Scroll back"/);
    expect(html).toMatch(/<div hidden="" class="[^"]*max-lg:hidden[^"]*"><button[^>]*aria-label="Scroll forward"/);
  });

  it("links to the catalog in the section's sort, or to its group, and to nothing for a manual pick", () => {
    const popular = servicesHtml(rawServices(5, 2, { source: "popular" }));
    expect(popular).toContain('href="/en/services?sort=popular"');
    expect(popular).toContain("View all");
    expect(servicesHtml(rawServices(5, 2, { source: "newest" }))).toContain('href="/en/services?sort=newest"');
    expect(servicesHtml(rawServices(5, 2, { source: "featured" }))).toContain('href="/en/services"');
    const group = servicesHtml(rawServices(5, 2, { source: "category", category: { id: 4, slug: "4-carrier-unlock", name: "Carrier Unlock" } }));
    expect(group).toContain('href="/en/services?category=4-carrier-unlock"');
    const manual = servicesHtml(rawServices(5, 2, { source: "manual" }));
    expect(manual).not.toContain("View all");
    expect(manual).not.toContain('href="/en/services?');
  });

  it("gives no card the priority: the hero owns the page's LCP", () => {
    const html = servicesHtml(rawServices(5, 2, { services: [card(1, { imageUrl: `/store/v1/media/${hash}.jpg` }), card(2)] }));
    expect(html).not.toMatch(/fetchpriority="high"/i);
    expect(html).not.toContain('loading="eager"');
    expect(html).not.toContain("preload");
  });
});

describe("a pictures section", () => {
  it("is a region named by its title, with each picture as an image with the server's size and its title as the alt text", () => {
    const html = imagesHtml(rawImages(7, [rawPicture(1), rawPicture(2, { width: 800, height: 600 })]));
    expect(html).toContain('aria-labelledby="home-section-7"');
    expect(html).toContain("<bdi>Weekend offers</bdi>");
    expect(count(html, "<img")).toBe(2);
    expect(html).toContain('alt="Offer 1"');
    expect(html).toContain('alt="Offer 2"');
    expect(html).toContain('width="1200"');
    expect(html).toContain('height="400"');
    expect(html).toContain('width="800"');
    expect(html).toContain('height="600"');
    expect(html).toContain("object-cover");
    expect(html).toContain("rounded-card border border-line");
    expect(html).toContain("shadow-card");
  });

  it("gives the tiles of a row the ratio of the first picture", () => {
    const html = imagesHtml(rawImages(7, [rawPicture(1), rawPicture(2, { width: 800, height: 600 }), rawPicture(3, { width: 300, height: 900 })]));
    expect(count(html, "aspect-ratio:1200 / 400")).toBe(3);
    expect(html).not.toContain("aspect-ratio:800");
    expect(html).not.toContain("aspect-ratio:300");
  });

  it("fills the row with one picture", () => {
    const html = imagesHtml(rawImages(7, [rawPicture(1)]));
    expect(count(html, "<li")).toBe(1);
    expect(html).toContain('<li class="w-full shrink-0">');
    expect(html).not.toContain("md:grid");
    expect(html).toContain('sizes="(min-width: 1440px) 1376px, 100vw"');
  });

  it("shares the row between two pictures from md up, and is the sideways row below", () => {
    const html = imagesHtml(rawImages(7, [rawPicture(1), rawPicture(2)]));
    expect(count(html, "<li")).toBe(2);
    expect(html).toContain("md:grid md:overflow-visible");
    expect(html).toContain("md:grid-cols-2");
    expect(count(html, "w-[min(22rem,85%)] shrink-0 snap-start md:w-auto")).toBe(2);
    expect(html).toContain("overflow-x-auto");
  });

  it("shares the row between three pictures in three columns", () => {
    const html = imagesHtml(rawImages(7, [rawPicture(1), rawPicture(2), rawPicture(3)]));
    expect(count(html, "<li")).toBe(3);
    expect(html).toContain("md:grid-cols-3");
    expect(html).not.toContain("md:grid-cols-2");
  });

  it("keeps five pictures in the sideways row of 22rem tiles, with the buttons", () => {
    const html = imagesHtml(rawImages(7, [1, 2, 3, 4, 5].map((id) => rawPicture(id))));
    expect(count(html, "<li")).toBe(5);
    expect(count(html, '<li class="w-[min(22rem,85%)] shrink-0 snap-start">')).toBe(5);
    expect(html).not.toContain("md:grid");
    expect(html).toContain("snap-x snap-proximity");
    expect(html).toContain('aria-label="Scroll back"');
    expect(html).toContain('aria-label="Scroll forward"');
  });

  it("links a picture to a site path with a plain link inside the site", () => {
    const html = imagesHtml(rawImages(7, [rawPicture(1, { linkUrl: "/services?sort=newest" })]));
    expect(html).toContain('href="/en/services?sort=newest"');
    expect(html).not.toContain("_blank");
    expect(html).not.toContain("opens in a new tab");
  });

  it("opens an https address in a new tab and says so to screen readers", () => {
    const html = imagesHtml(rawImages(7, [rawPicture(1, { linkUrl: "https://example.com/offer" })]));
    expect(html).toContain('href="https://example.com/offer"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("(opens in a new tab)");
  });

  it("draws a picture without a link as a plain box, and an unsafe link as none", () => {
    for (const linkUrl of [null, "", "javascript:alert(1)", "http://example.com", "//evil.example/x"]) {
      const html = imagesHtml(rawImages(7, [rawPicture(1, { linkUrl })]));
      expect(html, String(linkUrl)).not.toContain("<a ");
      expect(html, String(linkUrl)).toContain('alt="Offer 1"');
    }
  });

  it("loads every picture lazily: none is the page's main image", () => {
    const html = imagesHtml(rawImages(7, [rawPicture(1), rawPicture(2)]));
    expect(count(html, 'loading="lazy"')).toBe(2);
    expect(html).not.toMatch(/fetchpriority="high"/i);
    expect(html).not.toContain('loading="eager"');
  });

  it("takes a tab stop only when nothing in a row that can scroll is a link", () => {
    expect(imagesHtml(rawImages(7, [rawPicture(1), rawPicture(2)]))).toContain('<ul role="list" tabindex="0" aria-labelledby="home-section-7"');
    expect(imagesHtml(rawImages(7, [rawPicture(1), rawPicture(2, { linkUrl: "/services" })]))).not.toContain("tabindex");
    expect(imagesHtml(rawImages(7, [rawPicture(1)]))).not.toContain("tabindex");
    expect(servicesHtml(rawServices(5, 3))).not.toContain("tabindex");
  });

  it("has no View all", () => {
    expect(imagesHtml(rawImages(7, [rawPicture(1)]))).not.toContain("View all");
  });
});

describe("HomeSectionList", () => {
  it("draws the sections of both kinds in the server's order", () => {
    const sections = readHomeSections([rawServices(1, 2, { title: "First" }), rawImages(2, [rawPicture(1)], { title: "Second" }), rawServices(3, 1, { title: "Third" })]);
    const html = renderToStaticMarkup(<HomeSectionList sections={sections} decimals={2} cardLabels={cardLabels} />);
    const at = (text: string) => html.indexOf(`<bdi>${text}</bdi>`);
    expect(at("First")).toBeGreaterThan(-1);
    expect(at("Second")).toBeGreaterThan(at("First"));
    expect(at("Third")).toBeGreaterThan(at("Second"));
    expect(count(html, "<section")).toBe(3);
  });
});

describe("HomeSections: the read", () => {
  beforeEach(() => {
    reads.sections.mockReset();
    reads.currency = { code: "USD", decimals: 2 };
  });

  const draw = async () => {
    const element = await HomeSections();
    return element === null ? "" : renderToStaticMarkup(element);
  };

  it("reads the sections in the visitor's currency and draws them", async () => {
    reads.currency = { code: "JOD", decimals: 3 };
    reads.sections.mockResolvedValue([rawServices(1, 2), rawImages(2, [rawPicture(1)])]);
    const html = await draw();
    expect(reads.sections).toHaveBeenCalledWith("JOD");
    expect(html).toContain("Black discount");
    expect(html).toContain("Weekend offers");
    expect(html).toContain("$9.000");
  });

  it("shows no section, and does not throw, when the read fails", async () => {
    reads.sections.mockRejectedValue(new Error("the API is down"));
    expect(await HomeSections()).toBeNull();
  });

  it("shows nothing for an empty, malformed or unusable answer", async () => {
    for (const answer of [[], null, undefined, "x", {}, [rawServices(1, 0)], [{ kind: "video" }]]) {
      reads.sections.mockResolvedValue(answer);
      expect(await HomeSections(), JSON.stringify(answer)).toBeNull();
    }
  });
});

describe("HomeSectionsSkeleton", () => {
  it("holds the place of two rows: a heading and six cards each, of the card's size", () => {
    const html = renderToStaticMarkup(<HomeSectionsSkeleton />);
    expect(count(html, 'class="grid min-w-0 gap-4"')).toBe(2);
    expect(count(html, "p-5 shadow-card")).toBe(12);
    expect(count(html, '<div class="grid w-[15rem] shrink-0 sm:w-[17rem]">')).toBe(12);
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain("<h2");
  });

  it("can hold another number of rows", () => {
    expect(count(renderToStaticMarkup(<HomeSectionsSkeleton rows={3} />), 'class="grid min-w-0 gap-4"')).toBe(3);
  });
});
