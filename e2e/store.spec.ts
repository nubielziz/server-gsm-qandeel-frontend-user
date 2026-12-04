// Public store: home, catalog filters, service page, and the order page of the account (decision 013: no public tracking page).
// Real browser → Next → the isolated demo backend (:3100).
import { E2E_SECTION_PREFIX, storeService, withHomeSection } from "./admin";
import { expect, test } from "./fixtures";
import { categoryField, chooseCategory, freshAccount, openMenu, openUntilSection } from "./helpers";
import { type APIRequestContext } from "@playwright/test";

type ApiCategory = { id: number; slug: string; name: string; serviceCount: number };

/** The categories the API lists (`GET /store/v1/categories`), read through the site's own rewrite. */
async function apiCategories(request: APIRequestContext): Promise<ApiCategory[]> {
  const res = await request.get("/store/v1/categories");
  expect(res.status()).toBe(200);
  return ((await res.json()) as { categories: ApiCategory[] }).categories;
}
/** The accessible name of a category's option in the Categories menu: its name, then its `serviceCount`. */
const categoryOption = (category: ApiCategory) =>
  new RegExp(`^${category.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*${category.serviceCount.toLocaleString("en-US")}`);


/** The service the home specs put in a section of their own: a manual pick, so the card does not depend on the demo sections. */
const PICKED = "atandt-usa-premier-unlock";

test.describe("home", () => {
  test("shows the hero, a section of services priced in USD, brand and carrier tiles and the welcome card", async ({ page }) => {
    test.setTimeout(180_000);
    const service = await storeService(PICKED);
    await withHomeSection({ title: `${E2E_SECTION_PREFIX}Store home`, kind: "services", source: "manual", serviceIds: [service.id] }, async (made) => {
      const section = await openUntilSection(page, made.title);
      await expect(page.getByRole("heading", { level: 1 })).toContainText("IMEI checks");
      await expect(section.getByRole("article")).toHaveCount(1);
      await expect(section.getByText("$25.99")).toBeVisible();
      await expect(section.getByRole("link", { name: /^Order AT&T USA Premier Unlock/ })).toHaveAttribute("href", `/en/checkout?service=${PICKED}`);
      // "Starting from" is a line of the hero's fallback slide: it shows only while the shop has no home banners.
      await expect(page.getByText("Starting from").or(page.getByRole("region", { name: "Featured offers", exact: true })).first()).toBeVisible();
      const tiles = page.getByRole("navigation", { name: "Shop by brand or carrier" });
      await expect(tiles.getByRole("link", { name: "Apple 8 services" })).toHaveAttribute("href", "/en/services?brand=Apple");
      await expect(tiles.getByRole("link", { name: "AT&T 1 service" })).toHaveAttribute("href", "/en/services?network=AT%26T");
      await expect(tiles.getByRole("link", { name: "All services 11 services" })).toHaveAttribute("href", "/en/services");

      // The welcome card of a visitor who is not signed in leads to the sign-in and sign-up pages.
      const welcome = page.getByRole("region", { name: "Welcome to IMEI-HUB" });
      await expect(welcome.getByRole("link", { name: "Sign In", exact: true })).toHaveAttribute("href", "/en/sign-in");
      await expect(welcome.getByRole("link", { name: "Register", exact: true })).toHaveAttribute("href", "/en/sign-up");
    });
  });

  test("the home page has no list of all services, no collections and no steps (decision 019); filters in its URL change nothing", async ({ page }) => {
    for (const url of ["/en", "/en?brand=Apple&brand=Samsung&page=2&max=14"]) {
      await page.goto(url);
      await expect(page.getByRole("heading", { level: 1 })).toContainText("IMEI checks");
      await expect(page.getByRole("navigation", { name: "Shop by brand or carrier" })).toBeVisible();
      await expect(page.getByRole("region", { name: /^All services/ })).toHaveCount(0);
      await expect(page.getByRole("region", { name: "Featured collections" })).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "How it works" })).toHaveCount(0);
      await expect(page.locator("#all-services")).toHaveCount(0);
    }
  });

  test("quick view opens a service in a dialog over the page; Esc closes it and the page stays", async ({ page }) => {
    test.setTimeout(180_000);
    const service = await storeService(PICKED);
    await withHomeSection({ title: `${E2E_SECTION_PREFIX}Quick view`, kind: "services", source: "manual", serviceIds: [service.id] }, async (made) => {
      const section = await openUntilSection(page, made.title);
      await section.getByRole("link", { name: "Quick view: AT&T USA Premier Unlock" }).click();
      const dialog = page.getByRole("dialog", { name: "AT&T USA Premier Unlock" });
      await expect(dialog).toBeVisible();
      await expect(page).toHaveURL(/\/en\/quick-view\/atandt-usa-premier-unlock$/);
      await expect(dialog.getByText("$25.99")).toBeVisible();
      await expect(dialog.getByRole("link", { name: "Buy now" })).toHaveAttribute("href", `/en/checkout?service=${PICKED}`);
      await expect(dialog.getByRole("link", { name: "View full details" })).toHaveAttribute("href", `/en/services/${PICKED}`);

      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(page).toHaveURL(/\/en$/);
      await expect(section.getByRole("article")).toHaveCount(1);
    });
  });

  test("a quick view link opened directly is the service page, not indexed", async ({ page }) => {
    await page.goto("/en/quick-view/atandt-usa-premier-unlock");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("AT&T USA Premier Unlock");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/en\/services\/atandt-usa-premier-unlock$/);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });
});

