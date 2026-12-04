// The home page below the hero (shop decision 019): the hero and the brand tiles stay, and the rows staff build in the console
// follow them (`GET /store/v1/home-sections`): a services section (full cards side by side in one row that scrolls, with
// "Scroll back" and "Scroll forward" from lg up and a "View all" link where the services have a catalog page) and a pictures
// section (one picture fills the row, two and three share it, four to six scroll). The specs make their own sections through the
// staff helpers (`withHomeSection`, e2e/admin.ts) and delete them again; a title starts with "E2E " so a run that died can be
// cleaned up. The site caches the sections for up to 30 s (`catalog` profile): a section is looked for with a reload inside
// `toPass` (F03 rules). Also here: the category menu of the phone drawer (plan F31, BH §2.3 and §2.7), the nav row, and the
// header and the home page by rank: one account menu with one Sign out and no price list for any rank (decision 003), the
// welcome card with the same addresses for both ranks, and the currency choice kept on a retail account only. Every test that
// signs in uses a throwaway account (`freshAccount`).
import { type APIRequestContext, type Locator, type Page } from "@playwright/test";
import { E2E_SECTION_PREFIX, removeE2eHomeSections, withHomeSection } from "./admin";
import { expect, test } from "./fixtures";
import { freshAccount, go, openUntilSection, sectionOf } from "./helpers";

type ApiCategory = { id: number; slug: string; name: string; serviceCount: number };
type ApiSection = {
  id: number;
  title: string;
  kind: "services" | "images";
  services: { slug: string; title: string }[];
  images: { id: number; title: string; linkUrl: string | null; imageUrl: string; width: number; height: number }[];
};

/** Section and menu texts, as the visitor reads them. */
const TEXT = {
  viewAll: "View all",
  scrollBack: "Scroll back",
  scrollForward: "Scroll forward",
  categories: "Categories",
  removedFromRow: ["All services", "All categories"],
  // Blocks the home page lost with decision 019 (the headings of the featured collections, the steps, the banners).
  removedBlocks: ["How it works", "Featured collections", "More from IMEI-HUB"],
  openMenu: "Open menu",
  menu: "Menu",
  // The five service types: the server sends every type on show, and with none hidden (the default) that is all five (decision 015).
  navRow: ["IMEI services", "Server services", "Rent services", "File services", "Remote services", "My orders", "Help center", "Support"],
} as const;

/** The width from which the shop header shows the nav row and a row shows its buttons (Tailwind `lg`); under it a phone has a drawer and touch. */
const DESKTOP_NAV = 1024;

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The categories the API lists (only ones with a service), through the site's rewrite. */
async function apiCategories(request: APIRequestContext): Promise<ApiCategory[]> {
  const res = await request.get("/store/v1/categories");
  expect(res.status(), await res.text()).toBe(200);
  const categories = ((await res.json()) as { categories: ApiCategory[] }).categories;
  return categories.filter((category) => category.serviceCount > 0);
}

/** The sections the API gives the home page in USD (what a visitor without a currency cookie sees), through the site's rewrite. */
async function apiSections(request: APIRequestContext): Promise<ApiSection[]> {
  const res = await request.get("/store/v1/home-sections?currency=USD");
  expect(res.status(), await res.text()).toBe(200);
  return ((await res.json()) as { sections: ApiSection[] }).sections;
}

/** The accessible name of a category link: its name, then its `serviceCount` in brackets ("Apple (2)"). */
const categoryName = (category: ApiCategory) => new RegExp(`^${escapeRegExp(category.name)}\\s*\\(${category.serviceCount}\\)$`);

/** The sideways list of a section: the one that scrolls (the lists inside a card are its pills). */
const rowOf = (section: Locator) => section.locator('ul[role="list"]').first();

/** The title links of a section's cards, as paths, in order. */
const hrefsOf = (section: Locator) => section.getByRole("article").locator("h3 a").evaluateAll((links) => links.map((link) => link.getAttribute("href")));

/** `scrollLeft`, `scrollWidth` and `clientWidth` of a list. */
const scrollOf = (list: Locator) => list.evaluate((el) => ({ left: el.scrollLeft, width: el.scrollWidth, view: el.clientWidth }));

