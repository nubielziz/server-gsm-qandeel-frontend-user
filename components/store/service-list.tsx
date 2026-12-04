// The services page's list (`/services`, decision 020): a search box with a Categories menu to its right, the chips of the filters
// that are active, the count line, then the services and the page links, across the full width of the page. There is no filter
// sidebar, no phone drawer and no sort control. The other filters and the sort still work, from the URL only (the header's type links,
// the home page's best-seller and new-arrival links, the brand tiles), and each shows as a chip that removes it (the sort too:
// "Sorted by: Best sellers").
// In the default order (no text search, no sort named) the services come under their groups: one bordered section per group, its
// header bar on top (the group's name, its service type and a link to that group alone) and under it the group's services as a grid
// of cards (service-groups.tsx, decisions 021 and 022). An explicit sort or a text search shows one grid with no group headers, each
// card with its group's name above the title. A service is the full card of service-card.tsx.
// The list is a feed (decision 022, service-feed.tsx): the page arrives with the first 24 services, and the next 24 are added each
// time the visitor scrolls near the end of the cards on show. One batch is one `?page=` of the list, so the page links the server's
// HTML has under the list reach the same services (a crawler follows them), and each page can still be shared. The rows and their
// total come from the API, which filters, sorts and pages (lib/catalog.ts `catalogList`).
// Its state is the page URL (`?category=4-carrier-unlock&stock=1&type=imei&brand=Apple&brand=Samsung&max=20&sort=popular&page=2`):
// it works without JavaScript and can be shared. It reads `searchParams` and the currency cookie, so render it inside <Suspense>.
// Availability is only ever "in stock" or not: no stock level exists anywhere.
// A list with a text search is a search-engine page (feature 29, lib/catalog.ts `searchList`): rows and per-category counts from
// `GET /store/v1/search`, "Best match" as the default sort, "Did you mean …?", an empty state with popular searches, a quiet note
// while the database answers instead of the engine (counts hidden then), and a note when a price sort covers only the best 1000 matches.
import Link from "next/link";
import { Info, PackageSearch } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination, pageHref } from "@/components/ui/pagination";
import type { SearchSelectOption } from "@/components/ui/search-select";
import { Skeleton } from "@/components/ui/skeleton";
import { SEARCH_MAX_PAGE } from "@/lib/api/store-query";
import type { ServiceType } from "@/lib/api/types";
import { catalogList } from "@/lib/catalog";
import {
  FACET_KEYS,
  SERVICE_TYPES,
  cleanText,
  defaultSort,
  menuCategories,
  parseSort,
  searchesEngine,
  type FacetKey,
  type ListInput,
  type ListSort,
} from "@/lib/catalog-facets";
import { countryName } from "@/lib/countries";
import { getCurrency } from "@/lib/currency";
import { formatMoney, formatNumber } from "@/lib/format";
import { fmt, plural } from "@/lib/i18n/define";
import { common } from "@/lib/i18n/messages/common";
import { search as searchMessages } from "@/lib/i18n/messages/search";
import { store } from "@/lib/i18n/messages/store";
import { resultsHref } from "@/lib/search/options";
import { popularSearches } from "@/lib/search/popular";
import { sitePath } from "@/lib/site-path";
import { ActiveFilters, type FilterChip } from "./active-filters";
import { serviceCardLabels } from "./card-labels";
import { ListToolbar } from "./list-toolbar";
import { allParams, firstParam, intParam, type SearchParams } from "./search-params";
import { ServiceGridSkeleton } from "./service-card";
import { ServiceFeed } from "./service-feed";
import { FEED_BATCH, type FeedBatch, type FeedQuery } from "./service-feed-model";
import { GROUP_HEADER, GROUP_PANEL, GROUP_STACK, SERVICE_GRID } from "./service-feed-view";
import { feedSections } from "./service-groups";

/** Services on a page of the list, and in one batch of the feed (far under the API's largest page, 100). */
export const LIST_PAGE_SIZE = FEED_BATCH;
/** Services on a page of a text search (under the search route's largest page, 48). */
export const SEARCH_PAGE_SIZE = FEED_BATCH;

