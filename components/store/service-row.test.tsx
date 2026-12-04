// The row of the services page as the server draws it (decision 020): what a card shows, on a line.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { common } from "@/lib/i18n/messages/common";
import { store } from "@/lib/i18n/messages/store";
import { serviceCardLabels } from "./card-labels";
import { ServiceRow, ServiceRowSkeleton, type ServiceRowProps } from "./service-row";

const labels = serviceCardLabels(store, common);
const service = {
  id: 7,
  slug: "micromax-unlock",
  title: "Micromax MMX300 unlock code",
  summary: "",
  type: "imei",
  brand: "Micromax",
  network: "T-Mobile",
  country: "US",
  imageUrl: null,
  availability: "in_stock",
  etaText: "",
  deliveryMinutes: 1440,
  category: { id: 4, slug: "4-carrier-unlocks", name: "Carrier unlocks" },
  price: { currency: "USD", net: "0.7400", gross: "0.7400" },
};
const draw = (fields: Record<string, unknown> = {}, props: Partial<ServiceRowProps> = {}) =>
  renderToStaticMarkup(createElement(ServiceRow, { service: { ...service, ...fields } as never, decimals: 2, labels, ...props }));

describe("the service row", () => {
  it("is a list item holding an article with the title as the link to the service page", () => {
    const html = draw();
    expect(html).toMatch(/^<li><article[^>]*>/);
    expect(html).toMatch(/<h3[^>]*><a [^>]*href="\/en\/services\/micromax-unlock"[^>]*>Micromax MMX300 unlock code<\/a><\/h3>/);
    // The link is stretched over the whole row, as the card's is.
    expect(html).toContain("after:absolute after:inset-0");
  });

  it("names the brand and the service type in the mark", () => {
    const html = draw();
    expect(html).toContain(">Micromax<");
    expect(html).toContain(`>${common.serviceType.imei}<`);
  });

  it("says the delivery time to screen readers as a sentence, and the carrier and country under the title", () => {
    const html = draw();
    expect(html).toContain(labels.delivery.replace("{time}", ""));
    expect(html).toMatch(/T-Mobile · [^<]+/);
    // No carrier or country: the delivery time alone, with no place.
    expect(draw({ network: "", country: "" })).not.toContain(" · ");
  });

  it("marks only an in-stock service In stock, and never says Out of stock or a number", () => {
    expect(draw()).toContain(`>${labels.inStock}<`);
    const onRequest = draw({ availability: "on_request" });
    expect(onRequest).not.toContain(`>${labels.inStock}<`);
    expect(onRequest).not.toMatch(/out of stock|sold out|pre-?order/i);
  });

  it("shows the price and wires the order link and the quick view eye with the card's names and addresses", () => {
    const html = draw();
    expect(html).toContain("0.74");
    expect(html).toContain(`aria-label="Order ${service.title}"`);
    expect(html).toContain('href="/en/checkout?service=micromax-unlock"');
    // The order link's words hide on a narrow phone; its name stays.
    expect(html).toContain(`<span class="hidden sm:inline">${labels.orderNow}</span>`);
    expect(html).toContain(`aria-label="Quick view: ${service.title}"`);
    expect(html).toContain('href="/en/quick-view/micromax-unlock"');
  });

  it("names the group under the title only where the list has no group panels", () => {
    expect(draw()).not.toContain("Carrier unlocks");
    const flat = draw({}, { showGroup: true });
    expect(flat).toMatch(/<p[^>]*><bdi>Carrier unlocks<\/bdi><\/p>/);
  });

  it("keeps the stock column's place on a wide row without stock, so the prices line up", () => {
    const html = draw({ availability: "on_request" });
    expect(html).toContain("max-md:hidden");
    expect(html).toContain("md:justify-end");
  });
});

describe("the service row skeleton", () => {
  it("is a hidden list item with the row's own box", () => {
    const html = renderToStaticMarkup(createElement(ServiceRowSkeleton));
    expect(html).toMatch(/^<li aria-hidden="true" class="[^"]*md:grid-cols-\[/);
    expect(draw()).toContain("md:grid-cols-[");
    const columns = (text: string) => /md:grid-cols-\[[^\]]+\]/.exec(text)?.[0];
    expect(columns(html)).toBe(columns(draw()));
  });
});
