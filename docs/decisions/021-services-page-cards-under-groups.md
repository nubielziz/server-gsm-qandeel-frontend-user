# 021 The services page: cards under the groups, not one line per service

> **Changed the same day by decision 022:** on the owner's word each group now has a border around its header and its cards (point 2 below said it
> has none), the page loads 24 services and adds the next as the visitor scrolls (not 100 at once), and the cards enter with their own animation
> instead of the `reveal-grid` of point 3. `GroupedServices` and `FlatServices` (point 6) became `feedSections` and `FeedSections`. The rest holds.

**Context.** Decision 020 (2026-12-04, night) widened `/en/services`, replaced the filter sidebar with a Categories menu and put the services under
their groups. It also changed what a service looks like: one compact line of a list per service (`service-row.tsx`), inside a panel per group. The
owner looked at the page the same day and said: "the design is like a row per service, I don't want that, I want cards." The owner never asked for
lines: the request of decision 020 was about the layout and the grouping, and the page had always shown cards.

**Decision.**

1. **A service is a card again.** The page draws the full service card of the catalog and of the home page's sections (`ServiceCard`,
   `components/store/service-card.tsx`, the owner's card design "A"): the picture or brand logo with the brand and the service type, the quick view
   eye, a two-line title, the facts as pills (delivery time, carrier and country, "In stock"), then under a thin rule the price and "Order now" (the
   personal price slots of decision 003). `service-row.tsx` and its test are deleted: nothing draws a service as a line of a list.
2. **The groups stay** (decision 020, points 6 to 8 and 10 to 13 hold: the `group` sort, 100 services a page, the 422 retry, the menu, the chips).
   A group is a `<section>` named by the group (`aria-label`): a **header bar** across the page (tinted, bordered, rounded: the group's name as an
   `h2` with the accent bar, its service type as the small tag, and at the end "View group" unless the list is already narrowed to it) and under it
   **the group's cards in a grid**. The header is no longer the top of a panel that boxes the whole group: cards inside a card would be a box in a box,
   and the cards sit on the page as they do everywhere else. Groups are 2rem apart, a header and its grid 1rem.
3. **The grid** (`SERVICE_GRID`, `components/store/service-groups.tsx`): one card a row on a phone, two from `sm`, three from `lg`, four from `xl`.
   In the wide container a card is then about as wide as on the old catalog page and on the home page. The grid stretches the cards of a row to one
   height, and it is a `reveal-grid` (cards below the fold fade and rise in as they scroll into view), as the card lists of the site are.
4. **The flat view** (an explicit sort, a text search, or a backend that refused the group sort) is one grid of the same cards with no group
   headers (one `h2`, for assistive technology only). There a card names its group in one muted line above the title (`showGroup` of
   `ServiceCard`), where the row had it under the title.
5. **The first card of the first page preloads its picture** (`priority`), as the catalog's first card did before decision 020. The first four cards
   of a page prefetch their page's and quick view's content, counted across the groups (`index`).
6. **Names.** `GroupedRows` and `FlatRows` are `GroupedServices` and `FlatServices`; the skeleton of the list is a header bar over a row of card
   skeletons, twice.

**Not changed.** The page size (100; a phone shows them one under another, which is a long page: the Categories menu and the search are the way to
narrow it), the toolbar, the chips, the count line, the page links, the home page.

**Checked by.** `components/store/service-groups.test.tsx` (cards in a grid under each group's header, no list of lines, the preload, the flat
grid with the group above the title), `components/store/service-card.test.ts` (the group line), `e2e/catalog-filters.spec.ts` ("a group's services
are cards side by side, not one line each", and the tests of decision 020, which look for `article`, `h2`, `h3` and the group's region and so read
cards as they read rows). The lead ran the two unit files and, against a demo API, the list tests of the e2e spec on a desktop and a phone, and
looked at the page in both themes.
