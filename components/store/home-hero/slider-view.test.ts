import { describe, expect, it } from "vitest";
import type { HomeBanner } from "@/lib/api/types";
import { MAX_BANNERS, bannerLink, counterText, nextIndex, sliderBanners, wrapIndex } from "./slider-view";

describe("nextIndex: the slider loops", () => {
  it("steps forward and back", () => {
    expect(nextIndex(0, 7)).toBe(1);
    expect(nextIndex(3, 7, -1)).toBe(2);
  });

  it("goes from the last slide to the first and from the first to the last", () => {
    expect(nextIndex(6, 7)).toBe(0);
    expect(nextIndex(0, 7, -1)).toBe(6);
  });

  it("stays on the only slide, and on 0 when there is none", () => {
    expect(nextIndex(0, 1)).toBe(0);
    expect(nextIndex(0, 1, -1)).toBe(0);
    expect(nextIndex(0, 0)).toBe(0);
    expect(wrapIndex(5, 0)).toBe(0);
  });

  it("wraps any index into range", () => {
    expect(wrapIndex(9, 7)).toBe(2);
    expect(wrapIndex(-1, 7)).toBe(6);
    expect(wrapIndex(-8, 7)).toBe(6);
  });
});

describe("counterText", () => {
  it("writes the number of the slide and the total with two digits", () => {
    expect(counterText(1, 7)).toBe("02 / 07");
    expect(counterText(0, 1)).toBe("01 / 01");
    expect(counterText(11, 12)).toBe("12 / 12");
  });
});

describe("bannerLink: where a banner leads", () => {
  it("is no link without a value", () => {
    for (const value of [null, undefined, "", 5, {}, []]) expect(bannerLink(value), String(value)).toBeNull();
  });

  it("puts a site path under the site prefix", () => {
    expect(bannerLink("/services")).toEqual({ href: "/en/services", external: false });
    expect(bannerLink("/services?brand=Apple#top")).toEqual({ href: "/en/services?brand=Apple#top", external: false });
    expect(bannerLink("/")).toEqual({ href: "/en", external: false });
  });

  it("leaves a path that is already under /en as it is", () => {
    expect(bannerLink("/en")).toEqual({ href: "/en", external: false });
    expect(bannerLink("/en/services")).toEqual({ href: "/en/services", external: false });
    expect(bannerLink("/en?x=1")).toEqual({ href: "/en?x=1", external: false });
  });

  it("does not take /english for /en", () => {
    expect(bannerLink("/english")).toEqual({ href: "/en/english", external: false });
  });

  it("opens an https address in a new tab", () => {
    expect(bannerLink("https://example.com/offer?a=1")).toEqual({ href: "https://example.com/offer?a=1", external: true });
  });

  it("ignores everything else", () => {
    for (const bad of [
      "javascript:alert(1)",
      "data:text/html,<p>x</p>",
      "http://example.com",
      "//evil.example/x",
      "/\\evil.example",
      "https://user:pass@example.com",
      "https://",
      "ftp://example.com",
      "services",
      "/with space",
      "/tab\there",
      "/nul\u0000",
      " /services",
      "https://example.com/a b",
      `/${"a".repeat(500)}`,
    ]) {
      expect(bannerLink(bad), bad).toBeNull();
    }
  });
});

describe("sliderBanners", () => {
  const hash = "7db48410b0249faa175969aa2caa6d316adf34466f57a071ce6ad60e7bb1e022";
  const row = (id: number, patch: Partial<HomeBanner> = {}): HomeBanner => ({
    id,
    title: `Banner ${id}`,
    linkUrl: null,
    imageUrl: `/store/v1/media/${hash}.jpg`,
    width: 1400,
    height: 832,
    ...patch,
  });

  it("keeps the order and resolves the links", () => {
    const banners = sliderBanners([row(1), row(2, { linkUrl: "/services" }), row(3, { linkUrl: "https://example.com" })]);
    expect(banners.map((b) => b.id)).toEqual([1, 2, 3]);
    expect(banners[0].link).toBeNull();
    expect(banners[1].link).toEqual({ href: "/en/services", external: false });
    expect(banners[2].link).toEqual({ href: "https://example.com/", external: true });
  });

  it("drops a banner whose image is not a media path of this site, or whose title is empty", () => {
    const banners = sliderBanners([
      row(1, { imageUrl: "https://evil.example/a.jpg" }),
      row(2, { imageUrl: "/images/home-hero.jpg" }),
      row(3, { title: "  " }),
      row(4),
    ]);
    expect(banners.map((b) => b.id)).toEqual([4]);
  });

  it("ignores an unsafe link but keeps the banner", () => {
    const [banner] = sliderBanners([row(1, { linkUrl: "javascript:alert(1)" })]);
    expect(banner.link).toBeNull();
  });

  it("takes at most the most the backend allows", () => {
    const rows = Array.from({ length: MAX_BANNERS + 3 }, (_, i) => row(i + 1));
    expect(sliderBanners(rows)).toHaveLength(MAX_BANNERS);
  });

  it("is empty for no rows", () => {
    expect(sliderBanners([])).toEqual([]);
  });
});
