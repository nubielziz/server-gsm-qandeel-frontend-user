// The services page in group order (decision 020): one panel per group. The API sends the rows of a page already in the order of
// the groups (`_sort=group`, lib/catalog-facets.ts `sortQuery`), so a group is a run of neighbours with the same category, and a
// group that crosses a page boundary continues on the next page under its own header. Pure: safe anywhere, unit-tested.
import type { StoreServiceCard } from "@/lib/api/types";

/** The part of a row's category the panels need (`StoreServiceCard["category"]`). */
export type RowCategory = StoreServiceCard["category"];

/** One run of rows that share a category: a group panel. */
export type ServiceGroup<T extends { category: RowCategory }> = {
  category: RowCategory;
  rows: T[];
};

/**
 * The rows cut into groups: a new group starts whenever the row's `category.id` differs from the row before. It never merges
 * two runs of one category (a page the API did not sort by group would show the same group twice, which is why the page draws
 * the grouped view only when the API took the sort), and it keeps every row, in order.
 */
export function groupByCategory<T extends { category: RowCategory }>(rows: readonly T[]): ServiceGroup<T>[] {
  const groups: ServiceGroup<T>[] = [];
  for (const row of rows) {
    const last = groups.at(-1);
    if (last && last.category.id === row.category.id) last.rows.push(row);
    else groups.push({ category: row.category, rows: [row] });
  }
  return groups;
}