test.describe("catalog", () => {
  test("lists the services under their groups, filters by brand and shows removable chips", async ({ page }) => {
    await page.goto("/en/services?brand=Samsung");
    await expect(page.getByRole("heading", { level: 1, name: "All services" })).toBeVisible();
    const rows = page.getByRole("article");
    await expect(rows).toHaveCount(2);
    await expect(page.getByRole("link", { name: "Samsung Info (KG / FRP / Region)", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Remove filter: Samsung" })).toBeVisible();
    await page.getByRole("link", { name: "Remove filter: Samsung" }).click();
    await expect(page).toHaveURL(/\/en\/services$/);
    await expect(rows).toHaveCount(11);
  });

  test("several brands add up and show as chips; a chip removes one value and the search keeps the rest", async ({ page }) => {
    await page.goto("/en/services?brand=Apple&brand=Samsung");
    await expect(page.getByText("10 services", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Remove filter: Samsung" })).toBeVisible();
    await page.getByRole("link", { name: "Remove filter: Apple" }).click();
    await expect(page).toHaveURL(/\/en\/services\?brand=Samsung$/);
    await expect(page.getByRole("article")).toHaveCount(2);
    const search = page.getByRole("searchbox", { name: "Search", exact: true });
    await search.fill("kg lock");
    await search.press("Enter");
    await expect(page).toHaveURL(/\/en\/services\?brand=Samsung&q=kg\+lock$/);
    await expect(page.getByRole("article")).toHaveCount(1);
    await expect(page.getByText("Samsung KG Lock Fix")).toBeVisible();
  });

  test("a price range in the URL filters by the shown price and shows as one chip", async ({ page }) => {
    await page.goto("/en/services?max=14");
    await expect(page.getByRole("article")).toHaveCount(6);
    await expect(page.getByRole("link", { name: "Remove filter: Price: up to $14" })).toBeVisible();
  });

  test("search narrows the list and an empty result offers to clear the filters", async ({ page }) => {
    await page.goto("/en/services");
    // The list's own search box (a plain search field); the header's is the search combobox (e2e/search.spec.ts).
    const search = page.getByRole("searchbox", { name: "Search", exact: true });
    await search.fill("verizon");
    await search.press("Enter");
    await expect(page).toHaveURL(/\/en\/services\?q=verizon$/);
    await expect(page.getByRole("article")).toHaveCount(1);
    await expect(page.getByText("Verizon iPhone Unlock").first()).toBeVisible();
    // An English search is answered by the search engine: one flat panel, "Best match" is its sort (the default has no chip).
    await expect(page.getByRole("link", { name: /^Remove filter: Sorted by/ })).toHaveCount(0);

    // Nothing found: the search's own empty state names the text and still offers to clear the filters.
    await page.goto("/en/services?q=zzzzzzzz");
    await expect(page.getByText("No services match “zzzzzzzz”")).toBeVisible();
    await page.getByRole("link", { name: "Clear filters" }).click();
    await expect(page.getByRole("article")).toHaveCount(11);

    // A filter page without text is not a search: its own empty state.
    await page.goto("/en/services?brand=NoSuchBrand");
    await expect(page.getByText("No services match your filters")).toBeVisible();
  });

  test("the Categories menu lists the API's groups with their service counts, and choosing one narrows the list", async ({ page, request }) => {
    await page.goto("/en/services");
    const category = (await apiCategories(request)).find((c) => c.serviceCount > 0);
    expect(category, "the demo catalog has a category with services").toBeDefined();
    // No filter sidebar, no drawer, no price slider: the menu is the one control of the list.
    await expect(page.getByRole("complementary", { name: "Filters" })).toHaveCount(0);
    await expect(page.getByRole("slider")).toHaveCount(0);
    const field = categoryField(page.locator("main"));
    const list = await openMenu(field);
    await expect(list.getByRole("option", { name: categoryOption(category!) })).toBeVisible();
    await chooseCategory(field, category!.name);
    await expect(page).toHaveURL(new RegExp(`/en/services\\?category=${category!.slug}$`));
    await expect(page.getByRole("article")).toHaveCount(category!.serviceCount);
  });
});

test.describe("service page", () => {
  test("shows the price, delivery rule and a Buy now link to checkout", async ({ page }) => {
    await page.goto("/en/services/atandt-usa-premier-unlock");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("AT&T USA Premier Unlock");
    await expect(page.getByRole("complementary").getByText("$25.99")).toBeVisible();
    await expect(page.getByText("Tax is added at checkout")).toBeVisible();
    await expect(page.getByRole("link", { name: "Buy now" })).toHaveAttribute(
      "href",
      "/en/checkout?service=atandt-usa-premier-unlock",
    );
    await expect(page).toHaveTitle(/AT&T USA Premier Unlock/);
  });
});

test.describe("the free IMEI check (removed on 2026-11-23)", () => {
  test("its old address is not a page any more", async ({ request }) => {
    const res = await request.get("/en/imei-check");
    expect(res.status()).toBe(404);
  });
});

/** A seeded order of the demo data: its tracking token is the credential of its page. */
const SEEDED_ORDER = "t_4056k559090000000000";

test.describe("order page of the account", () => {
  test("shows the status, the result and the timeline of a seeded order inside the account", async ({ page }) => {
    await freshAccount(page, { signedIn: true });
    await page.goto(`/en/account/orders/${SEEDED_ORDER}`);
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { level: 2, name: "Samsung Info (KG / FRP / Region)" })).toBeVisible();
    await expect(main.getByText("Completed", { exact: true }).first()).toBeVisible();
    await expect(main.getByText("Not on the GSMA blacklist")).toBeVisible();
    await expect(main.getByRole("heading", { name: "Order progress" })).toBeVisible();
    await expect(main.getByText("Order received")).toBeVisible();
    await expect(main.getByText("Payment received")).toBeVisible();
    await expect(main.getByRole("link", { name: "Download receipt" })).toHaveAttribute("href", /\/store\/v1\/orders\/t_4056k559090000000000\/receipt$/);
    await expect(main.getByRole("link", { name: "Contact support" })).toHaveAttribute("href", /\/en\/support\?order=t_4056k559090000000000$/);
    await expect(main.getByRole("link", { name: "My orders" })).toHaveAttribute("href", "/en/account/orders");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });

  test("the old tracking addresses end in the account, with the token kept", async ({ page }) => {
    await freshAccount(page, { signedIn: true });
    await page.goto(`/en/track/${SEEDED_ORDER}`);
    await expect(page).toHaveURL(new RegExp(`/en/account/orders/${SEEDED_ORDER}$`));
    await expect(page.getByRole("main").getByRole("heading", { level: 2, name: "Samsung Info (KG / FRP / Region)" })).toBeVisible();
    await page.goto("/en/track");
    await expect(page).toHaveURL(/\/en\/account\/orders$/);
  });

  test("a visitor who is signed out and follows an emailed tracking link signs in first, then comes back to the order", async ({ page }) => {
    await page.goto(`/en/track/${SEEDED_ORDER}`);
    await expect(page).toHaveURL(/\/en\/sign-in\?/);
    expect(new URL(page.url()).searchParams.get("next")).toBe(`/en/account/orders/${SEEDED_ORDER}`);
  });

  test("an unknown token gets a friendly page with the way back to the orders", async ({ page }) => {
    await freshAccount(page, { signedIn: true });
    await page.goto("/en/account/orders/zzzzzzzzzzzzzzzzzzzz");
    const main = page.getByRole("main");
    await expect(main.getByText("We could not find this order")).toBeVisible();
    await expect(main.getByRole("link", { name: "Back to my orders" })).toHaveAttribute("href", "/en/account/orders");
  });
});

test.describe("help center and content pages", () => {
  test("searches the help articles and opens one", async ({ page }) => {
    await page.goto("/en/help?q=refund");
    await expect(page.locator("summary", { hasText: "How do refunds work?" })).toBeVisible();
    await page.goto("/en/help/3-where-is-my-order");
    await expect(page.getByRole("heading", { level: 1, name: "Where is my order?" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Contact support" })).toBeVisible();
  });

  test("legal pages render with their version; a missing page is a 404", async ({ page }) => {
    await page.goto("/en/pages/terms");
    await expect(page.getByRole("heading", { level: 1, name: "Terms of service" })).toBeVisible();
    await expect(page.getByText("Version 3.2")).toBeVisible();
    await page.goto("/en/pages/does-not-exist");
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  });
});
