// The services page (plan F12, decisions 020 to 022): the whole width holds the services, as cards inside a bordered section per group
// in the staff's order (the API's `_sort=group`), with a search box and a Categories menu to its right. The list is a feed: the page
// arrives with the first 24 services and adds the next 24 when the visitor scrolls near the end of the cards (the page links stay in the
// server's HTML). There is no filter sidebar and no sort
// control: stock, type, brand, carrier, country, price and sort still arrive by link and show as chips; an explicit sort or a text search
// shows one flat grid of cards. A "panel" below is a group's region (its header and its cards); a "row" is a service's card. Real browser → Next → the isolated demo backend (:3100), which must know the `group` sort (backend decision 090).
// The tests read the same API through the site's own rewrite (`/store/v1/*`) and compare, so they follow the demo data instead of
// repeating it.
import { type APIRequestContext, type Locator, type Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { categoryField, chooseCategory, fixtures, openMenu } from "./helpers";

type ApiCategory = { id: number; slug: string; name: string; type: string; serviceCount: number };
type ApiService = { slug: string; title: string; price: { gross: string }; category: { id: number; slug: string; name: string } };

/** A page of the list, and a batch of the feed: what the page arrives with, and what each scroll to the end adds. */
const PAGE_SIZE = 24;

/** Every service of the default list, in the API's group order (read 100 at a time, the API's largest page). */
async function apiGroupOrder(request: APIRequestContext): Promise<{ rows: ApiService[]; total: number }> {
  const rows: ApiService[] = [];
  let total = 0;
  for (let start = 0; start === 0 || start < total; start += 100) {
    const part = await apiServices(request, `_sort=group&_order=asc&_start=${start}&_end=${start + 100}`);
    total = part.total;
    rows.push(...part.rows);
    if (part.rows.length === 0) break;
  }
  return { rows, total };
}

/**
 * Brings a card onto the screen and waits until its entrance is over (the feed marks it `done`): a card under the screen
 * waits there unseen, and one that is still rising and growing has no place to measure yet.
 */
async function entered(card: Locator) {
  await card.scrollIntoViewIfNeeded();
  await expect(card).toHaveAttribute("data-reveal", "done");
}

/**
 * Scrolls to the last card until `count` cards are on the page (each arrival at the end of the cards asks for the next batch).
 * To the last card, not to the end of the page: a jump past the cards into the footer, which is taller than a phone's screen,
 * leaves the end of the cards above the screen, and the feed rightly loads nothing for a visitor who is reading the footer.
 */
async function scrollUntil(page: Page, count: number) {
  await expect(async () => {
    await page.getByRole("article").last().scrollIntoViewIfNeeded();
    expect(await page.getByRole("article").count()).toBeGreaterThanOrEqual(count);
  }).toPass({ timeout: 30_000 });
}

/** The categories the API lists, in its order (the staff's order of the groups). */
async function apiCategories(request: APIRequestContext): Promise<ApiCategory[]> {
  const res = await request.get("/store/v1/categories");
  expect(res.status()).toBe(200);
  return ((await res.json()) as { categories: ApiCategory[] }).categories;
}

/** One page of the API's service list in English and USD (what the site shows a visitor with no currency cookie). */
async function apiServices(request: APIRequestContext, query: string): Promise<{ rows: ApiService[]; total: number }> {
  const res = await request.get(`/store/v1/services?currency=USD&${query}`);
  expect(res.status(), await res.text()).toBe(200);
  return { rows: (await res.json()) as ApiService[], total: Number(res.headers()["x-total-count"]) };
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const servicesText = (n: number) => (n === 1 ? "1 service" : `${n} services`);

/** The page's main area: the list is looked for here, never in the header or the footer. */
const mainOf = (page: Page) => page.locator("main");

/** The names of the group panels on the page, in order (the `h2` of each panel). */
const panelNames = (page: Page) => mainOf(page).getByRole("heading", { level: 2 }).allInnerTexts();

/** The titles of the rows on the page, in order. */
const rowTitles = (page: Page) => page.getByRole("article").getByRole("heading", { level: 3 }).allInnerTexts();

/** The slugs of the rows on the page, in order (the title link of each row). */
async function rowSlugs(page: Page): Promise<string[]> {
  const hrefs = await page.getByRole("article").locator("h3 a").evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""));
  return hrefs.map((href) => decodeURIComponent(href.split("/").pop() ?? ""));
}

/** The shown price of each row, in order (USD, no tax). */
const rowPrices = (page: Page) =>
  page.getByRole("article").evaluateAll((rows) => rows.map((row) => Number(/\$(\d+(?:\.\d+)?)/.exec(row.textContent ?? "")?.[1])));

/** The group names of rows that come in the API's order: one entry for each run of rows with one category. */
const runsOf = (rows: ApiService[]) => rows.filter((row, i) => i === 0 || rows[i - 1].category.id !== row.category.id).map((row) => row.category.name);

/** Categories with a service or two in them that fit one page, from the API. */
async function pickCategories(request: APIRequestContext, count: number): Promise<ApiCategory[]> {
  const picked = (await apiCategories(request)).filter((category) => category.serviceCount > 0 && category.serviceCount <= PAGE_SIZE);
  expect(picked.length, `the demo catalog has ${count} categories with services`).toBeGreaterThanOrEqual(count);
  return picked.slice(0, count);
}