/** An image of the page has been fetched and decoded (lazy images wait until they near the viewport: bring it there first). */
async function expectLoaded(image: Locator) {
  await image.scrollIntoViewIfNeeded();
  await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0), { timeout: 30_000 }).toBe(true);
}

/**
 * Opens the list of category links as a phone visitor does: the drawer and its "Categories" block. Returns the element that
 * holds the links.
 */
async function openCategories(page: Page): Promise<Locator> {
  const text = TEXT;
  await page.getByRole("button", { name: text.openMenu, exact: true }).click();
  const drawer = page.getByRole("dialog", { name: text.menu, exact: true });
  await expect(drawer).toBeVisible();
  await drawer.locator("summary", { hasText: text.categories }).click();
  const list = drawer.locator("details ul");
  await expect(list).toBeVisible();
  return list;
}

/** Every category of the API is a link with its count that opens the catalog filtered by it, and nothing else is listed. */
async function expectEveryCategory(list: Locator, categories: ApiCategory[]) {
  await expect(list.getByRole("link")).toHaveCount(categories.length);
  for (const category of categories) {
    await expect(list.getByRole("link", { name: categoryName(category) })).toHaveAttribute("href", `/en/services?category=${category.slug}`);
  }
}

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, "the page scrolls sideways").toBeLessThanOrEqual(0);
  const [scroll, client] = await page.locator("header").first().evaluate((element) => [element.scrollWidth, element.clientWidth]);
  expect(scroll, "the header content is wider than the header").toBeLessThanOrEqual(client);
}

/** A control lies inside the viewport, on both sides. */
async function expectInsideViewport(page: Page, locator: Locator) {
  const box = await locator.boundingBox();
  const width = page.viewportSize()?.width ?? 0;
  expect(box, "the control is not on screen").not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(width);
}

// A section made by a run that died is removed first: the page holds at most 12 sections and the demo database starts with three.
test.beforeAll(async () => {
  await removeE2eHomeSections();
});

/** What the demo catalog lists, in the API's own order, in USD (id, slug and title of a service). */
async function apiServices(request: APIRequestContext, count: number): Promise<{ id: number; slug: string; title: string }[]> {
  const res = await request.get(`/store/v1/services?currency=USD&_start=0&_end=${count}`);
  expect(res.status(), await res.text()).toBe(200);
  return (await res.json()) as { id: number; slug: string; title: string }[];
}

/** The sections the page draws: the API's list without the ones it has nothing to show for (the page drops those too). */
const drawn = (sections: ApiSection[]) => sections.filter((section) => (section.kind === "services" ? section.services.length > 0 : section.images.length > 0));

const servicePath = (slug: string) => `/en/services/${encodeURIComponent(slug)}`;

