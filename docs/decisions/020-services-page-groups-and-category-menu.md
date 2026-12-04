# 020 The services page: the whole width, a Categories menu and the services under their groups

> **Changed the same day by decision 021:** a service is a card in a grid under its group's header, not a line of a list. Points 7, 8 and 9
> below describe the rows that decision 021 removed; the rest holds.

**Context.** On 2026-12-04 the owner said about `/en/services`: "I want the left menu deleted completely, and the page widened so the whole page
holds the services. What stays is the search box, plus a filter to the right of the search box in place of Sort by: a dropdown to choose
Categories. I want the dropdown to feel like the inputs of the sign-up page and the number input. And on /en/services I want all the services
shown, but with borders between each group and the next: the services of a group together under the roof of that group, with the group's name
shown, so the page is in order." Until then the page had a filter sidebar (a drawer on phones) with counts beside every option, a price slider,
six sorts in a select and 24 cards a page; the home page showed the same list as "All services".

**Decision.**

1. **Layout.** No filter sidebar, no phone drawer, no "Filters" button, no `<noscript>` style. The page uses `Container width="wide"` and the list
   takes the whole width. The toolbar is one row: the search box (as before) and, to its right, the Categories menu in place of "Sort by". On a
   phone the menu sits under the search box at full width. Under the toolbar: the chips of the active filters, the count line, the services, the
   page links. The empty catalog and "nothing matches" states are as they were.
2. **The Categories menu is a new primitive, `SearchSelect`** (`components/ui/search-select.tsx`), a generic searchable select in the look and
   the keyboard of `CountrySelect`: a button (`role="combobox"`), a panel placed by `useAnchoredPopover` with a search box (matches anywhere in a
   label, case and accents aside, the options keep their order) and a `listbox` drawn only when the panel opens, a muted `hint` at the end of an
   option, the chosen option ticked and scrolled into view, "No category matches", 44px rows, and a hidden native `<select name>` that holds the
   value and the options. It is built beside `CountrySelect` with its own list, so the country field and `CountryList` are untouched (the two lists
   differ in what a row holds and how a search ranks; sharing them would have touched a field used in the sign-up, checkout and phone boxes). It
   takes its texts as props. An empty value is left out of a form submit (the select is unnamed while it is "").
3. **Its options** are "All categories" (value `""`, first) and then every group the shop lists (`listStoreCategories()`, the API's order, which is
   the staff's order; value = the category's `slug`, label = its name, hint = its `serviceCount`). A group with no service is left out unless it is
   the chosen one. On a text search the hints are the engine's per-category match counts (a group with no match is left out) and are hidden while
   the database answers instead of the engine.
4. **Choosing** goes to the page at once (`router.push`): `?category=<slug>` replaces every `category` of the URL, "All categories" removes it, the
   text in the search box and the other parameters are kept, and the page number starts again at 1 (`toolbarQuery`, `components/store/list-toolbar.tsx`).
   A link with several `category` values (an old link) keeps working: each shows as a chip, the menu says "All categories", the form carries the
   values as hidden fields, and one choice replaces them all. A category the API does not list is not applied and shows only as a chip. Without
   JavaScript the hidden select is part of the search form (a submit sends it), but, like the country field's, it cannot be reached by a person; the
   group links and the chips are what such a visitor uses.
5. **The other filters and the sort have no control, and their links keep working.** The header's type links, the home page's best seller and new
   arrival links and the brand tiles still reach `stock`, `type`, `brand`, `network`, `country`, `min`, `max` and `sort`; each shows as a chip that
   removes it, the sort too ("Sorted by: Best sellers"; the default of the page has no chip). The price chip prints the URL's own numbers ("Price: $5
   to $40", "Price: from $5", "Price: up to $14"): there is no catalog span to fit them to. A reversed range is turned round and a lowest price of
   0 is no bound (`orderPriceRange`, which replaces `fitPriceRange`): the API answers 422 to `maxPrice` below `minPrice`.
