// Pure parts of the home banner slider: which banners are usable, where a banner leads, the next slide and the counter text.
// No hooks, no reads: unit-tested (slider-view.test.ts). The slider itself is home-slider.tsx.
import type { HomeBanner } from "@/lib/api/types";
import { servicePicture } from "@/lib/logo-names";
import { SITE_PREFIX, sitePath } from "@/lib/site-path";

/** Time a slide stays before the next one comes, in ms (the progress segment of the slide runs this long). */
export const AUTOPLAY_MS = 6000;
/** The most banners the slider draws (the backend allows 12). */
export const MAX_BANNERS = 12;
/** The recommended banner image is 1400 x 832 px; the slider keeps this ratio and, from `xl`, stretches to fill with a crop. */
export const BANNER_RATIO = "aspect-[1400/832]";
/** How wide a slide is: the middle column of the hero (categories, banner, welcome card) from `xl`, the page width below it. */
export const BANNER_SIZES = "(min-width: 1440px) 884px, (min-width: 1280px) calc(100vw - 556px), (min-width: 1024px) calc(100vw - 320px), 100vw";

/** An index kept inside `0..count-1`: after the last slide comes the first, before the first comes the last. */
export function wrapIndex(index: number, count: number): number {
  return count <= 0 ? 0 : ((index % count) + count) % count;
}

/** The slide `step` places after `current` (negative: before), looping. */
export function nextIndex(current: number, count: number, step = 1): number {
  return wrapIndex(current + step, count);
}

/** "02 / 07": the number of the slide (1-based) and the total, two digits each. */
export function counterText(index: number, count: number): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(index + 1)} / ${two(count)}`;
}

export type BannerLink = { href: string; external: boolean };

/** The longest address a banner may lead to (the backend's limit). */
const MAX_LINK = 500;

/**
 * Where a banner leads, or null when it is no link. A site path goes through `sitePath` unless it is already under `/en`;
 * an absolute https:// address without credentials opens in a new tab. Anything else (`javascript:`, `data:`, `http:`,
 * `//host`, whitespace, control characters) is ignored: the backend refuses it, and the page does not trust it twice.
 */
export function bannerLink(linkUrl: unknown): BannerLink | null {
  if (typeof linkUrl !== "string" || linkUrl === "" || linkUrl.length > MAX_LINK || /[\s\p{Cc}]/u.test(linkUrl)) return null;
  if (linkUrl.startsWith("/")) {
    if (linkUrl.startsWith("//") || linkUrl.startsWith("/\\")) return null;
    const underSite = linkUrl === SITE_PREFIX || linkUrl.startsWith(`${SITE_PREFIX}/`) || /^\/en[?#]/.test(linkUrl);
    return { href: underSite ? linkUrl : sitePath(linkUrl), external: false };
  }
  try {
    const url = new URL(linkUrl);
    if (url.protocol !== "https:" || url.hostname === "" || url.username !== "" || url.password !== "") return null;
    return { href: url.href, external: true };
  } catch {
    return null;
  }
}

export type SliderBanner = { id: number; title: string; imageUrl: string; link: BannerLink | null };

/**
 * The banners the slider can draw: a title and an image of the media route (the only source the image optimizer takes), at
 * most `MAX_BANNERS`. A row that fails these is dropped, not the page.
 */
export function sliderBanners(rows: readonly HomeBanner[]): SliderBanner[] {
  const out: SliderBanner[] = [];
  for (const row of rows) {
    const imageUrl = servicePicture(row.imageUrl);
    if (!imageUrl || typeof row.title !== "string" || row.title.trim() === "") continue;
    out.push({ id: row.id, title: row.title, imageUrl, link: bannerLink(row.linkUrl) });
    if (out.length === MAX_BANNERS) break;
  }
  return out;
}