test.describe("sections", () => {
  // A section staff just made shows after the site's 30 s cache of the read: the tests wait for it with reloads.
  test.beforeEach(() => {
    test.setTimeout(180_000);
  });

  test("the page is the hero, the brand tiles and the staff's sections, with none of the blocks decision 019 removed", async ({ page }) => {
    await page.goto("/en");
    await expect(page.getByRole("navigation", { name: "Shop by brand or carrier" })).toBeVisible();
    for (const heading of TEXT.removedBlocks) await expect(page.getByRole("heading", { name: heading })).toHaveCount(0);
    await expect(page.locator("#all-services, #home-featured, #home-explore, #home-collections")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Open the catalog" })).toHaveCount(0);
  });

  test("the sections are the API's, in its order, each a region named by its title", async ({ page, request }) => {
    await expect(async () => {
      await page.goto("/en");
      const expected = drawn(await apiSections(request));
      expect(expected.length, "the demo database starts with three sections").toBeGreaterThan(0);
      await expect(sectionOf(page, expected[0].title)).toBeVisible({ timeout: 2_000 });
      const titles = await page.locator('section[aria-labelledby^="home-section-"] h2').allInnerTexts();
      expect(titles).toEqual(expected.map((section) => section.title));
    }).toPass({ timeout: 90_000, intervals: [5_000] });
  });

  test("a section of picked services shows them as full cards in the staff's order, and has no View all", async ({ page, request }) => {
    const rows = await apiServices(request, 3);
    expect(rows.length, "the demo catalog has at least three services").toBe(3);
    const picks = [rows[2], rows[0], rows[1]];
    await withHomeSection({ title: `${E2E_SECTION_PREFIX}Picks`, kind: "services", source: "manual", serviceIds: picks.map((row) => row.id) }, async (made) => {
      const section = await openUntilSection(page, made.title);
      await expect(section.getByRole("heading", { level: 2, name: made.title })).toBeVisible();
      await expect(section.getByRole("article")).toHaveCount(3);
      expect(await hrefsOf(section)).toEqual(picks.map((row) => servicePath(row.slug)));
      // A full card: the price and the order link are the card's own (decision 003 keeps the price a slot of the card).
      await expect(section.getByRole("article").first().getByRole("link", { name: /^Order / })).toBeVisible();
      await expect(section.getByRole("link", { name: TEXT.viewAll })).toHaveCount(0);
    });
  });

  test("an automatic section shows the API's cards, and its View all link opens the catalog in that sort", async ({ page, request }) => {
    await withHomeSection({ title: `${E2E_SECTION_PREFIX}Popular`, kind: "services", source: "popular", serviceLimit: 4 }, async (made) => {
      const section = await openUntilSection(page, made.title);
      const api = (await apiSections(request)).find((row) => row.id === made.id);
      expect(api, "the API lists the new section").toBeDefined();
      expect(await hrefsOf(section)).toEqual(api!.services.map((service) => servicePath(service.slug)));
      const viewAll = section.getByRole("link", { name: TEXT.viewAll });
      await expect(viewAll).toHaveAttribute("href", "/en/services?sort=popular");
      // With cacheComponents the home page stays in the DOM, hidden, after the navigation: controls are found by role.
      await viewAll.click();
      await expect(page).toHaveURL(/\/en\/services\?sort=popular$/);
      await expect(page.getByRole("link", { name: "Remove filter: Sorted by: Best sellers" })).toBeVisible();
      await expect(page.getByRole("article").first()).toBeVisible();
    });
  });

  test("a section of a group links to the catalog filtered by that group", async ({ page, request }) => {
    const [group] = await apiCategories(request);
    expect(group, "the demo catalog has a group with services").toBeDefined();
    await withHomeSection({ title: `${E2E_SECTION_PREFIX}Group`, kind: "services", source: "category", categoryId: group.id }, async (made) => {
      const section = await openUntilSection(page, made.title);
      await expect(section.getByRole("link", { name: TEXT.viewAll })).toHaveAttribute("href", `/en/services?category=${group.slug}`);
      await expect(section.getByRole("article").first()).toBeVisible();
    });
  });

  test("a section staff delete leaves the page", async ({ page }) => {
    const title = `${E2E_SECTION_PREFIX}Gone`;
    await withHomeSection({ title, kind: "services", source: "newest", serviceLimit: 2 }, async () => {
      await openUntilSection(page, title);
    });
    await expect(async () => {
      await page.goto("/en");
      await expect(sectionOf(page, title)).toHaveCount(0);
    }).toPass({ timeout: 90_000, intervals: [5_000] });
  });

  test("on a desktop the buttons scroll a row of cards by about one view, and hide at its ends", async ({ page, request }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await withHomeSection({ title: `${E2E_SECTION_PREFIX}Row`, kind: "services", source: "popular", serviceLimit: 24 }, async (made) => {
      const section = await openUntilSection(page, made.title);
      const row = rowOf(section);
      const back = section.getByRole("button", { name: TEXT.scrollBack, exact: true });
      const forward = section.getByRole("button", { name: TEXT.scrollForward, exact: true });
      const cards = (await apiSections(request)).find((api) => api.id === made.id)?.services.length ?? 0;
      test.skip(cards < 6, "the demo catalog has too few services to fill a desktop row");

      expect((await scrollOf(row)).left).toBe(0);
      await expect(back).toBeHidden();
      await expect(forward).toBeVisible();
      await expectInsideViewport(page, forward);

      await forward.click();
      await expect.poll(async () => (await scrollOf(row)).left, { timeout: 10_000 }).toBeGreaterThan(0);
      await expect(back).toBeVisible();

      // To the end: the forward button goes, the back button stays.
      await expect(async () => {
        if (await forward.isVisible()) await forward.click();
        await expect(forward).toBeHidden({ timeout: 1_000 });
      }).toPass({ timeout: 20_000 });
      const end = await scrollOf(row);
      expect(end.left + end.view).toBeGreaterThanOrEqual(end.width - 2);
      await expect(back).toBeVisible();

      const before = end.left;
      await back.click();
      await expect.poll(async () => (await scrollOf(row)).left, { timeout: 10_000 }).toBeLessThan(before);
      await expect(forward).toBeVisible();
    });
  });

  test("on a phone a row scrolls by touch, has no buttons, and the page does not scroll sideways", async ({ page, request }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await withHomeSection({ title: `${E2E_SECTION_PREFIX}Phone`, kind: "services", source: "popular", serviceLimit: 24 }, async (made) => {
      const section = await openUntilSection(page, made.title);
      const cards = (await apiSections(request)).find((api) => api.id === made.id)?.services.length ?? 0;
      test.skip(cards < 3, "the demo catalog has too few services to fill a phone row");
      await expect(section.getByRole("button", { name: TEXT.scrollBack, exact: true })).toBeHidden();
      await expect(section.getByRole("button", { name: TEXT.scrollForward, exact: true })).toBeHidden();
      const row = await scrollOf(rowOf(section));
      expect(row.width, "the row holds more than it shows").toBeGreaterThan(row.view);
      await expectNoHorizontalOverflow(page);
    });
  });
});

test.describe("picture sections", () => {
  test.beforeEach(() => {
    test.setTimeout(180_000);
  });

  const FILES = ["home-promo.jpg", "home-hero.jpg", "home-help.jpg", "home-merchants.jpg", "home-support.jpg", "home-promo.jpg"];
  const pictures = (count: number, links: (string | undefined)[] = []) =>
    FILES.slice(0, count).map((file, i) => ({ file, title: `Offer ${i + 1}`, linkUrl: links[i] }));

  test("one picture fills the row, loads, and its link opens the catalog in that sort", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await withHomeSection({ title: `${E2E_SECTION_PREFIX}One`, kind: "images" }, async (made) => {
      const section = await openUntilSection(page, made.title);
      const image = section.getByRole("img", { name: "Offer 1", exact: true });
      await expectLoaded(image);
      const whole = await section.boundingBox();
      const tile = await section.locator("li").first().boundingBox();
      expect(whole && tile, "the section and its picture are on screen").toBeTruthy();
      expect(tile!.width, "one picture fills the section's width").toBeGreaterThanOrEqual(whole!.width - 2);
      const link = section.getByRole("link", { name: "Offer 1", exact: true });
      await expect(link).toHaveAttribute("href", "/en/services?sort=newest");
      await expect(link).not.toHaveAttribute("target", /.+/);
      await link.click();
      await expect(page).toHaveURL(/\/en\/services\?sort=newest$/);
    }, pictures(1, ["/services?sort=newest"]));
  });

  test("two and three pictures share the row in columns on a desktop, with the same height", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    for (const count of [2, 3]) {
      await withHomeSection({ title: `${E2E_SECTION_PREFIX}${count} pictures`, kind: "images" }, async (made) => {
        const section = await openUntilSection(page, made.title);
        await expectLoaded(section.getByRole("img", { name: "Offer 1", exact: true }));
        const tiles = section.locator("li");
        await expect(tiles).toHaveCount(count);
        const boxes = await tiles.evaluateAll((items) => items.map((item) => item.getBoundingClientRect()).map(({ x, y, width, height }) => ({ x, y, width, height })));
        for (const box of boxes) {
          expect(box.y, "one row").toBeCloseTo(boxes[0].y, 0);
          expect(box.width, "equal columns").toBeCloseTo(boxes[0].width, 0);
          expect(box.height, "one ratio").toBeCloseTo(boxes[0].height, 0);
        }
        const list = await scrollOf(rowOf(section));
        expect(list.width, "they do not scroll").toBeLessThanOrEqual(list.view + 1);
        await expect(section.getByRole("button", { name: TEXT.scrollForward, exact: true })).toBeHidden();
      }, pictures(count));
    }
  });

  test("five pictures scroll sideways in tiles of about 22rem, with the buttons, and a row with no link takes a tab stop", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await withHomeSection({ title: `${E2E_SECTION_PREFIX}Five`, kind: "images" }, async (made) => {
      const section = await openUntilSection(page, made.title);
      const row = rowOf(section);
      await expect(section.locator("li")).toHaveCount(5);
      const tile = await section.locator("li").first().boundingBox();
      expect(tile!.width).toBeCloseTo(352, -1);
      const size = await scrollOf(row);
      expect(size.width, "five tiles do not fit a desktop row").toBeGreaterThan(size.view);
      await expect(section.getByRole("button", { name: TEXT.scrollForward, exact: true })).toBeVisible();
      await expect(row).toHaveAttribute("tabindex", "0");
    }, pictures(5));
  });

  test("an https link opens in a new tab, a site link does not, and a picture with no link is no link", async ({ page }) => {
    await withHomeSection({ title: `${E2E_SECTION_PREFIX}Links`, kind: "images" }, async (made) => {
      const section = await openUntilSection(page, made.title);
      const outside = section.locator('a[href="https://example.com/offer"]');
      await expect(outside).toHaveAttribute("target", "_blank");
      await expect(outside).toHaveAttribute("rel", /noopener/);
      await expect(outside).toContainText("opens in a new tab");
      await expect(section.locator('a[href="/en/services"]')).not.toHaveAttribute("target", /.+/);
      await expect(section.locator("a")).toHaveCount(2);
      await expect(section.getByRole("img", { name: "Offer 3", exact: true })).toBeAttached();
      await expect(section.locator("a", { has: page.getByRole("img", { name: "Offer 3", exact: true }) })).toHaveCount(0);
    }, pictures(3, ["https://example.com/offer", "/services"]));
  });

  test("the pictures of a phone scroll sideways, the next one shows at the edge, and the page does not scroll", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await withHomeSection({ title: `${E2E_SECTION_PREFIX}Phone pictures`, kind: "images" }, async (made) => {
      const section = await openUntilSection(page, made.title);
      const list = await scrollOf(rowOf(section));
      expect(list.width, "three pictures do not fit a phone row").toBeGreaterThan(list.view);
      const [first, second] = await section.locator("li").evaluateAll((items) => items.slice(0, 2).map((item) => item.getBoundingClientRect()));
      expect(first.width, "a tile is 85% of the row at most").toBeLessThan(390);
      expect(second.x, "the next picture shows at the edge").toBeLessThan(390);
      await expectNoHorizontalOverflow(page);
    }, pictures(3));
  });
});

