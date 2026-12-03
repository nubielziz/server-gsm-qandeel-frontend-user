// The order field of the public ticket form takes what a customer pastes: the order page link, an old tracking link, or the bare token.
import { describe, expect, it, vi } from "vitest";

// The form reads the router from next/navigation when it is drawn; importing it needs only a stand-in.
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: () => {}, refresh: () => {}, push: () => {} }) }));

import { trackingTokenFrom } from "./new-ticket-form";

describe("trackingTokenFrom", () => {
  it("takes the token out of the link of the order page", () => {
    expect(trackingTokenFrom("https://shop.example/en/account/orders/t_abc123")).toBe("t_abc123");
    expect(trackingTokenFrom("  http://localhost:5175/en/account/orders/t_abc123?x=1#top ")).toBe("t_abc123");
  });

  it("still takes the token out of an old tracking link from a mail sent before decision 013", () => {
    expect(trackingTokenFrom("https://shop.example/en/track/t_abc123")).toBe("t_abc123");
    expect(trackingTokenFrom("http://localhost:5175/en/track/t_3622k612620000000000?x=1")).toBe("t_3622k612620000000000");
  });

  it("keeps a bare token as it is, and decodes an encoded one", () => {
    expect(trackingTokenFrom("t_abc123")).toBe("t_abc123");
    expect(trackingTokenFrom("https://shop.example/en/account/orders/a%2Fb")).toBe("a/b");
    expect(trackingTokenFrom("")).toBe("");
  });
});