6. **Sorts.** `LIST_SORTS` is `group`, `popular`, `newest`, `price_asc`, `price_desc`, `title`; `group` is the default of a list without a text
   search and `sortQuery("group")` is `{ sort: "group", order: "asc" }` (`GET /store/v1/services?_sort=group&_order=asc`: the rows in the order of
   the groups, the order `GET /store/v1/categories` lists them in, then the staff's order inside a group; backend decision 090). `featured` is gone:
   an old `?sort=featured` is the default. A text search keeps its own sorts (`relevance` default) and has no group order. `ServiceSort` in
   `lib/api/store-query.ts` accepts `group`; `lib/api/schema.gen.ts` types `_sort` as a plain string, so it needed no hand edit.
7. **The services under their groups** (the default order). The page walks the rows and starts a group panel whenever a row's `category.id` differs
   from the row before (`groupByCategory`, `lib/catalog-groups.ts`). A panel is a `Card` with a tinted header bar (`bg-surface-muted`, a bottom
   border): the group's name as an `h2`, its service type as the small outlined tag (`TypeBadge`; the category's type, else its first service's),
   and at the end "View group", a link to that group alone (`?category=<slug>`, the search text and filters kept), left out when the list is
   already narrowed to that group. The rows are a `<ul>` with a hairline between them. A group that crosses a page boundary shows its header on both
   pages.
8. **The flat view** (an explicit sort, a text search, or a backend that refused the group sort): one panel with no group headers (one `h2`, visible
   to assistive technology only), the same rows, each with its group's name as a muted caption under the title. A text search keeps what it had
   above the rows: "Did you mean", the quiet fallback note, the price-sort note and the empty state with the popular searches. The page had no
   "Check IMEI" link before this change, so none is kept.
9. **A row** (`components/store/service-row.tsx`, with a skeleton of the same columns) shows what a card shows, on one line from `md` up in six
   fixed columns (the service mark, the title with one muted line for the delivery time, the carrier and the country, "In stock" for `in_stock`
   only, the price, the order link, the quick view eye) and on two lines on a phone. The title link is stretched over the row; the first four rows
   prefetch like the first four cards (`cardPrefetch`); the price and the order link sit in the personal price slots (`OwnPrice`, `OwnBuy`, decision
   003). The wording rule holds: "In stock", never "Out of stock" or a count.
10. **A page holds 100 services** (the API's largest page; 48 for a text search, the search route's largest). The page links stay below the list.
    The count line reads "1,820 services" and, when there is more than one page, "Showing 1 to 100 of 1,820".
11. **Safety for the release order: a retry on 422.** The shop may reach production before the backend that knows `_sort=group`, which answers 422
    to an unknown sort. `listStoreServices` (`lib/api/public.ts`) then reads the same page once more without a sort, only for that case, and the
    page it returns says `refused: true`; `catalogList` turns that into `grouped: false` and the page draws the flat view. The retry lives inside
    the cached read because an error thrown through a `'use cache'` boundary reaches its caller without its `ApiError` class and status. **It can
    go once backend decision 090 is released everywhere:** remove the `try`/`catch` and `refused` from `listStoreServices`, `grouped` becomes
    `sort === "group"`, and drop `lib/api/public-group-sort.test.ts` and the test of `refused` in `lib/catalog.test.ts`.
12. **Removed.** `ListFilters`, `LazyListFilters` and their test; the home page's "All services" list (`HomeProducts`, deleted with its block of the home
    page) and the home mode of `ServiceList`; the texts only the sidebar and the sort control used (`catalog.filters`, `filtersDescription`, `sort`,
    `sortFeatured`, `apply`, `brand`, `network`, `country`, `type`, `availability`, and the `home.products` block, whose `searchSubmit` and
    `priceChip` moved to `catalog`); from `lib/catalog-facets.ts` the code that only computed the sidebar's numbers (`facetOptions`,
    `facetOptionsFromCounts`, `inStockCount`, `priceBounds`, `fitPriceRange`, `typesOnShow`, `filterRows`, `matchesQuery` and their helpers); the
    catalog-wide pass that counted options in `catalogList`. `catalogList` now reads the unfiltered list's total in one one-row read, which only
    tells the page whether anything is listed.
13. **Kept on purpose.** In `lib/catalog-facets.ts`: the URL and request half (`ListFilter`, `listFilterArgs`, `searchFilterArgs`, the categories,
    the sorts, the paging), and the featured collections (`pickCollections`, `collectionFilter`), which the home page still reads until its own
    rebuild lands. `components/ui/range-slider.tsx` and its rules in `app/globals.css` have no reader now; they belong to the colour work and go in
    a later clean-up.

**Checked by.** `components/ui/search-select.test.tsx`; `lib/catalog-groups.test.ts` (the grouping); `components/store/service-row.test.tsx` and
`service-groups.test.tsx` (a row, the grouped and the flat view); `components/store/list-toolbar.test.tsx` (the form and the address a choice goes
to); `lib/catalog-facets.test.ts`, `lib/catalog-search.test.ts`, `lib/api/store-query.test.ts` (the sorts and the removed helpers);
`lib/catalog.test.ts` (the group sort, the price range, a search's category counts) and `lib/api/public-group-sort.test.ts` (the 422 retry); `e2e/catalog-filters.spec.ts` (the menu, the
panels in the staff's order, chips of filters that arrive by URL, a sort by URL shown flat, paging), `e2e/store.spec.ts`, `e2e/search.spec.ts`,
`e2e/prefetch-content.spec.ts`.