test.describe("category menu", () => {
  test("the drawer of a phone lists the categories in a Categories block, and a link closes the drawer", async ({ page, request }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    let categories: ApiCategory[] = [];
    await expect(async () => {
      await go(page, "/en");
      categories = await apiCategories(request);
      expect(categories.length, "the demo catalog has categories with services").toBeGreaterThan(0);
      await expectEveryCategory(await openCategories(page), categories);
    }).toPass({ timeout: 90_000, intervals: [5_000] });

    const drawer = page.getByRole("dialog", { name: TEXT.menu, exact: true });
    const target = categories[0];
    await drawer.getByRole("link", { name: categoryName(target) }).click();
    await expect(page).toHaveURL(new RegExp(`/en/services\\?category=${escapeRegExp(target.slug)}$`));
    await expect(drawer).toBeHidden();
    await expect(page.getByRole("article")).toHaveCount(Math.min(target.serviceCount, 24));
  });
});

test.describe("narrow screens", () => {
  test("nothing scrolls sideways at 360 px, with a row of cards and the drawer's categories open", async ({ page, request }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 360, height: 800 });
    const categories = await apiCategories(request);
    // A section of its own, so there is a row of cards to measure whatever staff did to the demo ones.
    await withHomeSection({ title: `${E2E_SECTION_PREFIX}Narrow`, kind: "services", source: "popular", serviceLimit: 24 }, async (made) => {
      const section = await openUntilSection(page, made.title);
      await expect(section.getByRole("article").first()).toBeVisible();
      await expectNoHorizontalOverflow(page);

      const list = await openCategories(page);
      const drawer = page.getByRole("dialog", { name: TEXT.menu, exact: true });
      const [scroll, client] = await drawer.evaluate((element) => [element.scrollWidth, element.clientWidth]);
      expect(scroll, "the drawer content is wider than the drawer").toBeLessThanOrEqual(client);
      for (const category of categories) await expectInsideViewport(page, list.getByRole("link", { name: categoryName(category) }));
      await expectNoHorizontalOverflow(page);
    });
  });

  test("the nav row fits at 1024 px, the narrowest desktop, without the links the owner removed", async ({ page }) => {
    await page.setViewportSize({ width: DESKTOP_NAV, height: 800 });
    await go(page, "/en");
    await expectNoHorizontalOverflow(page);
    // Every link of the row ends inside the screen and none wraps onto a second line (a link is one 44 px line).
    const header = page.locator("header").first();
    for (const name of TEXT.navRow) {
      const item = header.getByRole("link", { name, exact: true });
      await expectInsideViewport(page, item);
      expect((await item.boundingBox())?.height ?? Infinity, "a nav item wraps onto a second line").toBeLessThanOrEqual(48);
    }
    for (const name of TEXT.removedFromRow) {
      await expect(header.getByRole("link", { name, exact: true }).filter({ visible: true })).toHaveCount(0);
      await expect(header.getByRole("button", { name, exact: true }).filter({ visible: true })).toHaveCount(0);
    }
  });
});

