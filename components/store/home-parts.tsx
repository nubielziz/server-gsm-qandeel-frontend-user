// Parts of the home page below the hero (the hero is components/store/home-hero): the brand tiles, "the companies strip under the
// hero". The sections staff manage below them are components/store/home-sections.
import Link from "next/link";
import { LayoutGrid, Signal } from "lucide-react";
import { initialsOf } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { sitePath } from "@/lib/site-path";
import { Logo, logoFile } from "./service-art";

const tileClasses =
  "group flex h-full flex-col items-center justify-center gap-0.5 rounded-card border border-line bg-surface px-3 py-3.5 text-center shadow-card " +
  "transition-[border-color,box-shadow] duration-(--duration-base) ease-standard hover:border-line-strong hover:shadow-raised";

const tileMarkClasses =
  "mb-1.5 grid size-9 place-items-center rounded-full bg-surface-sunken text-small font-bold text-ink transition-colors " +
  "duration-(--duration-base) ease-standard group-hover:bg-primary group-hover:text-on-primary [&_svg]:size-[18px]";

export type CatalogTile = {
  /** Which catalog filter the tile sets. */
  kind: "brand" | "network";
  name: string;
  /** "32 services" */
  count: string;
};

/**
 * The mark of a tile: the brand's or carrier's logo when there is a file (docs/LOGOS.md), else a brand's initials or
 * the signal icon of a carrier. The tile writes the name under it, so the logo is decorative.
 */
function TileMark({ tile }: { tile: CatalogTile }) {
  const folder = tile.kind === "network" ? "carriers" : "brands";
  if (logoFile(folder, tile.name)) {
    return (
      <span className="mb-1.5 grid h-9 place-items-center">
        <Logo folder={folder} name={tile.name} alt="" size="lg" />
      </span>
    );
  }
  return (
    <span aria-hidden="true" className={tileMarkClasses}>
      {tile.kind === "network" ? <Signal /> : initialsOf(tile.name)}
    </span>
  );
}

/**
 * A strip of tiles (mockup: the category row): the brands and carriers with the most services, then the whole catalog.
 * Each tile opens the catalog filtered by it. Scrolls sideways on small screens.
 */
export function CatalogTiles({ tiles, all, label }: { tiles: CatalogTile[]; all: { name: string; count: string }; label: string }) {
  const services = sitePath("/services");
  return (
    // `min-w-0`: as a grid item the strip must scroll inside the page, not widen it. `reveal`: it fades and rises in as
    // it scrolls into view on screens where it starts below the fold (globals.css).
    <nav aria-label={label} className="reveal min-w-0">
      <ul className="-mx-gutter -my-1 flex gap-3 overflow-x-auto px-gutter py-1 lg:mx-0 lg:overflow-visible lg:px-0">
        {tiles.map((tile) => (
          <li key={`${tile.kind}:${tile.name}`} className="min-w-[8.5rem] flex-1 lg:min-w-0">
            <Link href={`${services}?${tile.kind}=${encodeURIComponent(tile.name)}`} className={tileClasses}>
              <TileMark tile={tile} />
              <span dir="auto" className="max-w-full truncate text-small font-bold text-ink">
                {tile.name}
              </span>
              <span className="num text-caption text-ink-subtle">{tile.count}</span>
            </Link>
          </li>
        ))}
        <li className="min-w-[8.5rem] flex-1 lg:min-w-0">
          <Link href={services} className={tileClasses}>
            <span aria-hidden="true" className={tileMarkClasses}>
              <LayoutGrid />
            </span>
            <span className="max-w-full truncate text-small font-bold text-ink">{all.name}</span>
            <span className="num text-caption text-ink-subtle">{all.count}</span>
          </Link>
        </li>
      </ul>
    </nav>
  );
}

/** The strip of CatalogTiles while the catalog loads (same height). */
export function CatalogTilesSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div aria-hidden="true" className="-mx-gutter flex min-w-0 gap-3 overflow-hidden px-gutter lg:mx-0 lg:px-0">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={cn(tileClasses, "min-w-[8.5rem] flex-1 lg:min-w-0")}>
          <Skeleton className="mb-1.5 size-9 rounded-full" />
          <div className="text-small">
            <Skeleton className="h-[1lh] w-16" />
          </div>
          <div className="text-caption">
            <Skeleton className="h-[1lh] w-12" />
          </div>
        </div>
      ))}
    </div>
  );
}