/** The list's query parameters, as its links keep them (empty ones are left out). */
export type ListState = Record<"q" | "min" | "max" | "sort" | "stock", string | undefined> & Record<FacetKey | "category", string[]>;

/** The URL as a filter request. Text goes through `cleanText`: the API answers 500 to a NUL byte, and the page must not break on a crafted link. */
function readInput(params: SearchParams): ListInput {
  const texts = (value: string | string[] | undefined, max?: number, limit?: number) => allParams(value, max, limit).map(cleanText).filter(Boolean);
  return {
    q: cleanText(firstParam(params.q)),
    category: texts(params.category, 60, 12),
    inStock: firstParam(params.stock) === "1",
    type: allParams(params.type, 10).filter((value): value is ServiceType => (SERVICE_TYPES as readonly string[]).includes(value)),
    brand: texts(params.brand),
    network: texts(params.network),
    country: texts(params.country, 2).map((code) => code.toUpperCase()),
    min: intParam(params.min),
    max: intParam(params.max),
  };
}

/** Reads the URL and the API and prepares everything the list shows (`list.catalogSize` is 0 for an empty catalog). */
export async function loadServiceList(searchParams: Promise<SearchParams>) {
  const params = await searchParams;
  const currency = await getCurrency();
  const t = store;
  const c = common;
  const s = searchMessages;
  const input = readInput(params);
  // A text search is answered by the search engine: "Best match" is its default sort and the group order goes.
  const searching = searchesEngine(input.q);
  const sort: ListSort = parseSort(firstParam(params.sort), searching);
  const perPage = searching ? SEARCH_PAGE_SIZE : LIST_PAGE_SIZE;
  const list = await catalogList(currency.code, input, sort, Number(firstParam(params.page, 12)) || 1, perPage);
  const { filter } = list;
  // Nothing matched a search: offer the popular searches (a cached shared read; [] when it cannot be read).
  const popular = list.search && list.total === 0 ? await popularSearches() : [];

  const state: ListState = {
    q: filter.q || undefined,
    category: list.categoryEntries.map((entry) => entry.value),
    stock: filter.inStock ? "1" : undefined,
    type: filter.type,
    brand: filter.brand,
    network: filter.network,
    country: filter.country,
    min: filter.min === null ? undefined : String(filter.min),
    max: filter.max === null ? undefined : String(filter.max),
    sort: sort === defaultSort(searching) ? undefined : sort,
  };
  const base = sitePath("/services");
  const href = (change: Partial<ListState>) => pageHref(base, { ...state, ...change }, 1);
  // Isolated left-to-right (LRI … PDI) inside the chip's sentence, so "15 US$" keeps its order.
  const money = (n: number) => `⁦${formatMoney(String(n), currency.code, 0)}⁩`;
  const label = (key: FacetKey, value: string) =>
    key === "type" ? (c.serviceType[value as ServiceType] ?? value) : key === "country" ? countryName(value) : value;

  // One chip per active value: its link leaves out only that value.
  const chips: FilterChip[] = [];
  const chip = (key: string, text: string, change: Partial<ListState>) =>
    // The direction marks of the price are for the eye only: the link's name leaves them out.
    chips.push({ key, label: text, removeLabel: fmt(t.catalog.removeFilter, { label: text.replace(/[⁦-⁩]/g, "") }), href: href(change) });
  if (filter.q) chip("q", fmt(t.catalog.queryChip, { query: filter.q }), { q: undefined });
  // A category the API does not list is not applied, but its chip stays so the visitor can remove the outdated link.
  for (const entry of list.categoryEntries) {
    chip(`category:${entry.value}`, entry.label, { category: state.category.filter((value) => value !== entry.value) });
  }
  if (filter.inStock) chip("stock", t.catalog.inStockOnly, { stock: undefined });
  for (const key of FACET_KEYS) {
    for (const value of filter[key]) chip(`${key}:${value}`, label(key, value), { [key]: filter[key].filter((v) => v !== value) });
  }
  // The URL's own numbers: there is no price slider to span (decision 020), so a range is told as it was written.
  if (filter.min !== null || filter.max !== null) {
    const price =
      filter.min !== null && filter.max !== null
        ? fmt(t.catalog.priceChip, { from: money(filter.min), to: money(filter.max) })
        : filter.min !== null
          ? fmt(t.catalog.priceFrom, { from: money(filter.min) })
          : fmt(t.catalog.priceUpTo, { to: money(filter.max ?? 0) });
    chip("price", price, { min: undefined, max: undefined });
  }
  // A sort a link names (the default of the page has no chip: nothing to remove).
  const sortNames: Record<ListSort, string> = {
    group: t.catalog.sortGroup,
    relevance: s.bestMatch,
    popular: t.catalog.sortPopular,
    newest: t.catalog.sortNewest,
    price_asc: t.catalog.sortPriceAsc,
    price_desc: t.catalog.sortPriceDesc,
    title: t.catalog.sortTitle,
  };
  if (state.sort) chip("sort", fmt(t.catalog.sortedBy, { sort: sortNames[sort] }), { sort: undefined });

  // The Categories menu: "All categories", then the groups the API lists (its order is the staff's order). A group with no service is
  // left out, and so is a group of another service type while the list is narrowed to types (the IMEI services page lists the IMEI
  // groups only, decision 024); the chosen group always stays. The numbers are how many services each holds, or how many matches in
  // a search; they are hidden while the database answers a search instead of the engine (it has no counts).
  const known = list.categoryEntries.filter((entry) => entry.known);
  const chosenIds = new Set(known.flatMap((entry) => (entry.id === null ? [] : [entry.id])));
  const options: SearchSelectOption[] = [
    { value: "", label: t.catalog.allCategories },
    ...menuCategories(list.categories, filter.type, chosenIds).map((category) => ({
      value: category.slug,
      label: category.name,
      hint: list.counts ? formatNumber(category.serviceCount) : undefined,
    })),
  ];
  // The menu names one category; an old link with several shows "All categories", and the form carries them as hidden fields.
  const menuValue = known.length === 1 ? known[0].value : "";

  return {
    t,
    c,
    s,
    currency,
    sort,
    perPage,
    list,
    state,
    base,
    chips,
    options,
    menuValue,
    popular,
    /** The link to one group alone (the filters and the search stay), or null while the list is already narrowed to that group. */
    groupHref: ({ id, slug }: { id: number; slug: string }) => (filter.category.length === 1 && filter.category[0] === id ? null : href({ category: [slug] })),
    /** What the search form carries besides its text and the menu: the filters and the sort a link named (a category the API does not list is not carried). */
    keep: [
      ...(known.length > 1 ? known.map((entry): [string, string] => ["category", entry.value]) : []),
      ...(filter.inStock ? [["stock", "1"] as [string, string]] : []),
      ...FACET_KEYS.flatMap((key) => filter[key].map((value): [string, string] => [key, value])),
      ...(state.min ? [["min", state.min] as [string, string]] : []),
      ...(state.max ? [["max", state.max] as [string, string]] : []),
      ...(state.sort ? [["sort", state.sort] as [string, string]] : []),
    ],
  };
}