/** The account menu's panel, opened. */
async function openAccountMenu(page: Page): Promise<Locator> {
  await page.getByRole("button", { name: "Account menu" }).click();
  const panel = page.locator("[popover]").filter({ has: page.getByRole("button", { name: "Sign out", exact: true }) });
  await expect(panel).toBeVisible();
  return panel;
}

test.describe("the header and the home page by rank", () => {
  test("a visitor sees no link to a merchant area; the footer leads to the merchant page", async ({ page }) => {
    await go(page, "/en");
    const header = page.locator("header").first();
    await expect(header.getByRole("link", { name: "For merchants" })).toHaveCount(0);
    await expect(header.locator('a[href^="/en/merchant"]')).toHaveCount(0);
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByRole("link", { name: "Become a merchant" })).toHaveAttribute("href", "/en/become-a-merchant");
    await expect(footer.getByRole("link", { name: "Merchant portal" })).toHaveCount(0);
    await expect(footer.locator('a[href^="/en/merchant"]')).toHaveCount(0);
    // The merchants banner of the home page leads to the same page.
    const banner = page.getByRole("main").getByRole("link", { name: "Become a merchant" }).filter({ visible: true });
    await expect(banner).toHaveAttribute("href", "/en/become-a-merchant");
  });

  test("a retail account has one menu: the account pages, no price list, no merchant portal and one Sign out", async ({ page }) => {
    await freshAccount(page, { signedIn: true });
    await go(page, "/en");
    const menu = await openAccountMenu(page);
    await expect(menu.getByRole("link", { name: "My account", exact: true })).toHaveAttribute("href", "/en/account");
    await expect(menu.getByRole("link", { name: "My orders", exact: true })).toHaveAttribute("href", "/en/account/orders");
    await expect(menu.getByRole("link", { name: "Settings", exact: true })).toHaveAttribute("href", "/en/account/settings");
    await expect(menu.getByRole("link", { name: "Price list", exact: true })).toHaveCount(0);
    await expect(menu.getByRole("link", { name: "Merchant portal" })).toHaveCount(0);
    await expect(menu.getByRole("button", { name: /Sign out/ })).toHaveCount(1);
    await expect(menu.locator('a[href^="/en/merchant"]')).toHaveCount(0);
    // The rank chip names the account's own rank, and the home page has no price-list banner for it.
    const me = (await (await page.request.get("/store/v1/me")).json()) as { rank: { name: string } };
    await expect(menu.getByText(me.rank.name, { exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("link", { name: "See my prices" })).toHaveCount(0);
  });

  test("a merchant rank has the same menu, with no price list and no banner pointing to one (decision 003)", async ({ page }) => {
    await freshAccount(page, { rank: "merchant", signedIn: true });
    await go(page, "/en");
    await expect(page.getByRole("link", { name: "See my prices" })).toHaveCount(0);
    const menu = await openAccountMenu(page);
    await expect(menu.getByRole("link", { name: "My account", exact: true })).toHaveAttribute("href", "/en/account");
    await expect(menu.getByRole("link", { name: "Wallet", exact: true })).toHaveAttribute("href", "/en/account/wallet");
    await expect(menu.getByRole("link", { name: "Price list", exact: true })).toHaveCount(0);
    await expect(menu.locator('a[href^="/en/account/services"]')).toHaveCount(0);
    await expect(menu.getByRole("link", { name: "Merchant portal" })).toHaveCount(0);
    await expect(menu.getByRole("button", { name: /Sign out/ })).toHaveCount(1);
    await expect(menu.locator('a[href^="/en/merchant"]')).toHaveCount(0);
  });

  test("the welcome card adds funds at the same address for both ranks", async ({ page }) => {
    for (const rank of ["retail", "merchant"] as const) {
      await page.context().clearCookies();
      await freshAccount(page, { rank, signedIn: true });
      await go(page, "/en");
      const welcome = page.getByRole("region", { name: "Welcome back" });
      await expect(welcome.getByRole("link", { name: "Open wallet", exact: true })).toHaveAttribute("href", "/en/account/wallet");
      await expect(welcome.getByRole("link", { name: "Add funds", exact: true })).toHaveAttribute("href", "/en/account/wallet/add-funds");
    }
  });

  test("Sign out ends the session and the header offers Sign in again", async ({ page }) => {
    await freshAccount(page, { signedIn: true });
    await go(page, "/en");
    const menu = await openAccountMenu(page);
    await menu.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page.locator("header").first().getByRole("link", { name: "Sign in" }).filter({ visible: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Account menu" })).toHaveCount(0);
  });

  test("the currency choice is kept on a retail account and on no other", async ({ page }) => {
    const patches: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "PATCH" && new URL(request.url()).pathname === "/store/v1/me") patches.push(request.postData() ?? "");
    });
    /** Picks the first currency that is not the current one; false when the shop has just one. */
    async function pickOtherCurrency(): Promise<string | null> {
      const select = page.getByRole("combobox", { name: "Currency" }).filter({ visible: true }).first();
      await select.waitFor({ timeout: 10_000 }).catch(() => undefined);
      if ((await select.count()) === 0) return null;
      const options = await select.locator("option").allInnerTexts();
      const current = await select.inputValue();
      const other = options.find((code) => code !== current);
      if (!other) return null;
      await select.selectOption(other);
      await expect.poll(() => page.evaluate(() => document.cookie)).toContain(other);
      return other;
    }

    await freshAccount(page, { signedIn: true });
    await go(page, "/en");
    const first = await pickOtherCurrency();
    test.skip(first === null, "the demo shop has one currency");
    await expect.poll(() => patches.length).toBe(1);
    expect(patches[0]).toBe(JSON.stringify({ currency: first }));

    patches.length = 0;
    await page.context().clearCookies();
    await freshAccount(page, { rank: "merchant", signedIn: true });
    await go(page, "/en");
    expect(await pickOtherCurrency()).not.toBeNull();
    // Give a wrongly sent request time to leave before counting.
    await page.waitForTimeout(500);
    expect(patches, "a merchant rank keeps the choice in the cookie only").toHaveLength(0);
  });
});
