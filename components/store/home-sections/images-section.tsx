// A pictures section of the home page: its title and the promotion pictures staff uploaded (the discounts, like the banner but
// as a row). One picture fills the row; two share it in two columns and three in three, from `md` up; four to six (and every
// count on a phone) are tiles of about 22rem in the same sideways row as the services (scroll-row.tsx, with its buttons).
// A picture is a `next/image` with the server's width and height, rounded like a card, with a link when it has one: a site path
// with `next/link`, an https address in a new tab with the words "opens in a new tab" for screen readers (the way
// home-hero/banner-slide.tsx treats a banner). Pictures of one row may differ in ratio: every tile takes the ratio of the FIRST
// picture and crops the others (`object-cover`), so the row is level and nothing shifts while images load. None is `priority`.
import Image from "next/image";
import Link from "next/link";
import { Section } from "@/components/layout/container";
import { cn } from "@/lib/cn";
import type { StoreMessages } from "@/lib/i18n/messages/store";
import type { ImagesSectionView, SectionPicture } from "@/lib/store/home-sections";
import { ScrollRow } from "./scroll-row";
import { sectionHeadingId } from "./section-id";

type Layout = {
  /** More classes for the list: the columns of two or three pictures from `md`. */
  list?: string;
  /** The classes of each `li`. */
  item: string;
  /** What the browser is told about a tile's width at each screen width (the container is 1376px wide at most). */
  sizes: string;
};

/** A tile of the sideways row: 22rem wide, or 85% of the row on a narrow phone, so the next one shows at the edge. */
const ROW_ITEM = "w-[min(22rem,85%)] shrink-0 snap-start";

/** From `md`, the pictures stop scrolling and share the row: the list drops its gutter bleed and padding and becomes a grid. */
const COLUMNS = "md:m-0 md:grid md:overflow-visible md:p-0";

const ONE: Layout = { item: "w-full shrink-0", sizes: "(min-width: 1440px) 1376px, 100vw" };
const TWO: Layout = { list: `${COLUMNS} md:grid-cols-2`, item: `${ROW_ITEM} md:w-auto`, sizes: "(min-width: 1440px) 680px, (min-width: 768px) 50vw, 85vw" };
const THREE: Layout = { list: `${COLUMNS} md:grid-cols-3`, item: `${ROW_ITEM} md:w-auto`, sizes: "(min-width: 1440px) 448px, (min-width: 768px) 33vw, 85vw" };
const ROW: Layout = { item: ROW_ITEM, sizes: "(min-width: 768px) 22rem, 85vw" };

/** The layout of a section with `count` pictures. */
function layoutOf(count: number): Layout {
  return count === 1 ? ONE : count === 2 ? TWO : count === 3 ? THREE : ROW;
}

const TILE = "relative block overflow-hidden rounded-card border border-line bg-surface-sunken shadow-card";
const LINKED_TILE = "transition-[border-color,box-shadow] duration-(--duration-base) ease-standard hover:border-line-strong hover:shadow-raised";

type TileProps = {
  picture: SectionPicture;
  /** The CSS `aspect-ratio` of every tile of the row: the first picture's. */
  ratio: string;
  sizes: string;
  opensNewTab: string;
};

function PictureTile({ picture, ratio, sizes, opensNewTab }: TileProps) {
  const { link, title } = picture;
  const image = (
    <Image
      src={picture.imageUrl}
      alt={title}
      dir="auto"
      width={picture.width}
      height={picture.height}
      sizes={sizes}
      draggable={false}
      className="size-full object-cover"
    />
  );
  const style = { aspectRatio: ratio };
  if (!link) {
    return (
      <div className={TILE} style={style}>
        {image}
      </div>
    );
  }
  if (link.external) {
    return (
      <a href={link.href} target="_blank" rel="noopener noreferrer" draggable={false} className={cn(TILE, LINKED_TILE)} style={style}>
        {image}
        <span className="sr-only">({opensNewTab})</span>
      </a>
    );
  }
  return (
    <Link href={link.href} draggable={false} className={cn(TILE, LINKED_TILE)} style={style}>
      {image}
    </Link>
  );
}

export type ImagesSectionProps = {
  section: ImagesSectionView;
  t: StoreMessages["home"]["sections"];
};

export function ImagesSection({ section, t }: ImagesSectionProps) {
  const { pictures } = section;
  if (pictures.length === 0) return null;
  const layout = layoutOf(pictures.length);
  const ratio = `${pictures[0].width} / ${pictures[0].height}`;
  const headingId = sectionHeadingId(section.id);
  return (
    // `min-w-0`: a grid item of the page must not grow with its row. The title is typed by staff and may run either way (`bdi`).
    <Section reveal className="min-w-0" headingId={headingId} title={<bdi>{section.title}</bdi>}>
      <ScrollRow
        labels={{ back: t.scrollBack, forward: t.scrollForward }}
        className={layout.list}
        labelledBy={headingId}
        // A row with nothing to focus (no picture has a link) that can scroll takes a tab stop, so the keyboard can move it.
        focusable={pictures.length > 1 && pictures.every((picture) => picture.link === null)}
      >
        {pictures.map((picture) => (
          <li key={picture.id} className={layout.item}>
            <PictureTile picture={picture} ratio={ratio} sizes={layout.sizes} opensNewTab={t.opensNewTab} />
          </li>
        ))}
      </ScrollRow>
    </Section>
  );
}
