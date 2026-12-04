// The "Top Categories" card of the home hero (from xl up, left of the banner): a dark header, one row per category (a mark, its
// name, a chevron) and "View all categories" at the bottom. The rows are the categories with the most services
// (categories-view.ts); each opens the catalog filtered by it. From xl the card is as tall as the banner column and its rows
// share the height (never taller than `max-h-16`, so a short list does not stretch). Hidden below xl: the header menu lists them.
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, ChevronRight, LayoutGrid } from "lucide-react";
import { categoryHref } from "@/components/layout/category-menu";
import { Logo, serviceTypeIcons, serviceTypeTiles } from "@/components/store/service-art";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { StoreCategory } from "@/lib/api/types";
import type { StoreMessages } from "@/lib/i18n/messages/store";
import { sitePath } from "@/lib/site-path";
import { TOP_CATEGORIES, categoryMark } from "./categories-view";

type CategoriesMessages = StoreMessages["home"]["categories"];

const HEADER = "surface-inverse flex h-11 shrink-0 items-center gap-2.5 px-4 text-small font-bold [&_svg]:size-4";
const ROW = "min-h-11 border-t border-line first:border-t-0 xl:max-h-16 xl:flex-1";
const ROW_LINK = "flex h-full min-h-11 items-center gap-3 px-3.5 text-small font-medium text-ink transition-colors hover:bg-surface-muted -outline-offset-2";
const LAST_ROW = "mt-auto flex h-11 shrink-0 items-center border-t border-line px-3.5";

/** The grid column of the card and of its skeleton: out of the layout below xl, 14rem wide from xl with the gap to the banner as its end margin. */
function Column({ children }: { children: ReactNode }) {
  return <div className="hidden xl:col-start-1 xl:flex xl:w-56 xl:me-3">{children}</div>;
}

/** The mark of a row: the logo the name contains, else the icon of the category's service type on a tile in the type's hue. */
function Mark({ category }: { category: StoreCategory }) {
  const mark = categoryMark(category);
  if (mark.kind === "logo") {
    return (
      <span className="grid size-7 shrink-0 place-items-center">
        <Logo folder={mark.folder} name={mark.name} alt="" size="mark" />
      </span>
    );
  }
  const Icon = serviceTypeIcons[mark.type];
  return (
    <span aria-hidden="true" className={`grid size-7 shrink-0 place-items-center rounded-control [&_svg]:size-4 ${serviceTypeTiles[mark.type]}`}>
      <Icon />
    </span>
  );
}

/** `categories` are already the rows to show (`topCategories`); nothing is drawn, not even the column, when there are none. */
export function TopCategories({ categories, t }: { categories: StoreCategory[]; t: CategoriesMessages }) {
  if (categories.length === 0) return null;
  return (
    <Column>
      <Card as="section" aria-labelledby="home-top-categories" className="flex-1 overflow-hidden">
        <div className={HEADER}>
          <LayoutGrid aria-hidden="true" />
          <h2 id="home-top-categories">{t.title}</h2>
        </div>
        <ul className="flex flex-1 flex-col">
          {categories.map((category) => (
            <li key={category.id} className={ROW}>
              <Link href={categoryHref(category)} className={ROW_LINK}>
                <Mark category={category} />
                <span className="min-w-0 flex-1 truncate">
                  <bdi>{category.name}</bdi>
                </span>
                <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-ink-subtle" />
              </Link>
            </li>
          ))}
        </ul>
        <Link href={sitePath("/services")} className={`${LAST_ROW} gap-1.5 text-small font-semibold text-accent-ink transition-colors hover:bg-surface-muted -outline-offset-2`}>
          {t.viewAll}
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </Card>
    </Column>
  );
}

/** The card while the categories load: its header, nine rows and the last row, so the column keeps its size. */
export function TopCategoriesSkeleton() {
  return (
    <Column>
      <Card aria-hidden="true" className="flex-1 overflow-hidden">
        <div className={HEADER}>
          <Skeleton className="h-4 w-28 bg-inverse-raised" />
        </div>
        <div className="flex flex-1 flex-col">
          {Array.from({ length: TOP_CATEGORIES }, (_, i) => (
            <div key={i} className={`flex items-center gap-3 px-3.5 ${ROW}`}>
              <Skeleton className="size-7 shrink-0 rounded-control" />
              <Skeleton className="h-3.5 w-24" />
            </div>
          ))}
        </div>
        <div className={LAST_ROW}>
          <Skeleton className="h-3.5 w-32" />
        </div>
      </Card>
    </Column>
  );
}
