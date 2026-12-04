// The star field behind three pages (decision 023): the home page, the services page and a service's page (where the order form is).
// A real browser draws the canvas, so these tests prove what the unit tests cannot: that the canvas is on the page, that the script
// paints stars on it once the page is hydrated, that it is a still picture under reduced motion, and that it takes no input (it is
// hidden from assistive technology, ignores the pointer, and a click on a card still opens the service). The rules of the look
// (where a star is, what the pointer does, which stars carry a halo) are unit-tested in components/store/star-field-model.test.ts. The
// service page's slug is read from the same API the shop reads, through the site's own rewrite (`/store/v1/*`), so the test follows the demo data.
// Real browser → Next → the isolated demo backend (:3100), in the desktop and the mobile project.
import { type APIRequestContext, type Locator, type Page } from "@playwright/test";
import { expect, test } from "./fixtures";

/** The slug of the first service the API lists (the page of the third place the field stands behind). */
async function firstServiceSlug(request: APIRequestContext): Promise<string> {
  const res = await request.get("/store/v1/services?currency=USD&_start=0&_end=1");
  expect(res.status(), await res.text()).toBe(200);
  const rows = (await res.json()) as { slug: string }[];
  expect(rows.length, "the demo catalog lists a service").toBeGreaterThan(0);
  return rows[0].slug;
}

/** The page's main area: the field is looked for here, never in the header or the footer. */
const mainOf = (page: Page) => page.locator("main");

/** The field's canvas on the page. */
const canvasOf = (page: Page) => mainOf(page).locator(".star-field canvas");

/** Whether the canvas has painted at least one pixel (a pixel with alpha above 0). */
const painted = (canvas: Locator) =>
  canvas.evaluate((element: HTMLCanvasElement) => {
    const context = element.getContext("2d");
    if (!context || element.width === 0 || element.height === 0) return false;
    const { data } = context.getImageData(0, 0, element.width, element.height);
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) return true;
    return false;
  });

/** A number that stands for the canvas's whole picture: two frames with the same stars in the same places give the same number. */
const pictureOf = (canvas: Locator) =>
  canvas.evaluate((element: HTMLCanvasElement) => {
    const context = element.getContext("2d");
    if (!context || element.width === 0 || element.height === 0) return 0;
    const { data } = context.getImageData(0, 0, element.width, element.height);
    let sum = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) sum = (sum + data[i] * ((i >> 2) % 65521)) % 2147483647;
    return sum;
  });

/** Waits until the canvas has painted: the first frame comes after the page is hydrated. */
async function expectPainted(canvas: Locator) {
  await expect(async () => {
    expect(await painted(canvas)).toBe(true);
  }).toPass();
}

const PAGES = [
  { name: "the home page", path: async () => "/en" },
  { name: "the services page", path: async () => "/en/services" },
  { name: "a service's page", path: async (request: APIRequestContext) => `/en/services/${encodeURIComponent(await firstServiceSlug(request))}` },
] as const;

for (const { name, path } of PAGES) {
  test.describe(`the star field behind ${name}`, () => {
    test("is on the page, moving, with stars, and has painted something", async ({ page, request }) => {
      await page.goto(await path(request));
      const canvas = canvasOf(page);
      await expect(canvas).toBeAttached();
      await expect(canvas).toHaveAttribute("data-motion", "on");
      await expect(canvas).toHaveAttribute("data-stars", /^\d+$/);
      expect(Number(await canvas.getAttribute("data-stars"))).toBeGreaterThanOrEqual(24);
      await expectPainted(canvas);
      // The loop runs: the stars drift and twinkle, so the picture a moment later is another one.
      const before = await pictureOf(canvas);
      await expect(async () => {
        expect(await pictureOf(canvas)).not.toBe(before);
      }).toPass();
    });

    test("takes no input, is hidden from assistive technology and raises no error", async ({ page, request }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(await path(request));
      const field = mainOf(page).locator(".star-field");
      await expect(field).toHaveAttribute("aria-hidden", "true");
      await expect(field).toHaveCSS("pointer-events", "none");
      await expect(canvasOf(page)).toHaveCSS("pointer-events", "none");
      // The script ran (the canvas is painted), then the mouse moves over the page for a few frames. The field's listeners are on the
      // window, and they raise nothing.
      await expectPainted(canvasOf(page));
      await page.mouse.move(200, 200);
      await page.mouse.move(260, 240);
      await page.waitForTimeout(150);
      await expect(canvasOf(page)).toHaveAttribute("data-motion", "on");
      expect(errors).toEqual([]);
    });
  });
}

test.describe("the star field and reduced motion", () => {
  test("is a still picture: painted once, no motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/en/services");
    const canvas = canvasOf(page);
    await expect(canvas).toHaveAttribute("data-motion", "still");
    await expect(canvas).toHaveAttribute("data-stars", /^\d+$/);
    expect(Number(await canvas.getAttribute("data-stars"))).toBeGreaterThanOrEqual(24);
    await expectPainted(canvas);
    // No loop runs: the same picture half a second later, and again after the mouse has moved over it.
    const before = await pictureOf(canvas);
    await page.waitForTimeout(500);
    expect(await pictureOf(canvas)).toBe(before);
    await page.mouse.move(300, 300);
    await page.mouse.move(360, 340);
    await page.waitForTimeout(300);
    expect(await pictureOf(canvas)).toBe(before);
  });
});

test.describe("the star field takes no input", () => {
  test("a click on the first card's title still opens that service's page", async ({ page }) => {
    await page.goto("/en/services");
    // The field is live and over the page's whole box when the click comes.
    await expect(canvasOf(page)).toHaveAttribute("data-motion", "on");
    await expectPainted(canvasOf(page));
    const title = mainOf(page).getByRole("article").first().getByRole("heading", { level: 3 }).getByRole("link");
    await expect(title).toBeVisible();
    const href = await title.getAttribute("href");
    expect(href).toMatch(/\/en\/services\/.+/);
    await title.click();
    await expect(page).toHaveURL(new RegExp(`${href!.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
  });
});
