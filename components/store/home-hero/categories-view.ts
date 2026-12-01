// Which categories the home hero lists and what marks each row. Pure apart from the logo files it looks up (server only, like
// `logoFile`); unit-tested (categories-view.test.ts). The card is top-categories.tsx.
import { logoFile, type LogoFolder } from "@/components/store/service-art";
import type { ServiceType, StoreCategory } from "@/lib/api/types";

/** Rows of the "Top Categories" card. */
export const TOP_CATEGORIES = 9;

/** The categories with the most services first (ties by name, then id), at most `limit`. The input is left as it is. */
export function topCategories(categories: readonly StoreCategory[], limit = TOP_CATEGORIES): StoreCategory[] {
  return [...categories]
    .sort((a, b) => b.serviceCount - a.serviceCount || a.name.localeCompare(b.name) || a.id - b.id)
    .slice(0, limit);
}

/** The mark of a row: a brand or carrier logo, else the icon of the category's service type. */
export type CategoryMark = { kind: "logo"; folder: LogoFolder; name: string } | { kind: "icon"; type: ServiceType };

/**
 * The logo a category name contains: from each word on, the words after it are looked up like a brand name (the whole rest,
 * then its first words, `logoFile`), brands before carriers. A word of digits only never starts a match ("3 Months" is not
 * the carrier Three).
 */
function containedLogo(name: string): { folder: LogoFolder; name: string } | null {
  const words = name.split(/\s+/).filter(Boolean);
  for (let i = 0; i < words.length; i++) {
    if (/^\d+$/.test(words[i])) continue;
    const rest = words.slice(i).join(" ");
    for (const folder of ["brands", "carriers"] as const) {
      if (logoFile(folder, rest)) return { folder, name: rest };
    }
  }
  return null;
}

export function categoryMark(category: Pick<StoreCategory, "name" | "type">): CategoryMark {
  const logo = containedLogo(category.name);
  return logo ? { kind: "logo", ...logo } : { kind: "icon", type: category.type };
}
