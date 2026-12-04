// The services of the services page as the server draws them (decisions 020, 021 and 022): the cards and the group headers of one
// batch of the list, ready for the feed to place (service-feed-view.tsx `FeedSections`). Server-compatible; no state.
// Group order (the default): the page's rows come from the API in the order of the groups, so each run of rows with one category is
// a group (lib/catalog-groups.ts): its header bar (the group's name as an `h2`, the group's service type as the small outlined tag,
// and at the end "View group", a link to that group alone) and its services as the full service cards (service-card.tsx
// `ServiceCard`), the card of the home page's sections. Flat view (an explicit sort or a text search): one section with no group
// header, each card with its group's name above the title.
// One service is one card, never a line of a list: the owner saw the rows of decision 020 and asked for the cards back (decision 021).
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { TypeBadge } from "@/components/merchant/type-badge";
import type { ServiceType, StoreCategory, StoreServiceCard } from "@/lib/api/types";
import { groupByCategory } from "@/lib/catalog-groups";
import { fmt } from "@/lib/i18n/define";
import type { CommonMessages } from "@/lib/i18n/messages/common";
import { PREFETCH_CARDS, ServiceCard, type ServiceCardLabels } from "./service-card";
import type { FeedSection } from "./service-feed-model";
import { GROUP_HEADER } from "./service-feed-view";

export type GroupHeaderProps = {
  name: string;
  type: ServiceType;
  /** For the type tag. */
  common: CommonMessages;
  /** The words of the link to the group alone: `link` ("View group") and `label` ("View group: {name}"), its accessible name. */
  viewGroup: { link: string; label: string };
  /** The link to the group alone, or null when the list is already narrowed to it (no link then). */
  href: string | null;
};

/** The header bar of a group: its name, its service type and the way to that group alone. */
export function GroupHeader({ name, type, common, viewGroup, href }: GroupHeaderProps) {
  return (
    <div className={GROUP_HEADER}>
      <h2 className="flex min-w-0 items-center gap-2 text-subheading font-bold text-ink">
        {/* The accent bar of a section title (decision 018): the groups of the page read as one coloured system. */}
        <span aria-hidden="true" className="h-[0.73em] w-1 shrink-0 rounded-full bg-accent" />
        <bdi className="min-w-0">{name}</bdi>
      </h2>
      <TypeBadge type={type} t={common} />
      {href ? (
        <Link
          href={href}
          aria-label={fmt(viewGroup.label, { name })}
          className="touch-target ms-auto inline-flex items-center gap-1.5 rounded-badge text-small font-semibold text-accent-ink underline underline-offset-4"
        >
          {viewGroup.link}
          <ArrowRight aria-hidden="true" className="size-3.5" />
        </Link>
      ) : null}
    </div>
  );
}

export type FeedSectionsInput = {
  rows: readonly StoreServiceCard[];
  /** True for the group order, false for the flat view. */
  grouped: boolean;
  /** Display decimals of the visitor's currency. */
  decimals: number;
  labels: ServiceCardLabels;
  /**
   * The batch the page itself opens with: its first cards prefetch their page's and quick view's content, and with `priority` its
   * first card's art is the page's main image (preload). A batch that arrives by scrolling does neither.
   */
  first?: boolean;
  priority?: boolean;
  /** The API's categories: a group's type is its category's (else its first service's). */
  categories: readonly StoreCategory[];
  common: CommonMessages;
  viewGroup: GroupHeaderProps["viewGroup"];
  /** The link to one group alone, or null when the list is already narrowed to it. */
  groupHref: (category: { id: number; slug: string }) => string | null;
  /** Names the flat list for assistive technology (it has no visible heading). */
  heading: string;
};

/** One batch of rows as the feed's sections: a group per run of rows with its header, or the one flat section. */
export function feedSections(input: FeedSectionsInput): FeedSection[] {
  const { rows, grouped, decimals, labels, first = false, priority = false, categories, common, viewGroup, groupHref, heading } = input;
  // The card's place in the batch counts on from one group to the next; past the first batch no card prefetches its content.
  const card = (service: StoreServiceCard, at: number) => ({
    id: service.id,
    node: (
      <ServiceCard
        service={service}
        decimals={decimals}
        labels={labels}
        index={first ? at : PREFETCH_CARDS + at}
        priority={first && priority && at === 0}
        showGroup={!grouped}
      />
    ),
  });
  if (rows.length === 0) return [];
  if (!grouped) {
    return [{ id: null, name: null, header: <h2 className="sr-only">{heading}</h2>, cards: rows.map(card) }];
  }
  let at = 0;
  return groupByCategory(rows).map((group) => {
    const { category } = group;
    const type = categories.find((entry) => entry.id === category.id)?.type ?? group.rows[0].type;
    return {
      id: category.id,
      name: category.name,
      header: <GroupHeader name={category.name} type={type} common={common} viewGroup={viewGroup} href={groupHref(category)} />,
      cards: group.rows.map((service) => card(service, at++)),
    };
  });
}