test.describe("layout", () => {
  test("no filter sidebar, no phone drawer, no sort control: the search box and the Categories menu are the toolbar", async ({ page }) => {
    await page.goto("/en/services");
    await expect(page.getByRole("heading", { level: 1, name: "All services" })).toBeVisible();
    await expect(mainOf(page).getByRole("searchbox", { name: "Search", exact: true })).toBeVisible();
    await expect(categoryField(mainOf(page))).toBeVisible();
    await expect(page.getByRole("complementary", { name: "Filters" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Filters/ })).toHaveCount(0);
    await expect(page.getByRole("dialog", { name: "Filters" })).toHaveCount(0);
    await expect(page.getByLabel("Sort by")).toHaveCount(0);
    await expect(page.getByRole("checkbox")).toHaveCount(0);
    await expect(page.getByRole("slider")).toHaveCount(0);
  });

  test("the menu sits to the right of the search box on a desktop and under it, as wide, on a phone", async ({ page, isMobile }) => {
    await page.goto("/en/services");
    const search = await mainOf(page).getByRole("searchbox", { name: "Search", exact: true }).boundingBox();
    const menu = await categoryField(mainOf(page)).boundingBox();
    expect(search).not.toBeNull();
    expect(menu).not.toBeNull();
    if (isMobile) {
      expect(menu!.y).toBeGreaterThan(search!.y + search!.height - 1);
    } else {
      expect(menu!.x).toBeGreaterThan(search!.x + search!.width - 1);
      // On one row.
      expect(Math.abs(menu!.y - search!.y)).toBeLessThan(8);
    }
  });

  test("the services take the whole width of the page", async ({ page, isMobile }) => {
    test.skip(isMobile, "a phone's page is its whole width either way");
    await page.goto("/en/services");
    const panel = mainOf(page).getByRole("region").first();
    await expect(panel).toBeVisible();
    const box = await panel.boundingBox();
    const width = page.viewportSize()?.width ?? 0;
    // No sidebar beside the list: the panel is nearly as wide as the window (page gutters and the wide container's cap aside).
    expect(box!.width).toBeGreaterThan(Math.min(width, 1440) * 0.85);
  });
});

test.describe("the services under their groups", () => {
  test("one panel per group, in the staff's order, each with its name, its type and its rows", async ({ page, request }) => {
    const api = await apiServices(request, `_sort=group&_order=asc&_start=0&_end=${PAGE_SIZE}`);
    expect(api.rows.length).toBeGreaterThan(0);
    await page.goto("/en/services");
    const expected = runsOf(api.rows);
    await expect(page.getByRole("article")).toHaveCount(api.rows.length);
    expect(await panelNames(page)).toEqual(expected);
    // The order of the groups is the order `GET /store/v1/categories` lists them in.
    if (api.total <= PAGE_SIZE) {
      const categories = (await apiCategories(request)).map((category) => category.name);
      expect(expected).toEqual(categories.filter((name) => expected.includes(name)));
    }
    // Every row sits in its group's panel.
    for (const name of expected) {
      const panel = mainOf(page).getByRole("region", { name, exact: true }).first();
      const slugs = api.rows.filter((row) => row.category.name === name).map((row) => row.slug);
      await expect(panel.getByRole("article")).toHaveCount(slugs.length);
    }
    // The count line says the whole total, and an `h2` is a group's name only (no sort control or sidebar heading).
    await expect(page.getByText(servicesText(api.total), { exact: true }).first()).toBeVisible();
  });

  test("a group's services are cards side by side, not one line each (decision 021)", async ({ page, request, isMobile }) => {
    test.skip(isMobile, "a phone shows one card a row");
    const api = await apiServices(request, `_sort=group&_order=asc&_start=0&_end=${PAGE_SIZE}`);
    // The first group of the page that holds two services or more.
    const name = runsOf(api.rows).find((group) => api.rows.filter((row) => row.category.name === group).length >= 2);
    test.skip(!name, "the demo catalog has no group with two services on the first page");
    await page.goto("/en/services");
    const panel = mainOf(page).getByRole("region", { name, exact: true }).first();
    const cards = panel.getByRole("article");
    await expect(cards.first()).toBeVisible();
    await entered(cards.nth(0));
    await entered(cards.nth(1));
    const [whole, first, second] = [await panel.boundingBox(), await cards.nth(0).boundingBox(), await cards.nth(1).boundingBox()];
    // Two cards share a line: the second starts beside the first, at the same height, and no card is as wide as the group.
    expect(Math.abs(second!.y - first!.y)).toBeLessThan(4);
    expect(second!.x).toBeGreaterThan(first!.x + first!.width - 1);
    expect(first!.width).toBeLessThan(whole!.width / 2);
    // The group's header sits above its cards and is as wide as the inside of the group's frame (decision 022: a border and its room).
    const header = await panel.getByRole("heading", { level: 2 }).locator("xpath=..").boundingBox();
    expect(header!.y + header!.height).toBeLessThanOrEqual(first!.y);
    expect(header!.width).toBeGreaterThan(whole!.width - 40);
    expect(header!.width).toBeLessThan(whole!.width);
  });

  test("a card has the title as a link, the delivery time, the price and the order and quick view links", async ({ page }) => {
    await page.goto("/en/services");
    const row = page.getByRole("article").first();
    await expect(row).toBeVisible();
    const title = (await row.getByRole("heading", { level: 3 }).innerText()).trim();
    await expect(row.getByRole("heading", { level: 3 }).getByRole("link")).toHaveAttribute("href", /\/en\/services\/.+/);
    await expect(row.getByRole("link", { name: `Order ${title}` })).toHaveAttribute("href", /\/en\/checkout\?service=.+/);
    await expect(row.getByRole("link", { name: `Quick view: ${title}` })).toBeVisible();
    await expect(row).toContainText(/Delivery: /);
    await expect(row).toContainText(/\$\d/);
  });

  test("View group goes to the group alone, and that page has no View group link", async ({ page, request }) => {
    const [category] = await pickCategories(request, 1);
    await page.goto("/en/services");
    await mainOf(page).getByRole("link", { name: `View group: ${category.name}` }).click();
    await expect(page).toHaveURL(new RegExp(`/en/services\\?category=${escapeRegExp(category.slug)}$`));
    await expect(page.getByRole("article")).toHaveCount(category.serviceCount);
    expect(await panelNames(page)).toEqual([category.name]);
    await expect(mainOf(page).getByRole("link", { name: /^View group/ })).toHaveCount(0);
    await expect(page.getByRole("link", { name: `Remove filter: ${category.name}` })).toBeVisible();
  });

  test("a page past the end shows the last page; absurd page numbers do not break the list", async ({ page, request }) => {
    const { total } = await apiServices(request, "_start=0&_end=1");
    const last = Math.max(1, Math.ceil(total / PAGE_SIZE));
    await page.goto("/en/services?page=99");
    await expect(page.getByRole("article")).toHaveCount(total - (last - 1) * PAGE_SIZE);
    for (const page_ of ["99999999999999999999", "-3", "abc", "1.5e3"]) {
      await page.goto(`/en/services?page=${page_}`);
      await expect(page.getByRole("heading", { level: 1, name: "All services" })).toBeVisible();
      await expect(page.getByRole("article").first()).toBeVisible();
      await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
    }
  });

  test("under the cards: what is shown and Load more, a link to the next page, only when the list is longer than one batch", async ({ page, request }) => {
    const { total } = await apiServices(request, "_start=0&_end=1");
    await page.goto("/en/services");
    await expect(page.getByRole("article").first()).toBeVisible();
    const status = mainOf(page).getByRole("status");
    const more = mainOf(page).getByRole("link", { name: "Load more", exact: true });
    // With the script running the page links give way to the feed's own line.
    await expect(mainOf(page).getByRole("navigation", { name: /pagination/i })).toHaveCount(0);
    if (total > PAGE_SIZE) {
      await expect(status).toHaveText(`Showing 1 to ${PAGE_SIZE} of ${total}`);
      await expect(more).toHaveAttribute("href", "/en/services?page=2");
    } else {
      await expect(status).toHaveCount(0);
      await expect(more).toHaveCount(0);
    }
  });
});

