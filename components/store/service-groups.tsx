// The rows of the services page in their two shapes (decision 020). Server-compatible; no state.
// GroupedRows: the default order. The page's rows come from the API in the order of the groups, so each run of rows with one category
// is a group panel (lib/catalog-groups.ts): a Card with a tinted header bar (the group's name as an `h2`, the group's service type as
// the small outlined tag, and at the end "View group", a link to that group alone) and the rows as a list with a hairline between
// them. A group that crosses a page boundary has a header on each page. FlatRows: an explicit sort or a text search. One panel, no
// group headers, each row with its group's name as a caption under the title.
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { TypeBadge } from "@/components/merchant/type-badge";
import { Card } from "@/components/ui/card";
import type { StoreCategory, StoreServiceCard } from "@/lib/api/types";
import { groupByCategory } from "@/lib/catalog-groups";
import { fmt } from "@/lib/i18n/define";
import type { CommonMessages } from "@/lib/i18n/messages/common";
import type { ServiceCardLabels } from "./service-card";
import { ServiceRow } from "./service-row";

type RowsProps = {
  rows: readonly StoreServiceCard[];
  /** Display decimals of the visitor's currency. */
  decimals: number;
  labels: ServiceCardLabels;
};

export type GroupedRowsProps = RowsProps & {
  /** The API's categories: a group's type is its category's (else its first service's). */
  categories: readonly StoreCategory[];
  /** For the type tag of a group. */
  common: CommonMessages;
  /** The words of the link to one group: `link` ("View group") and `label` ("View group: {name}"), its accessible name. */
  viewGroup: { link: string; label: string };
  /** The link to one group alone, or null when the list is already narrowed to it (no link then). */
  groupHref: (category: { id: number; slug: string }) => string | null;
};

/** The rows under their groups: one panel per group, in the order the rows come. */
export function GroupedRows({ rows, decimals, labels, categories, common, viewGroup, groupHref }: GroupedRowsProps) {
  const groups = groupByCategory(rows);
  return (
    <div className="grid gap-5">
      {groups.map((group, position) => {
        const { category } = group;
        // The place of the group's first row in the page: the rows count on from one group to the next (prefetch, `index`).
        const first = groups.slice(0, position).reduce((count, earlier) => count + earlier.rows.length, 0);
        const href = groupHref(category);
        const type = categories.find((entry) => entry.id === category.id)?.type ?? group.rows[0].type;
        return (
          // The group's place in the page is part of the key: a run the API's order broke shows its group twice.
          <Card key={`${category.id}:${position}`} as="section" aria-label={category.name} className="overflow-hidden">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-surface-muted px-4 py-3 md:px-5">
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
            <ul className="divide-y divide-line">
              {group.rows.map((service, at) => (
                <ServiceRow key={service.id} service={service} decimals={decimals} labels={labels} index={first + at} />
              ))}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}

/** The rows in one panel, in the order they come, each with its group's name under the title. `heading` names the list for assistive technology. */
export function FlatRows({ rows, decimals, labels, heading }: RowsProps & { heading: string }) {
  return (
    <Card className="overflow-hidden">
      <h2 className="sr-only">{heading}</h2>
      <ul className="divide-y divide-line">
        {rows.map((service, index) => (
          <ServiceRow key={service.id} service={service} decimals={decimals} labels={labels} index={index} showGroup />
        ))}
      </ul>
    </Card>
  );
}
