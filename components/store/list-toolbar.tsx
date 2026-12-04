"use client";
// The search box and the Categories menu above the service list (decision 020): one GET form, so it works without JavaScript (the
// search button submits it, and the menu's hidden select carries the chosen category). With JavaScript a search is a soft navigation,
// and choosing a category goes to the page at once: `?category=<slug>` replaces every `category` of the URL, "All categories" removes
// it, the text of the search box and the other filters ride along, the page number starts again at 1 and empty values stay out of the
// URL. The filters and the sort a link carries (stock, type, brand, carrier, country, price, sort) have no control: they ride along as
// hidden fields. Give it a `key` made of the current values: a new URL then shows them (the fields are uncontrolled).
import { useRef, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Search } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { SearchSelect, type SearchSelectOption } from "@/components/ui/search-select";

export type ListToolbarLabels = {
  search: string;
  searchPlaceholder: string;
  searchSubmit: string;
  /** The menu's name (its label is hidden: the button says the chosen category). */
  category: string;
  /** The search box of the menu's panel. */
  searchCategories: string;
  /** What the panel says when the search finds nothing. */
  noCategory: string;
};

export type ListToolbarProps = {
  /** The language-prefixed path of the page that shows the list. */
  action: string;
  q: string;
  /** The menu's choice: a category's slug, or "" for all categories. */
  category: string;
  /** "All categories" first (value ""), then every group the shop lists. */
  options: SearchSelectOption[];
  /** The filters and the sort to keep (stock, type, brand, carrier, country, price, sort), and the categories the menu cannot show (several), as name/value pairs (names may repeat). */
  keep: [string, string][];
  labels: ListToolbarLabels;
};

/**
 * The query string of the toolbar's form: every field with text, in order. A `category` of the menu replaces every `category` of the
 * form (the menu's own field and the hidden ones of an old link with several); without one the form's are kept.
 */
export function toolbarQuery(fields: Iterable<[string, FormDataEntryValue]>, category?: string): string {
  const params = new URLSearchParams();
  for (const [key, value] of fields) {
    if (category !== undefined && key === "category") continue;
    const text = typeof value === "string" ? value.trim() : "";
    if (text) params.append(key, text);
  }
  if (category) params.append("category", category);
  return params.toString();
}

/** Search on the first row with the Categories menu to its right; on a phone the menu sits under the search box at full width. */
export function ListToolbar({ action, q, category, options, keep, labels }: ListToolbarProps) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);

  function go(chosen?: string) {
    if (!form.current) return;
    const query = toolbarQuery(new FormData(form.current), chosen);
    router.push(`${action}${query ? `?${query}` : ""}`);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    go();
  }

  return (
    <form
      ref={form}
      action={action}
      method="get"
      role="search"
      onSubmit={onSubmit}
      className="flex w-full min-w-0 flex-wrap items-center gap-x-4 gap-y-3"
    >
      {keep.map(([name, value]) => (
        <input key={`${name}\u0000${value}`} type="hidden" name={name} value={value} />
      ))}
      <Input
        type="search"
        name="q"
        label={labels.search}
        labelHidden
        defaultValue={q}
        placeholder={labels.searchPlaceholder}
        autoComplete="off"
        enterKeyHint="search"
        maxLength={100}
        leading={<Search aria-hidden="true" />}
        trailing={
          <IconButton type="submit" size="sm" label={labels.searchSubmit}>
            <ArrowRight aria-hidden="true" />
          </IconButton>
        }
        fieldClassName="min-w-0 flex-[1_1_16rem]"
      />
      <SearchSelect
        name="category"
        label={labels.category}
        labelHidden
        options={options}
        defaultValue={category}
        onChange={go}
        searchPlaceholder={labels.searchCategories}
        noMatch={labels.noCategory}
        fieldClassName="min-w-0 max-sm:basis-full sm:w-72 sm:shrink-0"
      />
    </form>
  );
}
