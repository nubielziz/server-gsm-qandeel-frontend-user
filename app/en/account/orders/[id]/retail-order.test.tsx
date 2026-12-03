// The order page of a retail rank (./retail-order.tsx, shop decision 013): the order is read by the token of the address, the view
// sits in the account with the way back to the list, and a refused or unknown token ends in an empty state, never a crash.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const request = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/lib/api/server", () => ({ apiSessionGet: request.get }));

import { ApiError } from "@/lib/api/errors";
import type { TrackedOrder } from "@/lib/api/types";
import { RetailOrder } from "./retail-order";

const order: TrackedOrder = {
  status: "completed",
  service: { name: "Samsung Info (KG / FRP / Region)", type: "imei", deliveryTime: "1 to 5 minutes" },
  input: "•••••••••••7518",
  quantity: 1,
  placedAt: "2026-11-01T10:00:00.000Z",
  completedAt: "2026-11-01T10:05:00.000Z",
  result: { code: null, comment: "Not on the GSMA blacklist" },
  timeline: [{ type: "created", message: "Order created", createdAt: "2026-11-01T10:00:00.000Z" }],
};

const draw = async (token: string) => renderToStaticMarkup(await RetailOrder({ token }));

// A block body on purpose: a hook that returns a function has it called as its cleanup, and `mockReset()` returns the mock itself.
beforeEach(() => {
  request.get.mockReset();
});

describe("RetailOrder", () => {
  it("reads the order by its encoded token and draws the view under a way back to the orders list", async () => {
    request.get.mockResolvedValue(order);
    const html = await draw("t_abc123");
    expect(request.get).toHaveBeenCalledTimes(1);
    expect(request.get).toHaveBeenCalledWith("/store/v1/orders/t_abc123");
    expect(html).toContain('aria-label="Breadcrumb"');
    expect(html).toContain('href="/en/account/orders"');
    expect(html).toContain("My orders");
    expect(html).toContain("Samsung Info (KG / FRP / Region)");
    expect(html).toContain("Not on the GSMA blacklist");
    expect(html).toContain("Order progress");
    expect(html).not.toContain("Save this page");
  });

  it("encodes a token that is not URL safe, so it cannot change the route that is read", async () => {
    request.get.mockResolvedValue(order);
    await draw("a/b?c");
    expect(request.get).toHaveBeenCalledWith("/store/v1/orders/a%2Fb%3Fc");
  });

  it("answers an unknown or malformed token (404, 422) with an empty state and a button back to the orders", async () => {
    for (const status of [404, 422]) {
      request.get.mockRejectedValue(new ApiError({ status, code: status === 404 ? "NOT_FOUND" : "VALIDATION_FAILED" }));
      const html = await draw("t_nothing");
      expect(html, String(status)).toContain("We could not find this order");
      expect(html, String(status)).toContain('href="/en/account/orders"');
      expect(html, String(status)).toContain("Back to my orders");
      expect(html, String(status)).not.toContain("Order progress");
    }
  });

  it("waits out a 429 with a retry link to the same order page", async () => {
    request.get.mockRejectedValue(new ApiError({ status: 429, code: "RATE_LIMITED" }));
    const html = await draw("t_abc123");
    expect(html).toContain('href="/en/account/orders/t_abc123"');
    expect(html).not.toContain("Order progress");
  });

  it("lets any other failure reach the error page", async () => {
    request.get.mockRejectedValue(new ApiError({ status: 500, code: "INTERNAL_ERROR", requestId: "req-9" }));
    await expect(RetailOrder({ token: "t_abc123" })).rejects.toThrow();
  });
});
