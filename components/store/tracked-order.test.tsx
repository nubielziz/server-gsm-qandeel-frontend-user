// The order view of a retail account (components/store/tracked-order.tsx, shop decision 013): the details, the result and the
// progress of one order in one view, and nothing of the retired public tracking page around it.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { TrackedOrder } from "@/lib/api/types";
import { TrackedOrderView } from "./tracked-order";

const TOKEN = "t_abc123";

const completed = (over: Partial<TrackedOrder> = {}): TrackedOrder => ({
  status: "completed",
  service: { name: "Samsung Info (KG / FRP / Region)", type: "imei", deliveryTime: "1 to 5 minutes" },
  input: "•••••••••••7518",
  quantity: 2,
  placedAt: "2026-11-01T10:00:00.000Z",
  completedAt: "2026-11-01T10:05:00.000Z",
  result: { code: null, comment: "Not on the GSMA blacklist" },
  timeline: [
    { type: "created", message: "Order created", createdAt: "2026-11-01T10:00:00.000Z" },
    { type: "paid", message: "Payment received", createdAt: "2026-11-01T10:00:30.000Z" },
    { type: "completed", message: "Completed", createdAt: "2026-11-01T10:05:00.000Z" },
  ],
  ...over,
});

const draw = (order: TrackedOrder) => renderToStaticMarkup(<TrackedOrderView order={order} token={TOKEN} />);

describe("TrackedOrderView: the details, the result and the progress together", () => {
  it("shows the service, its status, the details, the result note and the progress of a completed order", () => {
    const html = draw(completed());
    expect(html).toContain("Samsung Info (KG / FRP / Region)");
    expect(html).toContain("Completed");
    expect(html).toContain("Your order is complete.");
    expect(html).toContain("Device or input");
    expect(html).toContain("•••••••••••7518");
    expect(html).toContain("Delivery time");
    expect(html).toContain("1 to 5 minutes");
    expect(html).toContain("Placed");
    expect(html).toContain(">Result<");
    expect(html).toContain("Not on the GSMA blacklist");
    expect(html).toContain("Order progress");
    expect(html).toContain("Order received");
    expect(html).toContain("Payment received");
  });

  it("lists a stocked order's codes, one per line, in the result", () => {
    const html = draw(completed({ result: { code: "CODE-AAAA-0001\nCODE-AAAA-0002", comment: null } }));
    expect(html).toContain("Your codes");
    expect(html).toContain("CODE-AAAA-0001");
    expect(html).toContain("CODE-AAAA-0002");
    expect(html).toContain("Copy all");
  });

  it("has no result card while the order has no result, and says what it waits for", () => {
    const html = draw(completed({ status: "pending", completedAt: null, result: null, timeline: [] }));
    expect(html).not.toContain(">Result<");
    expect(html).toContain("We received your order. This page shows the result as soon as it is ready.");
    expect(html).toContain("Pending");
  });

  it("warns about a rejected order and points at the progress below for the refund", () => {
    const html = draw(completed({ status: "rejected", result: null }));
    expect(html).toContain("Rejected");
    expect(html).toContain('role="alert"');
    expect(html).toContain("This order could not be completed.");
  });

  it("offers the receipt and the support form with the token, and writes the token nowhere else", () => {
    const html = draw(completed());
    expect(html).toContain('href="/store/v1/orders/t_abc123/receipt"');
    expect(html).toContain("Download receipt");
    expect(html).toContain('href="/en/support?order=t_abc123"');
    expect(html.split(TOKEN)).toHaveLength(3);
  });

  it("encodes a token in both addresses", () => {
    const html = renderToStaticMarkup(<TrackedOrderView order={completed()} token="a/b" />);
    expect(html).toContain('href="/store/v1/orders/a%2Fb/receipt"');
    expect(html).toContain('href="/en/support?order=a%2Fb"');
  });

  it("holds no breadcrumb, no save-this-link card and no link to the retired tracking pages", () => {
    const html = draw(completed());
    expect(html).not.toContain('aria-label="Breadcrumb"');
    expect(html).not.toContain("Save this page");
    expect(html).not.toContain("Copy link");
    expect(html).not.toContain("Enter another link");
    expect(html).not.toContain("/track");
  });
});
