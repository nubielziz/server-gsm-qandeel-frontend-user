// Shop home (decision 019): the hero row (components/store/home-hero: top categories, the banner slider with the shortcut bar,
// the welcome card and quick links), the brand tiles under it, and then the sections staff manage in the console, in their
// order: a row of chosen services (a title, "View all", the cards side by side) or a row of promotion pictures
// (components/store/home-sections). Nothing else is on the page: the featured block, "how it works", the collections, the new
// arrivals, the list of all services and the banners to the rest of the site were removed. With no section (staff made none, or
// the read failed) the page is the hero and the tiles.
// Everything that reads the catalog (cached reads), the visitor's currency cookie streams in behind <Suspense> with skeletons of
// the same size. Every service price is a slot of the personal price layer (decision 003): an account of a merchant rank sees its
// own prices in the cards; the fallback hero slide's "Starting from" sums up the catalog at public prices, so it is left out for it.
// The hero's welcome card reads the visitor's account and wallet: personal, never cached, also behind <Suspense>. The round
// WhatsApp button floats over the page's bottom end corner (components/store/whatsapp-float.tsx).
// Behind the top of the page lies a light blue wave of light, the footer's glow taken to the page (decision 022, `glow-page`), and a
// field of small stars the visitor can touch (decision 023, `StarField`).
// Motion: the hero row never animates (LCP). The blocks below it fade and rise in as they scroll into view (CSS
// scroll-driven `.reveal`, globals.css); a client navigation to the page plays the shop's page enter.
import { Suspense } from "react";
import type { Metadata } from "next";
import { Container } from "@/components/layout/container";
import { PageTransition } from "@/components/layout/page-transition";
import { CatalogTiles, CatalogTilesSkeleton, type CatalogTile } from "@/components/store/home-parts";
import { HomeHeroRow } from "@/components/store/home-hero/hero-row";
import { HomeSections, HomeSectionsSkeleton } from "@/components/store/home-sections/home-sections";
import { StarField } from "@/components/store/star-field";
import { WhatsAppFloat } from "@/components/store/whatsapp-float";
import { catalogCounts, type CatalogCount } from "@/lib/catalog";
import { formatNumber } from "@/lib/format";
import { plural } from "@/lib/i18n/define";
import { common } from "@/lib/i18n/messages/common";
import { store } from "@/lib/i18n/messages/store";
import { sitePath } from "@/lib/site-path";

/** Tiles before the "All services" tile: eight tiles fill the row on a desktop. */
const FILTER_TILES = 7;

/** One canonical URL for the home page. */
export async function generateMetadata(): Promise<Metadata> {
  return { alternates: { canonical: sitePath() } };
}

export default function HomePage() {
  return (
    <PageTransition>
      {/* The light blue wave of light behind the top of the page (decision 022, globals.css `glow-page`) and the star field (decision 023). */}
      <div className="glow-page">
        <StarField />
        <Container width="wide" className="grid gap-8 py-5 lg:gap-10 lg:py-6">
          <HomeHeroRow />

          <Suspense fallback={<CatalogTilesSkeleton />}>
            <Tiles />
          </Suspense>

          <Suspense fallback={<HomeSectionsSkeleton />}>
            <HomeSections />
          </Suspense>
        </Container>
      </div>
      <WhatsAppFloat />
    </PageTransition>
  );
}

/**
 * The tiles strip: the brands with the most services and, when they do not fill the row, the busiest carriers after
 * them. Nothing while the catalog has neither.
 */
async function Tiles() {
  const catalog = await catalogCounts();
  const t = store;
  const c = common;
  const count = (n: number) => plural(n, t.catalog.results, formatNumber(n));
  const tile = (kind: CatalogTile["kind"]) => (row: CatalogCount): CatalogTile => ({ kind, name: row.name, count: count(row.count) });
  const tiles = [...catalog.brands.map(tile("brand")), ...catalog.networks.map(tile("network"))].slice(0, FILTER_TILES);
  if (tiles.length === 0) return null;
  return <CatalogTiles tiles={tiles} all={{ name: c.nav.allServices, count: count(catalog.total) }} label={t.home.browse.title} />;
}
