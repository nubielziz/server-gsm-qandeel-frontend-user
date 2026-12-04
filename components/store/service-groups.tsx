// The services of the services page in their two shapes (decisions 020 and 021). Server-compatible; no state.
// GroupedServices: the default order. The page's rows come from the API in the order of the groups, so each run of rows with one
// category is a group (lib/catalog-groups.ts): a header bar across the page (the group's name as an `h2`, the group's service type as
// the small outlined tag, and at the end "View group", a link to that group alone) and under it the group's services as a grid of the
// full service cards (service-card.tsx `ServiceCard`), the card of the home page's sections. A group that crosses a page boundary has
// a header on each page. FlatServices: an explicit sort or a text search. One grid, no group headers, each card with its group's name
// above the title.
// One service is one card, never a line of a list: the owner saw the rows of decision 020 and asked for the cards back (decision 021).
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { TypeBadge } from "@/components/merchant/type-badge";
import type { StoreCategory, StoreServiceCard } from "@/lib/api/types";
import { groupByCategory } from "@/lib/catalog-groups";
import { fmt } from "@/lib/i18n/define";
import type { CommonMessages } from "@/lib/i18n/messages/common";
import { ServiceCard, type ServiceCardLabels } from "./service-card";

/**
 * The cards' grid: one a row on a phone, two from `sm`, three from `lg`, four from `xl` (the page is the wide container, so a card
 * keeps about the width it has on the home page). `reveal-grid`: cards below the fold fade and rise in as they scroll into view
 * (globals.css "Scroll reveals"; its steps count the columns of a four-column row). The grid stretches the cards of a row to one height.
 */
export const SERVICE_GRID = "reveal-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";

/** The header bar of a group and of its skeleton: a tinted, bordered bar as wide as the page, the "roof" the group's cards sit under. */
export const GROUP_HEADER =
  "flex flex-wrap items-center gap-x-3 gap-y-1 rounded-card border border-line bg-surface-muted px-4 py-3 md:px-5";

type ServicesProps = {
  rows: readonly StoreServiceCard[];
  /** Display decimals of the visitor's currency. */
  decimals: number;
  labels: ServiceCardLabels;
  /** The first card's art is the page's main image (preload): for the first page of a list. */
  priority?: boolean;
};

export type GroupedServicesProps = ServicesProps & {
  /** The API's categories: a group's type is its category's (else its first service's). */
  categories: readonly StoreCategory[];
  /** For the type tag of a group. */
  common: CommonMessages;
  /** The words of the link to one group: `link` ("View group") and `label` ("View group: {name}"), its accessible name. */
  viewGroup: { link: string; label: string };
  /** The link to one group alone, or null when the list is already narrowed to it (no link then). */
  groupHref: (category: { id: number; slug: string }) => string | null;
};

/** The services under their groups: one header and one grid of cards per group, in the order the rows come. */
export function GroupedServices({ rows, decimals, labels, priority, categories, common, viewGroup, groupHref }: GroupedServicesProps) {
  const groups = groupByCategory(rows);
  return (
    <div className="grid gap-8">
      {groups.map((group, position) => {
        const { category } = group;
        // The place of the group's first card in the page: the cards count on from one group to the next (prefetch, `index`).
        const first = groups.slice(0, position).reduce((count, earlier) => count + earlier.rows.length, 0);
        const href = groupHref(category);
        const type = categories.find((entry) => entry.id === category.id)?.type ?? group.rows[0].type;
        return (
          // The group's place in the page is part of the key: a run the API's order broke shows its group twice.
          <section key={`${category.id}:${position}`} aria-label={category.name} className="grid min-w-0 gap-4">
            <div className={GROUP_HEADER}>
              <h2 className="flex min-w-0 items-center gap-2 text-subheading font-bold text-ink">
                {/* The accent bar of a section title (decision 018): the groups of the page read as one coloured system. */}
                <span aria-hidden="true" className="h-[0.73em] w-1 shrink-0 rounded-full bg-accent" />
                <bdi className="min-w-0">{category.name}</bdi>
              </h2>
              <TypeBadge type={type} t={common} />
              {href ? (
                <Link
                  href={href}
                  aria-label={fmt(viewGroup.label, { name: category.name })}
                  className="touch-target ms-auto inline-flex items-center gap-1.5 rounded-badge text-small font-semibold text-accent-ink underline underline-offset-4"
                >
                  {viewGroup.link}
                  <ArrowRight aria-hidden="true" className="size-3.5" />
                </Link>
              ) : null}
            </div>
            <div className={SERVICE_GRID}>
              {group.rows.map((service, at) => (
                <ServiceCard
                  key={service.id}
                  service={service}
                  decimals={decimals}
                  labels={labels}
                  index={first + at}
                  priority={priority && first + at === 0}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** The services in one grid, in the order they come, each card with its group's name above the title. `heading` names the list for assistive technology. */
export function FlatServices({ rows, decimals, labels, priority, heading }: ServicesProps & { heading: string }) {
  return (
    <div className="grid min-w-0">
      <h2 className="sr-only">{heading}</h2>
      <div className={SERVICE_GRID}>
        {rows.map((service, index) => (
          <ServiceCard
            key={service.id}
            service={service}
            decimals={decimals}
            labels={labels}
            index={index}
            priority={priority && index === 0}
            showGroup
          />
        ))}
      </div>
    </div>
  );
}
