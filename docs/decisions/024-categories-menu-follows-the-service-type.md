# 024 On a service type's page the Categories menu lists that type's groups only

**Context.** The header's links "IMEI services", "Server services" and the others open the services page narrowed to one service type
(`/en/services?type=imei`). The Categories menu of that page ("All categories") still listed every group of the shop. The owner: "the issue is in the
filter All categories: when I open the IMEI services page I can see the categories that have a connection with the Server services page. Fix it."
A group belongs to exactly one service type (`type` on every category of `GET /store/v1/categories`), so a server group chosen on the IMEI page could
only ever show an empty list.

**Decision.**

1. **While the list is narrowed to service types, the menu lists the groups of those types only** (`menuCategories`, `lib/catalog-facets.ts`): "All
   categories" first, then the groups whose `type` is one the URL names, in the API's order (the staff's order), each with its number. With no type
   in the URL (the plain `/en/services`) the menu lists every group, as before. A link with two types lists the groups of both.
2. **A group with no service is left out, as before, and the chosen group always stays**, even one of another type that an old or hand-made link
   names: the menu names it and its chip removes it, so the visitor sees what narrows the list.
3. **Nothing else of the page changes.** Choosing a group still keeps the type (and every other filter) in the URL; "All categories" still removes only
   the category; the chips, the search, the groups' panels and the feed are as they were. The phone drawer's own list of categories (the header) is
   site-wide and is not narrowed.
4. **No request is added.** The page already reads the categories with their type; the menu only filters what it has.

**Checked by.** `lib/catalog-facets.test.ts` "the Categories menu's groups" (no type: every group with a service; one type: its groups only; two
types; a chosen group of another type or with no service stays; the groups come back whole), `e2e/catalog-filters.spec.ts` "on a service type's page
the menu lists that type's groups only, and a choice keeps the type".