export type ServiceListData = Awaited<ReturnType<typeof loadServiceList>>;

/** Services the page links and the feed can reach: the search route serves 50 pages at most (the count still says the whole total). */
const pagingTotal = ({ list, perPage }: ServiceListData) => (list.search ? Math.min(list.total, SEARCH_MAX_PAGE * perPage) : list.total);

/**
 * The page of the list that `data` holds as one batch of the feed: its cards and group headers, and where the feed goes next.
 * `first` is the batch the page itself opens with (its first cards prefetch, and on page 1 the first card's art is preloaded);
 * a batch that arrives by scrolling (service-feed-load.tsx) is not.
 */
export function listBatch(data: ServiceListData, first: boolean): FeedBatch {
  const { t, c, currency, list, perPage, state, base, groupHref } = data;
  const pages = Math.max(1, Math.ceil(pagingTotal(data) / perPage));
  const nextPage = list.rows.length > 0 && list.page < pages ? list.page + 1 : null;
  return {
    grouped: list.grouped,
    sections: feedSections({
      rows: list.rows,
      grouped: list.grouped,
      decimals: currency.decimals,
      labels: serviceCardLabels(t, c),
      first,
      priority: list.page === 1,
      categories: list.categories,
      common: c,
      viewGroup: { link: t.catalog.viewGroup, label: t.catalog.viewGroupLabel },
      groupHref,
      heading: t.catalog.listHeading,
    }),
    page: list.page,
    from: list.rows.length > 0 ? (list.page - 1) * perPage + 1 : 0,
    total: list.total,
    nextPage,
    nextHref: nextPage === null ? null : pageHref(base, state, nextPage),
  };
}

