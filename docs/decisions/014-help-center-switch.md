# 014 The Help Center switch

**Context.** On 2026-12-03 the owner asked for a setting in the admin console to switch the Help Center off or on. The backend (decision 088)
now sends `helpCenter` (a boolean) in `GET /store/v1/config`; while it is `false` the help routes answer `[]` and `404`. The shop had a Help
link in nine places and two help pages.

**Decision.**

1. **One reading.** `readShopSettings` (`lib/store/shop-settings.ts`, pure) reads the field: a missing or damaged `helpCenter` means `true`, so a
   server that does not send it yet changes nothing. The Server Components read it through `getShopSettings` (`lib/store/read-shop-settings.ts`),
   which is the cached public config (`'use cache'`, no cookies) and never throws (an unreadable config draws the shop of before).
2. **One helper for the links that can lead to help.** `helpHref(settings)` and `helpLink(settings, { help, support })` return the Help Center
   while it is on and Support (`/en/support`, with Support's words) while it is off. Used by the checkout header, the merchant dashboard's help
   card, the retail overview's quick link, the invoices page's help card and the Add funds page's empty state.
3. **Links that only make sense for help are removed:** the header's nav row and phone drawer, the footer's Help column (Support stays), the
   support page's side card, and the home page's help banner (the two banners left share the row: `lg:grid-cols-2`).
4. **The two help pages redirect, temporarily.** `HelpCenterGate` (`components/store/help-center-gate.tsx`) is the first thing inside `/help` and
   `/help/<slug>`; with the switch off it calls `redirect('/en/support')` (307, or an instant redirect inside a streamed 200). Never a permanent
   redirect: the switch can come back, and a crawler or browser must not remember the move. An old help address (`legacyPath`) still answers its
   308 to `/help`, which then redirects to Support while the switch is off.
5. **The sitemap** leaves out `/help` and the articles while it is off (and does not ask for the articles).
6. **Not changed:** the staff side, the order and ticket pages, and a link inside text a person typed.

**Checked by.** `lib/store/shop-settings.test.ts`, `components/layout/store-header.test.tsx`, `components/layout/store-footer.test.ts`,
`components/store/legacy-addresses.test.tsx` (the gate: 307 to `/en/support`, nothing when on), `app/sitemap.test.ts`,
`components/account/overview/account-overview.test.tsx`, `components/merchant/dashboard-widgets.test.tsx`,
`components/account/wallet/merchant-add-funds.test.tsx`. Written; the run is GitHub's (owner's order of 2026-12-03).