test.describe("the feed (decision 022)", () => {
  test("the page arrives with one batch, and scrolling to the end adds the next ones until the whole list is there", async ({ page, request }) => {
    const api = await apiGroupOrder(request);
    test.skip(api.total <= PAGE_SIZE, "the demo catalog fits one batch");
    await page.goto("/en/services");
    await expect(page.getByRole("article")).toHaveCount(PAGE_SIZE);
    await scrollUntil(page, Math.min(api.total, 2 * PAGE_SIZE));
    await scrollUntil(page, api.total);
    await expect(page.getByRole("article")).toHaveCount(api.total);
    // Every service once, in the API's order; the address did not change.
    expect(await rowSlugs(page)).toEqual(api.rows.map((row) => row.slug));
    expect(new URL(page.url()).search).toBe("");
    // A group that went on from one batch to the next is still one group: one header for each run of the API's order.
    expect(await panelNames(page)).toEqual(runsOf(api.rows));
    for (const name of new Set(runsOf(api.rows))) {
      const expected = api.rows.filter((row) => row.category.name === name).length;
      await expect(mainOf(page).getByRole("region", { name, exact: true }).getByRole("article")).toHaveCount(expected);
    }
    // At the end: the line says the whole list and nothing is left to load.
    await expect(mainOf(page).getByRole("status")).toHaveText(`Showing 1 to ${api.total} of ${api.total}`);
    await expect(mainOf(page).getByRole("link", { name: "Load more", exact: true })).toHaveCount(0);
    // No card is left hidden once it is on the screen: the last one, scrolled to, makes its entrance and stays.
    await entered(page.getByRole("article").last());
    await expect(page.getByRole("article").last()).toHaveCSS("opacity", "1");
  });

  test("Load more adds the next batch in place and takes the keyboard to its first card", async ({ page, request }) => {
    const api = await apiGroupOrder(request);
    test.skip(api.total <= PAGE_SIZE, "the demo catalog fits one batch");
    // Without the observers nothing loads by scrolling, so what arrives here arrives by the control alone.
    await page.addInitScript(() => {
      Reflect.deleteProperty(window, "IntersectionObserver");
    });
    await page.goto("/en/services");
    await expect(page.getByRole("article")).toHaveCount(PAGE_SIZE);
    const more = mainOf(page).getByRole("link", { name: "Load more", exact: true });
    await more.scrollIntoViewIfNeeded();
    await expect(page.getByRole("article")).toHaveCount(PAGE_SIZE);
    await more.press("Enter");
    const shown = Math.min(api.total, 2 * PAGE_SIZE);
    await expect(page.getByRole("article")).toHaveCount(shown);
    expect(new URL(page.url()).pathname).toBe("/en/services");
    expect(new URL(page.url()).search).toBe("");
    expect(await rowSlugs(page)).toEqual(api.rows.slice(0, shown).map((row) => row.slug));
    await expect(mainOf(page).getByRole("status")).toHaveText(`Showing 1 to ${shown} of ${api.total}`);
    // The keyboard is on the title of the first new card, not left under the cards that arrived.
    await expect(page.getByRole("article").nth(PAGE_SIZE).locator("h3 a")).toBeFocused();
  });

  test("when a batch cannot be added, the line says so and Load more is the plain link to the next page", async ({ page, request }) => {
    const api = await apiGroupOrder(request);
    test.skip(api.total <= PAGE_SIZE, "the demo catalog fits one batch");
    // The batch is asked for with a POST to the page's own address: refuse it, as a lost connection would.
    await page.route("**/en/services*", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
    await page.goto("/en/services");
    await expect(page.getByRole("article")).toHaveCount(PAGE_SIZE);
    await page.getByRole("article").last().scrollIntoViewIfNeeded();
    await expect(mainOf(page).getByRole("status")).toHaveText(/could not be added/);
    await expect(page.getByRole("article")).toHaveCount(PAGE_SIZE);
    await mainOf(page).getByRole("link", { name: "Load more", exact: true }).click();
    await expect(page).toHaveURL(/\/en\/services\?page=2$/);
    const onPage = Math.min(api.total, 2 * PAGE_SIZE) - PAGE_SIZE;
    await expect(page.getByRole("article").locator("h3 a").first()).toHaveAttribute("href", `/en/services/${encodeURIComponent(api.rows[PAGE_SIZE].slug)}`);
    expect(await page.getByRole("article").count()).toBeGreaterThanOrEqual(onPage);
  });

  test("a group of the feed has a border around its header and its cards", async ({ page }) => {
    await page.goto("/en/services");
    const panel = mainOf(page).getByRole("region").first();
    await expect(panel).toBeVisible();
    await expect(panel).not.toHaveCSS("border-top-width", "0px");
    await expect(panel).toHaveCSS("border-top-style", "solid");
    await entered(panel.getByRole("article").first());
    const [frame, header, card] = await Promise.all([
      panel.boundingBox(),
      panel.getByRole("heading", { level: 2 }).locator("..").boundingBox(),
      panel.getByRole("article").first().boundingBox(),
    ]);
    if (!frame || !header || !card) throw new Error("the first group has no frame, header or card");
    // Both sit inside the frame, with room between them and its border.
    for (const box of [header, card]) {
      expect(box.x).toBeGreaterThan(frame.x + 4);
      expect(box.x + box.width).toBeLessThan(frame.x + frame.width - 4);
      expect(box.y).toBeGreaterThan(frame.y + 4);
    }
  });

  test("a later page of the list says where it starts, links back to the first service and goes on from there", async ({ page, request }) => {
    const api = await apiGroupOrder(request);
    test.skip(api.total <= PAGE_SIZE, "the demo catalog fits one batch");
    await page.goto("/en/services?page=2");
    const onPage = Math.min(api.total, 2 * PAGE_SIZE) - PAGE_SIZE;
    await expect(async () => expect(await page.getByRole("article").count()).toBeGreaterThanOrEqual(onPage)).toPass();
    expect((await rowSlugs(page)).slice(0, onPage)).toEqual(api.rows.slice(PAGE_SIZE, PAGE_SIZE + onPage).map((row) => row.slug));
    await expect(mainOf(page).getByText(`From service ${PAGE_SIZE + 1}`)).toBeVisible();
    await mainOf(page).getByRole("link", { name: "Show from the first", exact: true }).click();
    await expect(page).toHaveURL(/\/en\/services$/);
    await expect(page.getByRole("article").locator("h3 a").first()).toHaveAttribute("href", `/en/services/${encodeURIComponent(api.rows[0].slug)}`);
  });

  test("coming back from a service keeps the cards that were loaded", async ({ page, request }) => {
    const api = await apiGroupOrder(request);
    test.skip(api.total <= PAGE_SIZE, "the demo catalog fits one batch");
    await page.goto("/en/services");
    const shown = Math.min(api.total, 2 * PAGE_SIZE);
    await scrollUntil(page, shown);
    const target = api.rows[shown - 1];
    await page.getByRole("article").locator("h3 a").nth(shown - 1).click();
    await expect(page).toHaveURL(new RegExp(`/en/services/${escapeRegExp(encodeURIComponent(target.slug))}$`));
    await page.goBack();
    await expect(page).toHaveURL(/\/en\/services$/);
    await expect(async () => expect(await page.getByRole("article").count()).toBeGreaterThanOrEqual(shown)).toPass();
  });

  test("the server's HTML: the first batch, no card set to wait, and the page links to the rest", async ({ request }) => {
    // What a crawler reads, and what stands until the script runs. (The list streams in behind Suspense, so the HTML is read
    // as text here: a browser with JavaScript off never puts a streamed part in place, with or without the feed.)
    const { total } = await apiServices(request, "_start=0&_end=1");
    const html = async (path: string) => {
      const res = await request.get(path);
      expect(res.status()).toBe(200);
      return res.text();
    };
    const count = (text: string, part: string) => text.split(part).length - 1;
    const first = await html("/en/services");
    expect(count(first, "<article")).toBe(Math.min(total, PAGE_SIZE));
    expect(first).not.toContain("data-reveal");
    expect(first).not.toContain('role="status"');
    if (total > PAGE_SIZE) {
      expect(first).toContain('aria-label="Pagination"');
      expect(first).toContain('href="/en/services?page=2"');
      const second = await html("/en/services?page=2");
      expect(count(second, "<article")).toBe(Math.min(total, 2 * PAGE_SIZE) - PAGE_SIZE);
      expect(second).toContain('href="/en/services"');
    } else {
      expect(first).not.toContain('aria-label="Pagination"');
    }
  });

  test("under reduced motion no card ever waits hidden", async ({ browser, request, baseURL }) => {
    const { total } = await apiServices(request, "_start=0&_end=1");
    const context = await browser.newContext({ reducedMotion: "reduce", baseURL });
    try {
      const page = await context.newPage();
      await page.goto("/en/services");
      await expect(page.getByRole("article")).toHaveCount(Math.min(total, PAGE_SIZE));
      await expect(page.locator('main [data-reveal="wait"]')).toHaveCount(0);
      await expect(page.getByRole("article").last()).toHaveCSS("opacity", "1");
    } finally {
      await context.close();
    }
  });
});

test.describe("the Categories menu", () => {
  test("opens with All categories first, then the groups in the API's order with their service counts", async ({ page, request }) => {
    const listed = (await apiCategories(request)).filter((category) => category.serviceCount > 0);
    await page.goto("/en/services");
    const field = categoryField(mainOf(page));
    await expect(field).toContainText("All categories");
    const list = await openMenu(field);
    await expect(list.getByRole("option")).toHaveCount(listed.length + 1);
    await expect(list.getByRole("option").first()).toHaveAttribute("aria-selected", "true");
    await expect(list.getByRole("option").first()).toContainText("All categories");
    const names = await list.getByRole("option").evaluateAll((options) => options.map((option) => option.querySelector("bdi")?.textContent ?? ""));
    expect(names).toEqual(["All categories", ...listed.map((category) => category.name)]);
    const first = listed[0];
    await expect(list.getByRole("option").nth(1)).toContainText(first.serviceCount.toLocaleString("en-US"));
    await page.keyboard.press("Escape");
    await expect(field).toHaveAttribute("aria-expanded", "false");
  });

  test("on a service type's page the menu lists that type's groups only, and a choice keeps the type (decision 024)", async ({ page, request }) => {
    const listed = (await apiCategories(request)).filter((category) => category.serviceCount > 0);
    // A type some groups have and others do not.
    const type = listed.find((category) => listed.some((other) => other.type !== category.type))?.type;
    // The demo seed lists services of one type only: the test needs a catalog whose shop shows groups of two (the unit test covers the rule).
    test.skip(!type, "this API's shop lists groups of one service type only");
    const mine = listed.filter((category) => category.type === type);
    const other = listed.find((category) => category.type !== type);
    await page.goto(`/en/services?type=${type}`);
    const field = categoryField(mainOf(page));
    const list = await openMenu(field);
    const names = await list.getByRole("option").evaluateAll((options) => options.map((option) => option.querySelector("bdi")?.textContent ?? ""));
    expect(names).toEqual(["All categories", ...mine.map((category) => category.name)]);
    await page.keyboard.press("Escape");
    await chooseCategory(field, mine[0].name);
    await expect(page).toHaveURL(new RegExp(`category=${mine[0].slug}`));
    expect(new URL(page.url()).searchParams.getAll("type")).toEqual([type]);
    // A link that names a group of another type: the menu still names it, so the visitor sees what narrows the list.
    await page.goto(`/en/services?type=${type}&category=${other?.slug}`);
    await expect(categoryField(mainOf(page))).toContainText(other?.name ?? "");
  });

  test("its search box narrows the options as you type, anywhere in a name, and says so when nothing matches", async ({ page, request }) => {
    const [category] = await pickCategories(request, 1);
    await page.goto("/en/services");
    const field = categoryField(mainOf(page));
    const list = await openMenu(field);
    const search = page.getByRole("combobox", { name: "Search categories" });
    await expect(search).toBeFocused();
    // A piece from the middle of the name, in another case.
    const piece = category.name.slice(1, Math.max(3, Math.min(category.name.length, 5))).toUpperCase();
    await search.fill(piece);
    await expect(list.getByRole("option").filter({ has: page.getByText(category.name, { exact: true }) })).toHaveCount(1);
    await search.fill("zzzzzz-no-such-group");
    await expect(list.getByRole("option")).toHaveCount(0);
    await expect(page.getByText("No category matches")).toBeVisible();
  });

  test("choosing a group goes to the page at once: ?category=<slug>, its chip, and the menu shows it", async ({ page, request }) => {
    const [category] = await pickCategories(request, 1);
    await page.goto("/en/services");
    await chooseCategory(categoryField(mainOf(page)), category.name);
    await expect(page).toHaveURL(new RegExp(`/en/services\\?category=${escapeRegExp(category.slug)}$`));
    await expect(page.getByRole("article")).toHaveCount(category.serviceCount);
    await expect(page.getByRole("link", { name: `Remove filter: ${category.name}` })).toBeVisible();
    await expect(categoryField(mainOf(page))).toContainText(category.name);
    expect((await apiServices(request, `categoryId=${category.id}&_start=0&_end=1`)).total).toBe(category.serviceCount);
  });

  test("the keyboard does the same: type to search, Enter chooses the first match", async ({ page, request }) => {
    const [category] = await pickCategories(request, 1);
    await page.goto("/en/services");
    const field = categoryField(mainOf(page));
    await expect(field).toHaveAttribute("popovertarget", /.+/);
    await field.focus();
    await page.keyboard.press("ArrowDown");
    await expect(field).toHaveAttribute("aria-expanded", "true");
    const search = page.getByRole("combobox", { name: "Search categories" });
    await search.fill(category.name);
    await search.press("Enter");
    await expect(page).toHaveURL(new RegExp(`category=${escapeRegExp(category.slug)}`));
    await expect(page.getByRole("link", { name: `Remove filter: ${category.name}` })).toBeVisible();
  });

  test("All categories removes the filter; the search text and the other filters stay, and the page starts again at 1", async ({ page, request }) => {
    const [category] = await pickCategories(request, 1);
    await page.goto(`/en/services?category=${category.slug}&brand=Samsung&page=2`);
    await expect(page.getByRole("heading", { level: 1, name: "All services" })).toBeVisible();
    const search = mainOf(page).getByRole("searchbox", { name: "Search", exact: true });
    await search.fill("unlock");
    await chooseCategory(categoryField(mainOf(page)), "All categories");
    await expect(page).toHaveURL(/q=unlock/);
    const params = new URL(page.url()).searchParams;
    expect(params.getAll("category")).toEqual([]);
    expect(params.getAll("brand")).toEqual(["Samsung"]);
    expect(params.get("q")).toBe("unlock");
    expect(params.has("page")).toBe(false);
  });

  test("a link with several categories keeps working: the menu says All categories, each shows a chip, and a choice replaces them all", async ({ page, request }) => {
    const [first, second] = await pickCategories(request, 2);
    const sum = first.serviceCount + second.serviceCount;
    await page.goto(`/en/services?category=${first.slug}&category=${second.slug}`);
    await expect(page.getByRole("article")).toHaveCount(Math.min(sum, PAGE_SIZE));
    await expect(page.getByText(servicesText(sum), { exact: true }).first()).toBeVisible();
    await expect(categoryField(mainOf(page))).toContainText("All categories");
    await expect(page.getByRole("link", { name: `Remove filter: ${first.name}` })).toBeVisible();
    await expect(page.getByRole("link", { name: `Remove filter: ${second.name}` })).toBeVisible();
    // A chip removes one category and keeps the other; the menu then names the one that is left.
    await page.getByRole("link", { name: `Remove filter: ${first.name}` }).click();
    await expect(page).toHaveURL(new RegExp(`/en/services\\?category=${escapeRegExp(second.slug)}$`));
    await expect(page.getByRole("article")).toHaveCount(second.serviceCount);
    await expect(categoryField(mainOf(page))).toContainText(second.name);
    // Back to two, then one choice replaces both.
    await page.goto(`/en/services?category=${first.slug}&category=${second.slug}`);
    await chooseCategory(categoryField(mainOf(page)), first.name);
    await expect(page).toHaveURL(new RegExp(`/en/services\\?category=${escapeRegExp(first.slug)}$`));
  });

  test("a category the API does not list is ignored and shown as a chip that removes it", async ({ page, request }) => {
    const all = await apiServices(request, "_start=0&_end=1");
    await page.goto("/en/services?category=999-gone-fishing");
    await expect(page.getByRole("heading", { level: 1, name: "All services" })).toBeVisible();
    // Not applied: the whole catalog is listed (no empty state, no error), and the visitor can still remove the link's filter.
    await expect(page.getByRole("article")).toHaveCount(Math.min(all.total, PAGE_SIZE));
    await expect(categoryField(mainOf(page))).toContainText("All categories");
    const chip = page.getByRole("link", { name: "Remove filter: gone fishing" });
    await expect(chip).toBeVisible();
    await chip.click();
    await expect(page).toHaveURL(/\/en\/services$/);
    await expect(chip).toHaveCount(0);
  });

  test("the header search is a combobox; the list keeps its own plain search box", async ({ page, isMobile }) => {
    await page.goto("/en/services");
    if (isMobile) await page.getByRole("banner").getByRole("button", { name: "Open search" }).click();
    // In the header only: the list's search box is a plain field (the Categories menu is a combobox named "Category").
    await expect(page.getByRole("banner").getByRole("combobox", { name: "Search services" })).toBeVisible();
    await expect(mainOf(page).getByRole("combobox", { name: "Search services" })).toHaveCount(0);
    await expect(mainOf(page).getByRole("searchbox", { name: "Search", exact: true })).toBeVisible();
  });
});

test.describe("filters and sort by link", () => {
  test("a search, a sort and a category keep each other in the URL", async ({ page, request }) => {
    const [category] = await pickCategories(request, 1);
    await page.goto(`/en/services?category=${category.slug}&sort=price_desc`);
    const search = mainOf(page).getByRole("searchbox", { name: "Search", exact: true });
    await search.fill("a");
    await search.press("Enter");
    await expect(page).toHaveURL(/q=a/);
    const params = new URL(page.url()).searchParams;
    expect(params.getAll("category")).toEqual([category.slug]);
    expect(params.get("sort")).toBe("price_desc");
    expect(params.get("q")).toBe("a");
    await expect(page.getByRole("link", { name: "Remove filter: Sorted by: Price: high to low" })).toBeVisible();
  });

  test("stock, type, brand and price each show as a chip that removes only that filter", async ({ page }) => {
    await page.goto("/en/services?stock=1&type=imei&brand=Samsung&min=5&max=40");
    await expect(page.getByRole("heading", { level: 1, name: "All services" })).toBeVisible();
    const chips = page.getByRole("navigation", { name: "Active filters" });
    await expect(chips.getByRole("link", { name: "Remove filter: In stock only" })).toBeVisible();
    await expect(chips.getByRole("link", { name: "Remove filter: IMEI check" })).toBeVisible();
    await expect(chips.getByRole("link", { name: "Remove filter: Samsung" })).toBeVisible();
    await expect(chips.getByRole("link", { name: "Remove filter: Price: $5 to $40" })).toBeVisible();
    await chips.getByRole("link", { name: "Remove filter: Samsung" }).click();
    await expect(page).toHaveURL(/\/en\/services\?stock=1&type=imei&min=5&max=40$/);
    await expect(chips.getByRole("link", { name: "Remove filter: Samsung" })).toHaveCount(0);
    await chips.getByRole("link", { name: "Clear all" }).click();
    await expect(page).toHaveURL(/\/en\/services$/);
    await expect(page.getByRole("navigation", { name: "Active filters" })).toHaveCount(0);
  });

  test("one-sided price ranges are told as they were written", async ({ page, request }) => {
    await page.goto("/en/services?max=14");
    await expect(page.getByRole("link", { name: "Remove filter: Price: up to $14" })).toBeVisible();
    await expect(page.getByRole("article").first()).toBeVisible();
    expect((await apiServices(request, "maxPrice=14&_start=0&_end=1")).total).toBeGreaterThan(0);
    await expect(page.getByText(servicesText((await apiServices(request, "maxPrice=14&_start=0&_end=1")).total), { exact: true }).first()).toBeVisible();
    await page.goto("/en/services?min=5");
    await expect(page.getByRole("link", { name: "Remove filter: Price: from $5" })).toBeVisible();
  });

  test("a reversed price range is turned round: no error, the same list", async ({ page }) => {
    await page.goto("/en/services?min=20&max=10");
    await expect(page.getByRole("heading", { level: 1, name: "All services" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
    await expect(page.getByRole("article").first()).toBeVisible();
    const turned = await rowTitles(page);
    expect(turned.length).toBeGreaterThan(0);
    await page.goto("/en/services?min=10&max=20");
    await expect(page.getByRole("article").getByRole("heading", { level: 3 })).toHaveText(turned);
  });

  test("a crafted link (a NUL byte, huge or malformed bounds, unknown values) never breaks the page", async ({ page }) => {
    for (const query of ["q=%00", "brand=%00x&network=%00", "min=abc&max=99999999999999999999", "stock=maybe&type=bogus&country=%00", "category=%00", "sort=%00"]) {
      await page.goto(`/en/services?${query}`);
      await expect(page.getByRole("heading", { level: 1, name: "All services" }), query).toBeVisible();
      await expect(page.getByRole("button", { name: "Try again" }), query).toHaveCount(0);
    }
  });
});

test.describe("availability", () => {
  test("a stock link lists the stocked fixture and only in-stock services; the chip says so", async ({ page, request }) => {
    const { slug } = fixtures().stocked;
    // The site caches catalog reads for about 30 s, so a stock change made by the global setup may still be on its way.
    await expect(async () => {
      await page.goto("/en/services?stock=1");
      const api = await apiServices(request, `availability=in_stock&_start=0&_end=${PAGE_SIZE}`);
      expect(api.rows.map((row) => row.slug)).toContain(slug);
      // The streamed list is revealed just after the load event: wait for it before reading the rows.
      await expect(page.getByRole("article")).toHaveCount(Math.min(api.total, PAGE_SIZE));
      const listed = await rowSlugs(page);
      expect(listed).toContain(slug);
      // Every listed service reads `in_stock` on the API, and nothing is missing from the first page.
      expect(listed.every((listedSlug) => api.rows.some((row) => row.slug === listedSlug))).toBe(true);
      expect(listed).toHaveLength(Math.min(api.total, PAGE_SIZE));
      await expect(page.getByText(servicesText(api.total), { exact: true }).first()).toBeVisible();
    }).toPass({ timeout: 90_000, intervals: [5_000] });
    await expect(page.getByRole("link", { name: "Remove filter: In stock only" })).toBeVisible();
    // Each stocked service says so with the card's badge.
    await expect(page.getByRole("article").first().getByText("In stock", { exact: true })).toBeVisible();
  });

  test("no stock number, pre-order or sold-out wording appears on the list", async ({ page }) => {
    for (const url of ["/en/services", "/en/services?stock=1", "/en"]) {
      await page.goto(url);
      await expect(page.getByRole("article").first()).toBeVisible();
      const text = await page.locator("body").innerText();
      expect(text, url).not.toMatch(/out of stock|sold out|pre-?order/i);
      // "5 left", "3 remaining", "12 units in stock", "stock: 4" and the like. ("In stock only" is a chip and counts nothing.)
      expect(text, url).not.toMatch(/\b\d+\s*(left|remaining|units?\b|pieces?\b|codes?\b)/i);
      expect(text, url).not.toMatch(/\b(stock|available|inventory)\s*[:=]\s*\d/i);
    }
  });
});

test.describe("sorts", () => {
  for (const [sort, order] of [
    ["price_asc", "asc"],
    ["price_desc", "desc"],
  ] as const) {
    test(`?sort=${sort} shows one flat panel with the prices ${order === "asc" ? "low to high" : "high to low"}, as the API does`, async ({ page, request }) => {
      const api = await apiServices(request, `_sort=price&_order=${order}&_start=0&_end=${PAGE_SIZE}`);
      await page.goto(`/en/services?sort=${sort}`);
      // The same order as the API's own (ties by its own rule); auto-waits for the streamed list.
      await expect(page.getByRole("article").getByRole("heading", { level: 3 })).toHaveText(api.rows.map((row) => row.title));
      const prices = await rowPrices(page);
      expect(prices.length).toBeGreaterThan(1);
      expect(prices.every(Number.isFinite)).toBe(true);
      expect(prices).toEqual([...prices].sort(order === "asc" ? (a, b) => a - b : (a, b) => b - a));
      // Flat: no group headers, only the list's own hidden heading, and the sort is a chip.
      expect(await panelNames(page)).toEqual(["Services"]);
      await expect(page.getByRole("link", { name: `Remove filter: Sorted by: ${sort === "price_asc" ? "Price: low to high" : "Price: high to low"}` })).toBeVisible();
    });
  }

  for (const [sort, apiSort, chip] of [
    ["popular", "popular", "Best sellers"],
    ["newest", "listedAt", "New arrivals"],
  ] as const) {
    test(`?sort=${sort} lists the services the API sorts by ${apiSort}, flat, with its chip and no error state`, async ({ page, request }) => {
      // The site caches catalog reads for up to 30 s (D14) and other specs place orders, which can move the best sellers:
      // read the page and the API again until they agree.
      await expect(async () => {
        await page.goto(`/en/services?sort=${sort}`);
        await expect(page.getByRole("heading", { level: 1, name: "All services" })).toBeVisible();
        await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
        await expect(page.getByText("No services match your filters")).toHaveCount(0);
        // The request the server made was accepted: the page holds the API's own order.
        const api = await apiServices(request, `_sort=${apiSort}&_order=desc&_start=0&_end=${PAGE_SIZE}`);
        expect(api.rows.length).toBeGreaterThan(0);
        await expect(page.getByRole("article")).toHaveCount(api.rows.length);
        expect(await rowTitles(page)).toEqual(api.rows.map((row) => row.title));
        expect(await panelNames(page)).toEqual(["Services"]);
      }).toPass({ timeout: 90_000, intervals: [5_000] });
      await expect(page.getByRole("link", { name: `Remove filter: Sorted by: ${chip}` })).toBeVisible();
    });
  }

  test("a flat list names each card's group above its title, and the sort chip brings the groups back", async ({ page }) => {
    await page.goto("/en/services?sort=title");
    const first = page.getByRole("article").first();
    await expect(first).toBeVisible();
    const group = (await first.locator("p").first().innerText()).trim();
    expect(group.length).toBeGreaterThan(0);
    await page.getByRole("link", { name: "Remove filter: Sorted by: Name (A to Z)" }).click();
    await expect(page).toHaveURL(/\/en\/services$/);
    expect((await panelNames(page)).length).toBeGreaterThan(0);
    expect(await panelNames(page)).not.toEqual(["Services"]);
  });

  test("an unknown or old sort is the default: the groups, no sort chip", async ({ page, request }) => {
    const api = await apiServices(request, `_sort=group&_order=asc&_start=0&_end=${PAGE_SIZE}`);
    for (const sort of ["bogus", "featured", "group"]) {
      await page.goto(`/en/services?sort=${sort}`);
      await expect(page.getByRole("article")).toHaveCount(api.rows.length);
      expect(await panelNames(page), sort).toEqual(runsOf(api.rows));
      await expect(page.getByRole("link", { name: /^Remove filter: Sorted by/ })).toHaveCount(0);
    }
  });
});

test.describe("a text search", () => {
  test("is one flat panel with the group's name under each title, the search chip and the sorts of a search", async ({ page, request }) => {
    const res = await request.get(`/store/v1/search?q=unlock&currency=USD&perPage=${PAGE_SIZE}`);
    expect(res.status()).toBe(200);
    const { total } = (await res.json()) as { total: number };
    test.skip(total === 0, "the demo catalog has no service for this search");
    await page.goto("/en/services?q=unlock");
    await expect(page.getByRole("article").first()).toBeVisible();
    expect(await panelNames(page)).toEqual(["Services"]);
    await expect(page.getByRole("link", { name: "Remove filter: Search: unlock" })).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(Math.min(total, PAGE_SIZE));
    // "Best match" is the default of a search: no sort chip; a price sort arrives by link and shows one.
    await expect(page.getByRole("link", { name: /^Remove filter: Sorted by/ })).toHaveCount(0);
    await page.goto("/en/services?q=unlock&sort=price_asc");
    await expect(page.getByRole("link", { name: "Remove filter: Sorted by: Price: low to high" })).toBeVisible();
  });

  test("a search with no result keeps the empty state and its way back", async ({ page }) => {
    await page.goto("/en/services?q=zzzzqqqqxxxx");
    await expect(page.getByText(/No (services|results)/i).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Clear filters" })).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(0);
  });
});