/** The list's search parameters as the feed sends them back for its next batches: the values the links keep, none empty. */
function feedQuery(state: ListState): FeedQuery {
  const query: FeedQuery = {};
  for (const [key, value] of Object.entries(state)) {
    if (value !== undefined && value.length > 0) query[key] = value;
  }
  return query;
}

/** Toolbar (search and the Categories menu), chips, count, the feed of the services (under their groups or flat) or the empty state, page links. */
export function ServiceList({ data }: { data: ServiceListData }) {
  const { t, s, list, state, base, chips, options, menuValue, keep, perPage, popular } = data;
  const { search } = list;
  const count = (n: number) => plural(n, t.catalog.results, formatNumber(n));
  const clear = { label: t.catalog.clear, href: base };
  const start = (list.page - 1) * perPage;
  const query = feedQuery(state);
  const pages = <Pagination total={pagingTotal(data)} pageSize={perPage} page={list.page} basePath={base} searchParams={state} />;

  return (
    <div className="grid min-w-0 gap-4">
      <ListToolbar
        key={[state.q, menuValue, ...keep.flat()].join("\u0000")}
        action={base}
        q={state.q ?? ""}
        category={menuValue}
        options={options}
        keep={keep}
        labels={{
          search: t.catalog.search,
          searchPlaceholder: t.catalog.searchPlaceholder,
          searchSubmit: t.catalog.searchSubmit,
          category: t.catalog.category,
          searchCategories: t.catalog.searchCategories,
          noCategory: t.catalog.noCategory,
        }}
      />

      <ActiveFilters label={t.catalog.active} chips={chips} clear={clear} />

      <p aria-live="polite" className="text-small text-ink-muted">
        <span className="font-semibold text-ink">{count(list.total)}</span>
        {/* A later page of the list (a shared link, the page links): say where it starts and give the way back to the start. */}
        {list.page > 1 && list.rows.length > 0 ? (
          <span className="text-ink-subtle">
            {" · "}
            {fmt(t.catalog.startsAt, { from: formatNumber(start + 1) })}
            {" · "}
            <Link href={pageHref(base, state, 1)} className="font-semibold text-accent-ink underline underline-offset-4">
              {t.catalog.fromStart}
            </Link>
          </span>
        ) : null}
      </p>

      {search ? <SearchNotes data={data} /> : null}

      {list.rows.length > 0 ? (
        // A new list (another filter, search, sort or page) is a new feed: nothing of the old one's batches stays.
        <ServiceFeed
          key={JSON.stringify([query, list.page])}
          initial={listBatch(data, true)}
          query={query}
          labels={{ showing: t.catalog.showing, more: t.catalog.more, loading: t.catalog.loadingMore, failed: t.catalog.moreFailed }}
          skeleton={<ServiceGridSkeleton count={4} className={SERVICE_GRID} />}
        >
          {pages}
        </ServiceFeed>
      ) : search ? (
        <Card>
          <EmptyState
            icon={<PackageSearch aria-hidden="true" />}
            title={fmt(s.noResults, { q: state.q ?? "" })}
            description={s.noResultsText}
            action={
              <div className="grid justify-items-center gap-4">
                {popular.length > 0 ? (
                  <nav aria-label={s.popular} className="grid justify-items-center gap-2">
                    <p className="text-small font-semibold text-ink">{s.popular}</p>
                    <ul className="flex flex-wrap justify-center gap-2">
                      {popular.map((term) => (
                        <li key={term}>
                          <Link
                            href={resultsHref(sitePath("/services"), term)}
                            prefetch={false}
                            className="inline-flex min-h-11 items-center rounded-full border border-line-strong px-4 text-small font-medium text-ink transition-colors hover:border-ink"
                          >
                            {term}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </nav>
                ) : null}
                <ButtonLink href={clear.href} variant="secondary">
                  {t.catalog.emptyAction}
                </ButtonLink>
              </div>
            }
          />
        </Card>
      ) : (
        <Card>
          <EmptyState
            icon={<PackageSearch aria-hidden="true" />}
            title={t.catalog.emptyTitle}
            description={t.catalog.emptyText}
            action={
              <ButtonLink href={clear.href} variant="secondary">
                {t.catalog.emptyAction}
              </ButtonLink>
            }
          />
        </Card>
      )}

      {list.rows.length > 0 ? null : pages}
    </div>
  );
}

/**
 * What a search-engine page says above its cards: "Did you mean …?" (a link to the corrected search, the filters kept),
 * a quiet note while the database answers instead of the engine, and the note
 * that a price sort covers only the best 1000 matches.
 */
function SearchNotes({ data }: { data: ServiceListData }) {
  const { s, list, state, base, sort } = data;
  const { search } = list;
  if (!search) return null;
  const [before, after = ""] = s.didYouMean.split("{q}");
  const priceSorted = sort === "price_asc" || sort === "price_desc";
  const notes = [
    search.didYouMean ? (
      <p key="dym" className="text-body text-ink">
        {before}
        <Link href={pageHref(base, { ...state, q: search.didYouMean }, 1)} className="font-bold underline underline-offset-4">
          {search.didYouMean}
        </Link>
        {after}
      </p>
    ) : null,
    search.engine === "fallback" ? (
      <p key="fallback" className="flex items-center gap-1.5 text-small text-ink-subtle">
        <Info aria-hidden="true" className="size-4 shrink-0" />
        {s.fallback}
      </p>
    ) : null,
    search.truncated && priceSorted ? (
      <p key="truncated" className="text-small text-ink-subtle">
        {s.priceTruncated}
      </p>
    ) : null,
  ].filter(Boolean);
  return notes.length > 0 ? <div className="grid gap-1.5">{notes}</div> : null;
}

/** The same layout while the list streams in: the toolbar, the count line and two bordered groups, each a header bar over a row of card skeletons. */
export function ServiceListSkeleton({ groups = 2, cards = 4 }: { groups?: number; cards?: number }) {
  return (
    <div className="grid min-w-0 gap-4" aria-busy="true">
      <div aria-hidden="true" className="flex flex-wrap gap-x-4 gap-y-3">
        <Skeleton className="h-11 min-w-0 flex-[1_1_16rem]" />
        <Skeleton className="h-11 min-w-0 max-sm:basis-full sm:w-72 sm:shrink-0" />
      </div>
      <div aria-hidden="true" className="text-small">
        <Skeleton className="h-[1lh] w-24" />
      </div>
      <div aria-hidden="true" className={GROUP_STACK}>
        {Array.from({ length: groups }, (_, group) => (
          <div key={group} className={GROUP_PANEL}>
            <div className={GROUP_HEADER}>
              <div className="text-subheading">
                <Skeleton className="h-[1lh] w-40" />
              </div>
              <Skeleton className="h-[1.375rem] w-20 rounded-full" />
            </div>
            <ServiceGridSkeleton count={cards} className={SERVICE_GRID} />
          </div>
        ))}
      </div>
    </div>
  );
}
