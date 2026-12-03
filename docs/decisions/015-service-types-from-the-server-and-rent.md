# 015 The service types come from the server, and there is a fifth type, rent

**Context.** On 2026-12-03 the owner asked for a service type `rent` and for the ability to hide chosen types from the shop. The backend
(decisions 087 and 088) adds the type `rent` (it behaves as a `server` service) and sends `serviceTypes` in `GET /store/v1/config`: the types on
show, all five when staff hid none. Its public reads already leave a hidden type's services out, and a `type` filter that names a hidden type
finds nothing (never an error).

**Decision.**

1. **`rent` behaves as `server` everywhere.** Every place that asks "is it a file service?" says no for rent, as for server (order form, checkout,
   quick view, merchant order form): no code needed a change but the type maps. New: `serviceType.rent = "Rent"`, `nav.typeLinks.rent = Rent services`,
   the icon `Timer` in `serviceTypeIcons` (a rent service is a server service for a period), and an optional picture slot `service-rent.jpg`
   (`docs/IMAGE-PROMPTS.md`; the icon on a plain tile shows until it exists).
2. **One reading, with the default of before.** `readShopSettings` (`lib/store/shop-settings.ts`) returns `serviceTypes` in the shop's order
   (`SERVICE_TYPE_ORDER`: IMEI, Server, Rent, File, Remote), keeps only the types it knows, and reads a missing, damaged or empty list as today's four
   (`imei`, `server`, `file`, `remote`): a server that does not send the field yet changes nothing, and the nav is never empty.
3. **Where the list is used.** The header's nav row and phone drawer draw only the types on show; "All services" gives way to exactly those links
   (`exceptParam`). The catalog's type filter offers only the types on show (`typesOnShow`, `lib/catalog-facets.ts`); a link that names a hidden
   type is still read and sent (the API answers an empty list), its chip stays so the visitor can remove it, and the filter form no longer carries it.
4. **Not narrowed:** a merchant's own lists. `lib/merchant/lists.ts` lists all five types (the order filter, the services filter), because the switch
   hides types from the shop's visitors, not from an account's own orders (backend decision 088: "to stop selling a type to merchants, switch its
   groups or services off"). The home page's category rows come from the API's categories, which already leave a hidden type out.

**Checked by.** `lib/store/shop-settings.test.ts`, `components/layout/store-header.test.tsx` (hidden types, all five, a config without the field),
`lib/catalog-facets.test.ts` (`typesOnShow`, `rent` sent as a filter), `lib/merchant/lists.test.ts`, `components/layout/active-path.test.ts` and
`nav-link.test.tsx` (six catalog links, a hidden type leaves "All services" current). `e2e/home-sections.spec.ts` names "Rent services" in the row.
