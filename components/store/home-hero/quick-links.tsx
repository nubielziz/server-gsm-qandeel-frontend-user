// The "Quick Links" card under the welcome card: Best Sellers, New Arrivals, Best Prices and All Services, each a catalog sort
// (`/services?sort=`, lib/catalog-facets.ts) or the whole catalog. A soft icon tile, a title and a caption per row, a chevron
// at the end. From lg the rows share the column's remaining height equally; below it they sit in a 2 x 2 grid. Static.
import Link from "next/link";
import { BadgeDollarSign, ChevronRight, Flame, Library, Sparkles, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { ListSort } from "@/lib/catalog-facets";
import type { StoreMessages } from "@/lib/i18n/messages/store";
import { sitePath } from "@/lib/site-path";

type QuickLinksMessages = StoreMessages["home"]["quickLinks"];

type QuickLink = { key: Exclude<keyof QuickLinksMessages, "title">; icon: LucideIcon; sort?: ListSort };

const LINKS: QuickLink[] = [
  { key: "bestSellers", icon: Flame, sort: "popular" },
  { key: "newArrivals", icon: Sparkles, sort: "newest" },
  { key: "bestPrices", icon: BadgeDollarSign, sort: "price_asc" },
  { key: "allServices", icon: Library },
];

/** The catalog, in a sort when the row names one. */
export function quickLinkHref(sort?: ListSort): string {
  const services = sitePath("/services");
  return sort ? `${services}?sort=${sort}` : services;
}

export function QuickLinks({ t }: { t: QuickLinksMessages }) {
  return (
    <Card as="section" aria-labelledby="home-quick-links" className="overflow-hidden lg:flex-1">
      <h2 id="home-quick-links" className="flex h-11 shrink-0 items-center border-b border-line px-4 text-small font-bold text-ink">
        {t.title}
      </h2>
      {/* The rows sit on the line colour with a 1px gap, like the action bar's cells. */}
      <ul className="grid grid-cols-2 gap-px bg-line lg:flex-1 lg:grid-cols-1 lg:grid-rows-[repeat(4,minmax(3.5rem,1fr))]">
        {LINKS.map(({ key, icon: Icon, sort }) => (
          <li key={key} className="bg-surface">
            <Link
              href={quickLinkHref(sort)}
              // The whole catalog's first page comes with the prefetch, so it shows at once on the click (plan P3.1).
              prefetch={sort ? undefined : true}
              className="flex h-full min-h-14 items-center gap-2.5 px-3 py-2.5 transition-colors hover:bg-surface-muted -outline-offset-2 max-sm:flex-col max-sm:items-start max-sm:gap-2"
            >
              <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-control bg-surface-sunken text-ink [&_svg]:size-4">
                <Icon />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-small font-bold text-ink">{t[key].title}</span>
                <span className="block text-caption text-ink-subtle">{t[key].text}</span>
              </span>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-ink-subtle max-lg:hidden" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
