# 019 The home page is the hero, the brand tiles and the sections staff manage

**Context.** On 2026-12-04 the owner asked to restructure the home page: "the HERO stays, and the companies strip under the hero that carries the companies'
pictures stays. The rest of the sections are deleted. Instead there are horizontal sections the admin controls: for example a section named BLACK DISCOUNT
with the services chosen for it and how many. Also pictures, like the banner: horizontal pictures that are the discounts." The backend (decision 089) and
the console (decision 051) build the sections at the same time; the wire contract is `GET /store/v1/home-sections`.

**Decision.**

1. **The page has three parts** (`app/en/(store)/page.tsx`), in this order: the hero row (`HomeHeroRow`, unchanged), the brand and carrier tiles (`Tiles`,
   the companies strip, unchanged), and the staff's sections (`HomeSections`) in the server's order; the round WhatsApp button floats over the page as
   before. `generateMetadata`, `PageTransition` and the wide container grid stay. With no section (staff made none, or the read failed) the page is the hero
   and the tiles.
2. **Removed from the page:** the featured block, "How it works" with the best sellers, the featured collections, the new arrivals, the list of all
   services (with its filters in the home URL: `/en?brand=Apple` is now the plain home page) and the three "More from IMEI-HUB" banners. The backend adds
   three sections at the start (Featured services, Best sellers, New arrivals), so a shop that changes nothing still opens with three rows of services.
3. **The read** is `listHomeSections(currency)` (`lib/api/public.ts`): `"use cache"`, `cacheLife("catalog")`, tags `store-home-sections` and
   `store-services`, one request with the currency as its only query. It throws like the other reads, so a failed read is never cached as an answer.
   `HomeSections` (a Server Component behind ONE `<Suspense>` with a skeleton of two rows of cards) reads the visitor's currency, calls the read with
   `.catch(() => [])`, and draws what `readHomeSections` (`lib/store/home-sections.ts`, pure) accepts of the answer. A server that does not have the route
   yet, or a network error, shows no sections; the hero and the tiles still show. The reader never throws: it keeps the sections of a known kind, at most 12;
   a `services` section needs at least one card, an `images` section at least one picture whose address starts with `/store/v1/media/` and whose width and
   height are positive numbers; a link is a site path or an `https://` address (the banner slider's `bannerLink`), anything else is read as no link.
4. **A services section** (`components/store/home-sections/services-section.tsx`) is the section's title (`h2`, id `home-section-<id>`), a "View all"
   link and ONE row of full `ServiceCard`s (the catalog's card: the price slot of the personal price layer, decision 003, the art, the quick view). A card is
   15rem wide on phones and 17rem from `sm`, so four to five show on a wide screen. "View all" leads to the catalog for the section's source: `popular` to
   `/services?sort=popular`, `newest` to `/services?sort=newest`, `featured` to `/services`, `category` to `/services?category=<slug>`, and a manual pick has
   none (no catalog page shows the same list). No card is `priority`: the hero owns the page's LCP.
5. **A pictures section** (`images-section.tsx`) is the title and the promotion pictures, each a `next/image` with the server's width and height and
   `sizes` of its column, rounded like a card. One picture fills the row, two share it in two columns and three in three columns from `md` up; four to six,
   and every count on a phone, are tiles of about 22rem (85% of the row on a narrow phone, so the next one shows at the edge) in the same sideways row as the
   services. The tiles of one row take the ratio of the FIRST picture and crop the others (`object-cover`), so the row is level and nothing shifts while the
   pictures load. A picture links like a banner: a site path with `next/link`, an `https://` address in a new tab (`rel="noopener noreferrer"`, with the words
   "opens in a new tab" for screen readers), none without a link. The title is the alt text. Pictures are lazy.
6. **The sideways row** (`scroll-row.tsx`, the only client leaf; its rules are the pure `row-edges.ts`) scrolls by touch, wheel and keyboard without
   JavaScript and snaps (`snap-x snap-proximity`, the scrollbar hidden). From `lg` up, two buttons ("Scroll back", "Scroll forward") sit over the row's ends,
   scroll it by about 90% of its width (smoothly, at once under `prefers-reduced-motion`), hide at their end and both hide when everything fits; a hidden
   button is out of the tab order. A row of pictures with no link that can scroll takes a tab stop, so the keyboard can move it.
7. **Texts** are under `home.sections`; the texts only the removed blocks used (`home.featured`, `how`, `bestSellers`, `newArrivals`, `collections`,
   `explore`, `empty`, and `products.title` and `openCatalog`) are deleted. The keys of `home.products` the services page reads stay.

**Left for later (the other agents own the files).** `catalogCollections` and `FeaturedCollection` in `lib/catalog.ts`, `pickCollections`,
`collectionFilter` and `Collection` in `lib/catalog-facets.ts` (with their tests) lost their only caller; `service-list.tsx` keeps its home mode
(`path: ""`); `e2e/catalog-filters.spec.ts` still opens `/en?page=99#all-services`. The site image slots `home-merchants`, `home-help` and `home-support` are
no longer read.

**Checked by.** `lib/store/home-sections.test.ts` (every rule of the reader), `components/store/home-sections/row-edges.test.ts` (the edge rules),
`components/store/home-sections/home-sections.test.tsx` (both kinds drawn: 1, 2, 3 and 5 pictures; a site link, an `https` link, no link; the read that fails
soft; the skeleton), `lib/api/no-locale.test.ts` (the read sends no language and nothing but the currency) and `e2e/home-sections.spec.ts` (the sections staff
make through the console routes: services and pictures, the buttons, a phone, deleting a section).
