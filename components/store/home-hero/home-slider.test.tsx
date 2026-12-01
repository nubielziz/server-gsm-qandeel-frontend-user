import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { store } from "@/lib/i18n/messages/store";
import { BannerSlide } from "./banner-slide";
import { HomeSlider } from "./home-slider";
import type { SliderBanner } from "./slider-view";

const t = store.home.slider;
const hash = "7db48410b0249faa175969aa2caa6d316adf34466f57a071ce6ad60e7bb1e022";
const banner = (id: number, link: SliderBanner["link"] = null): SliderBanner => ({
  id,
  title: `Offer ${id}`,
  imageUrl: `/store/v1/media/${hash}.jpg`,
  link,
});

const slider = (count: number) => {
  const banners = Array.from({ length: count }, (_, i) => banner(i + 1));
  return renderToStaticMarkup(
    <HomeSlider titles={banners.map((b) => b.title)} labels={t}>
      {banners.map((b, i) => (
        <BannerSlide key={b.id} banner={b} first={i === 0} opensNewTab={t.opensNewTab} />
      ))}
    </HomeSlider>,
  );
};

describe("HomeSlider", () => {
  it("is a named carousel region whose slides are named by their place", () => {
    const html = slider(3);
    expect(html).toContain('role="region"');
    expect(html).toContain('aria-roledescription="carousel"');
    expect(html).toContain('aria-label="Featured offers"');
    expect(html).toContain('aria-roledescription="slide"');
    expect(html).toContain('aria-label="1 of 3"');
    expect(html).toContain('aria-label="3 of 3"');
  });

  it("draws the progress segments, the counter and the buttons for more than one banner", () => {
    const html = slider(3);
    expect(html).toContain('aria-label="Go to slide 1: Offer 1"');
    expect(html).toContain('aria-label="Go to slide 3: Offer 3"');
    expect(html).toContain('aria-current="true"');
    expect(html).toContain("01 / 03");
    expect(html).toContain('aria-label="Previous slide"');
    expect(html).toContain('aria-label="Next slide"');
    expect(html).toContain('aria-label="Pause the slideshow"');
  });

  it("is a plain slide without controls for one banner", () => {
    const html = slider(1);
    expect(html).toContain("Offer 1");
    expect(html).not.toContain("Go to slide");
    expect(html).not.toContain("Next slide");
    expect(html).not.toContain("Pause the slideshow");
    expect(html).not.toContain("/ 01");
  });

  it("does not autoplay or mark slides inert before it is hydrated", () => {
    const html = slider(2);
    expect(html).not.toContain("animate-hero-progress");
    expect(html).not.toContain("inert");
  });
});

describe("BannerSlide", () => {
  it("shows the image with the title as its alt text, the first one at once and first", () => {
    const first = renderToStaticMarkup(<BannerSlide banner={banner(1)} first opensNewTab={t.opensNewTab} />);
    expect(first).toContain('alt="Offer 1"');
    expect(first).toContain('dir="auto"');
    expect(first).toContain('loading="eager"');
    expect(first).toContain('fetchPriority="high"');
    expect(first).not.toContain("<a ");
    const later = renderToStaticMarkup(<BannerSlide banner={banner(2)} first={false} opensNewTab={t.opensNewTab} />);
    expect(later).toContain('loading="lazy"');
    expect(later).not.toContain("fetchPriority");
  });

  it("is a link inside the site for a site path", () => {
    const html = renderToStaticMarkup(<BannerSlide banner={banner(1, { href: "/en/services", external: false })} first opensNewTab={t.opensNewTab} />);
    expect(html).toContain('href="/en/services"');
    expect(html).not.toContain("_blank");
  });

  it("opens an https address in a new tab and says so", () => {
    const html = renderToStaticMarkup(
      <BannerSlide banner={banner(1, { href: "https://example.com/", external: true })} first opensNewTab={t.opensNewTab} />,
    );
    expect(html).toContain('href="https://example.com/"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("opens in a new tab");
  });
});
