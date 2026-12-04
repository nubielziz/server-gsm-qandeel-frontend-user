// The sections of the home page as the page draws them (shop decision 019): the answer of `GET /store/v1/home-sections`
// (`listHomeSections`) checked row by row. The server is trusted for what it promises, not for what the page would break on: a
// section the page cannot draw (an unknown kind, no card, no usable picture, no title) is left out and the others stay; an
// answer that is not a list at all is no section. Never throws. Pure, no reads: unit-tested (home-sections.test.ts). The
// components that draw the two kinds are components/store/home-sections.
import { categoryHref } from "@/components/layout/category-menu";
import { bannerLink, type BannerLink } from "@/components/store/home-hero/slider-view";
import type { StoreServiceCard } from "@/lib/api/types";
import { servicePicture } from "@/lib/logo-names";
import { sitePath } from "@/lib/site-path";

/** The most sections the page draws (the backend allows 12). */
export const MAX_HOME_SECTIONS = 12;

/** One picture of an `images` section: a media path of this site, its pixels, and where it leads (null: nowhere). */
export type SectionPicture = {
  id: number;
  /** The alt text. */
  title: string;
  imageUrl: string;
  width: number;
  height: number;
  link: BannerLink | null;
};

/** A row of service cards. `viewAll` is the catalog address that shows the same services (a site path), null when there is none. */
export type ServicesSectionView = {
  kind: "services";
  id: number;
  title: string;
  viewAll: string | null;
  services: StoreServiceCard[];
};

/** A row of promotion pictures. */
export type ImagesSectionView = {
  kind: "images";
  id: number;
  title: string;
  pictures: SectionPicture[];
};

export type HomeSectionView = ServicesSectionView | ImagesSectionView;

type Row = Record<string, unknown>;

const isRow = (value: unknown): value is Row => typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";
const isId = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value > 0;
const isPositive = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value > 0;

/** A card the service card can draw: what it reads without a guess (the title link, the type, the price). The rest is the API's row. */
function isCard(value: unknown): value is StoreServiceCard {
  if (!isRow(value) || !isId(value.id) || !isText(value.slug) || !isText(value.title) || typeof value.type !== "string") return false;
  return isRow(value.price) && typeof value.price.gross === "string" && typeof value.price.currency === "string";
}

/**
 * Where "View all" of a services section leads: the catalog in the sort the section is made of (`popular`, `newest`), the whole
 * catalog (`featured`: the catalog's own default order puts featured services first), or the section's group (`category`, the
 * address the category menu builds). A manual pick has no catalog page, and neither has a section whose group is gone.
 */
function viewAllHref(source: unknown, category: unknown): string | null {
  const services = sitePath("/services");
  switch (source) {
    case "popular":
      return `${services}?sort=popular`;
    case "newest":
      return `${services}?sort=newest`;
    case "featured":
      return services;
    case "category":
      return isRow(category) && isText(category.slug) ? categoryHref({ slug: category.slug }) : null;
    default:
      return null;
  }
}

/**
 * A picture the page can draw: a title (its alt text), an image of the media route (the only source the image optimizer takes,
 * the same check as the banner slider's) and positive pixel sizes (they keep the row's space before the image arrives). The link
 * is read like a banner's: a site path or an https address, anything else is no link and the picture stays.
 */
function readPicture(row: unknown): SectionPicture | null {
  if (!isRow(row) || !isId(row.id) || !isText(row.title)) return null;
  const imageUrl = servicePicture(typeof row.imageUrl === "string" ? row.imageUrl : null);
  if (!imageUrl || !isPositive(row.width) || !isPositive(row.height)) return null;
  return { id: row.id, title: row.title, imageUrl, width: row.width, height: row.height, link: bannerLink(row.linkUrl) };
}

function readSection(row: unknown): HomeSectionView | null {
  if (!isRow(row) || !isId(row.id) || !isText(row.title)) return null;
  const { id, title } = row;
  if (row.kind === "services") {
    const services = Array.isArray(row.services) ? row.services.filter(isCard) : [];
    return services.length === 0 ? null : { kind: "services", id, title, viewAll: viewAllHref(row.source, row.category), services };
  }
  if (row.kind === "images") {
    const pictures: SectionPicture[] = [];
    for (const picture of Array.isArray(row.images) ? row.images : []) {
      const read = readPicture(picture);
      if (read) pictures.push(read);
    }
    return pictures.length === 0 ? null : { kind: "images", id, title, pictures };
  }
  return null;
}

/**
 * The sections the page draws, in the server's order, at most `MAX_HOME_SECTIONS`: a known `kind`, a title, and for `services`
 * at least one card, for `images` at least one picture. `[]` for an answer that is not a list.
 */
export function readHomeSections(answer: unknown): HomeSectionView[] {
  if (!Array.isArray(answer)) return [];
  const sections: HomeSectionView[] = [];
  for (const row of answer) {
    const section = readSection(row);
    if (section) sections.push(section);
    if (sections.length === MAX_HOME_SECTIONS) break;
  }
  return sections;
}
