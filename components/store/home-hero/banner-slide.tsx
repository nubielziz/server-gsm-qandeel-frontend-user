// One slide of the home slider (server-rendered): the banner image filling the slide, cropped to cover, and the link when the
// banner has one. The first slide is the page's largest image above the fold, so it loads at once and first; the others wait
// until they near the viewport. The title is the image's alt text and, written by people, may run either way (`dir="auto"`).
import Image from "next/image";
import Link from "next/link";
import { BANNER_SIZES, type SliderBanner } from "./slider-view";

export function BannerSlide({ banner, first, opensNewTab }: { banner: SliderBanner; first: boolean; opensNewTab: string }) {
  const { link, title } = banner;
  const image = (
    <Image
      src={banner.imageUrl}
      alt={title}
      dir="auto"
      fill
      sizes={BANNER_SIZES}
      loading={first ? "eager" : "lazy"}
      fetchPriority={first ? "high" : undefined}
      draggable={false}
      className="object-cover"
    />
  );
  if (!link) return <div className="relative size-full">{image}</div>;
  // The focus ring sits inside: the slide's box clips anything outside it.
  const linkClasses = "relative block size-full -outline-offset-4";
  if (link.external) {
    return (
      <a href={link.href} target="_blank" rel="noopener noreferrer" draggable={false} className={linkClasses}>
        {image}
        <span className="sr-only">({opensNewTab})</span>
      </a>
    );
  }
  return (
    <Link href={link.href} draggable={false} className={linkClasses}>
      {image}
    </Link>
  );
}
