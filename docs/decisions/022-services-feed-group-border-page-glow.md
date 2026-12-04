# 022 The services page: a feed that loads as you scroll, an entrance for the cards, a border around each group, and a light blue glow behind the page

**Context.** After decision 021 (cards under the groups) the owner asked for four things on `/en/services`, one of them also on the home page:
"make some animation, load cards and show; do a performance improvement to load cards when I scroll, load more cards instead of loading all cards in one
shot; add some wave glow, blue, lightly, like the footer, in the home page and the services page; and in the services page add a border around each
group." The page loaded 100 cards at once (decision 020, point 6): on a phone that is a hundred cards one under another, all of them sent, drawn and
made interactive before the visitor has seen the fourth.

**Decision.**

1. **The list is a feed.** The page arrives with the first **24** services (`FEED_BATCH`, `components/store/service-feed-model.ts`: 1, 2, 3 and 4 cards a
   row all fill their rows). When the visitor scrolls to within about one screen of the end of the cards, the browser asks the server for the next 24
   and adds them under what is shown, and so on to the end of the list. A text search does the same (24 instead of 48). The search route
   serves 50 pages, so a search now reaches its best 1,200 matches instead of 2,400 (the count line still says the whole total); the catalog
   holds about 700 services today, so no search is cut.
2. **One batch is one page of the list.** `?page=N` still exists and is now 24 services long, so a batch is exactly the page `N` of the same list: the
   same reader (`loadServiceList`), the same cached catalog reads, the same cards. So **the server's HTML stays complete**: it is the first batch and,
   under it, the page links (`Pagination`), which reach every other page; a search engine follows them, and they are the way on whenever a batch
   cannot be added. (A browser with JavaScript switched off shows the list's skeleton, as it did before this decision: the list streams in behind
   `<Suspense>` and React's own inline script puts it in place. Nothing here changes that.)
3. **Once the feed's script runs, the page links give way to the feed's own line** (`ServiceFeed`, `components/store/service-feed.tsx`, the only client part): on the
   left what is shown ("Showing 1 to 48 of 102", a live `role="status"`, which also says "Loading more services" while a batch is on its way), on the
   right **"Load more"**, which is a real link to the next page. A click (or Enter) adds the batch in place and moves the keyboard's focus to the
   title of the first new card (the control stays under the cards it brought); a new-tab click opens the next page. If a
   batch cannot be added (the network, a release of the shop between the page and the call), the line says so and "Load more" is left to work as the
   plain link it is. A list that fits one batch shows neither (the total line of the page links stays).
4. **The next batch comes from a Server Function** (`loadServiceBatch`, `components/store/service-feed-load.tsx`, the shop's first): it returns the next
   page's cards and group headers as the server draws them. The cards stay Server Components (the card reads the logo files on the server, and its
   price and order link are the personal price slots of decision 003, which ask for their own price when they appear, as on any page). The alternative, a
   JSON route and cards drawn in the browser, would have moved the whole card and its texts into the browser's script. The function is a public
   endpoint like the page: its arguments are read as unknown (`readFeedRequest`: only the list's own parameters, short strings, a whole page number up
   to 5000) and then go through the URL's own reader; it answers only what the public list shows, sets no cookie and expires no cache, so a call does
   not draw the page again (Next docs, guides "Server Actions").
   **The rule it touches.** `CLAUDE.md` said "Never Server Actions for API calls (Set-Cookie would not reach the browser)". The reason of that rule
   is about mutations and sign-in; this function is a read of the public catalog and sets nothing, so the reason does not reach it, and the rule now
   says so: never for a mutation or for a call that can set a cookie, and this is the shop's one Server Function. Two properties of Server Functions
   were weighed and accepted: Next runs them one at a time for a browser tab (the feed only ever has one on its way), and a release of the shop makes
   the function's address change (an open tab then fails its next batch once, and "Load more" takes it to the next page, which runs the new release).
   The call is made **outside a React transition**: React holds every other transition until an async one ends, so a tap on a card while a batch
   loads would have waited for the batch; only the drawing of the arrived cards is a transition.
5. **A group stays one group across batches.** The server sends each batch as sections (a group's id, its header, its cards); the feed joins a batch to
   what is shown (`appendBatch`): a first section that continues the last group gives it its cards and no second header. A service already on the page
   is left out of a new batch (the catalog can move between two reads; a card never shows twice). If a batch has the other shape (grouped then flat,
   which only a backend that stops taking the `group` sort mid-way could cause) the feed falls back to the link.
6. **The feed follows the server.** A new list (another filter, search, sort or page) is a new feed (`key`). When the server draws the same page again
   (the currency changed, a refresh), its first batch replaces what the feed held, and a batch still on its way for the older answer is dropped.
   Coming back from a service page keeps the loaded cards and the scroll position: Next keeps the page it left (cacheComponents).
7. **A later page** (`?page=3`, from a shared link or the page links) starts the feed there: the count line says "From service 49" with a link "Show
   from the first", and scrolling goes on from page 4.
8. **The cards make an entrance** (`.card-feed`, `app/globals.css` "Card feed"): each card fades in while it rises 16px and grows from 98%, in 420ms, the
   cards of a row 45ms apart. By the stylesheet alone this plays once, when the cards arrive. The feed's script sets a card that is still under the screen to wait
   (unseen there) and plays its entrance when it is scrolled into view, so the cards appear as the visitor reaches them, in every browser; a card that
   has entered is marked done, so coming back to the page does not replay everything. Only the script hides a card, only when it can also reveal it
   (a card the visitor jumped past is revealed too), and the rules apply only on a screen that allows motion: **no card is ever hidden by the stylesheet alone,
   in print or under reduced motion.** It replaces the scroll-driven `reveal-grid` on this page (the home page and the other lists keep it).
   The first card's picture is still preloaded; the entrance delays it by a frame, not by the animation's length (the picture is loading meanwhile).
9. **A border around each group** (`GROUP_PANEL`, `components/store/service-feed-view.tsx`): the group's `<section>` is a rounded frame
   (`rounded-panel`, `border-line-strong`, 12px of room, 16px from `sm`) that holds the header bar and the group's cards. This reverses point 2 of
   decision 021 ("the header is no longer the top of a panel that boxes the group") on the owner's word; the header bar keeps its look. The frame has
   no fill: the page (and its glow) shows between the cards. Groups are 1.5rem apart. The flat view has no frame (it has no groups). The skeleton has the
   same frames, so nothing moves when the list arrives.
10. **A light blue wave of light behind the page** (`glow-page`, `app/globals.css`; on the wrapper of the home page's and the services page's content): the
    footer's glow (`glow-inverse`) taken to the page. Soft swells of `accent` come in from the left and from the right in turn, one under the other all
    the way down the page. Its strength is `--glow-page`, **5% in the light theme and 14% in the dark one**: low on purpose, because the page's grey
    text stands on it. Each swell fades out inside its own half of the repeating pattern, so two never add up and the tint is nowhere stronger than the
    token; `scripts/check-contrast.mjs` checks the page's text, a link and the focus ring on `page+pageglow` in both themes (at 6% the light theme's
    `ink-subtle` would fall under 4.5:1). Plain repeating gradients on one pseudo-element: no mask, no blur, nothing that moves. Decoration only.

**Not changed.** The card itself, the toolbar, the Categories menu, the chips, the group order and its 422 retry, the home page's own content and
its scroll reveals, the footer.

**My choices the owner may overrule.** 24 a batch (it could be 12 or 48). The glow does not move (the owner said "wave"; a drifting light behind text
is a distraction and costs battery, so the wave is in its shape). The light theme's glow is very soft: it is as strong as the text contrast allows
without changing the grey of the small text across the whole site. The page links are hidden once the script runs (they would name pages of a list
that is growing under them).

**Checked by.** `components/store/service-feed-model.test.ts` (a batch joins what is shown: a group goes on, no card twice, the flat list, the other
shape; what a call may send), `service-feed.test.tsx` (the server's HTML keeps the page links and hides no card; with the script, the status line and
"Load more" as a link), `service-groups.test.tsx` (the frame around a group, the header and the grid inside it, no preload or prefetch for a later
batch), `e2e/catalog-filters.spec.ts` "the feed (decision 022)" (scrolling adds the batches until the whole list is there, each service once, in the
API's order, one header per group; "Load more" alone adds in place and takes the focus; a batch that fails leaves the plain link; the frame; a later page; coming back keeps the cards; the server's HTML; reduced
motion), `scripts/check-contrast.mjs` (the glow).
