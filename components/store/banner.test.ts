// The light on a banner card (components/store/banner.tsx, decision 018): a dark card always has the blue glow.
import { describe, expect, it } from "vitest";
import { litSurface } from "./banner";

describe("litSurface", () => {
  it("gives a dark card the glow, and the diagonal sheen too while its image is missing", () => {
    expect(litSurface(null, "inverse")).toBe("glow-inverse sheen-inverse");
    expect(litSurface("no-such-image.jpg", "inverse")).toBe("glow-inverse sheen-inverse");
  });

  it("gives a quiet card its pale sweep only while its image is missing", () => {
    expect(litSurface(null, "light")).toBe("sheen-surface");
    expect(litSurface("no-such-image.jpg", "light")).toBe("sheen-surface");
  });
});
