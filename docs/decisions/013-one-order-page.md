# 013 One order page inside the account; the public Track Order pages are gone

**Context.** On 2026-12-03 the owner said: "In /en/account/orders I click an order and I get, in the same page, the order's details, its
tracking and the final result." and "We do not have guest accounts any more." A retail row of the orders list used to open the public
tracking page `/en/track/<token>`, outside the account; a merchant rank's row already opened `/en/account/orders/<id>`.

**Decision.**

1. **One address, two families.** `/en/account/orders/[id]` serves both, chosen by `familyOf(me)` (never "is this a merchant?"):
   - a merchant rank (family `client`): today's page, unchanged (the segment is the order's id, a non-number is a 404);
   - every other rank (family `store`): the segment is the row's **tracking token**. The page reads `GET /store/v1/orders/<token>`
     (request time, the visitor's IP forwarded, never cached; 429 is the busy state, 404 and 422 an empty state with a button back to
     "My orders") and draws the shared view inside the account layout under a breadcrumb that leads back to the list
     (`app/en/account/orders/[id]/retail-order.tsx`). It says `noindex`. A retail rank is never redirected away.
2. **The view is a shared component** (`components/store/tracked-order.tsx`): the status card with the details, the rejected alert, the
   result card (codes one per line, each with a Copy button), the progress timeline, the receipt and the "need help" card (the support
   link `…/support?order=<token>` stays). The "save this link" card is gone (the order lives in the account) and so is its copy button.
3. **Where a row leads.** `orderHref("store", row)` is `/en/account/orders/<token>` (encoded), null for a row without a token; the new
   `retailOrderHref(token)` is the one place that writes it, used by the list, the overview, the checkout's "done" pages (balance
   payment, return page, resume page). The checkout return page keeps its card with a copy button, now titled "Your order page".
4. **The public pages are removed.** `app/en/(store)/track/page.tsx`, `track/[token]/page.tsx`, the track form and the copy-page-link
   component are deleted. Two rows of `lib/account/legacy-paths.ts` make `next.config.ts` answer a permanent redirect (308), with and
   without `/en`: `/track` to `/en/account/orders` and `/track/<token>` to `/en/account/orders/<token>`. A tracking link already sent
   by email keeps working: `proxy.ts` then sends a signed-out visitor to sign-in with the order page as `next`, and a stored link
   (notification, `?next=`) is rewritten by `legacyAccountPath` the same way. `app/robots.ts` no longer disallows `/*/track/` (a crawler
   must fetch the old address to see its redirect) and `app/sitemap.ts` no longer lists `/track`. A guard (`lib/app-routes.test.ts`)
   fails if a folder adds the segment `track` again.
5. **Links.** The header's nav row and phone drawer and the footer's Shop column now say "My orders" and lead to `/account/orders`; the
   support page's side card and the retail overview's quick link likewise. The home hero's four shortcuts are three: its "Track Order"
   cell is removed, because "My Orders" already leads to the same page. The public support form's order field also takes the order page
   link (`…/account/orders/<token>`) as well as an old tracking link or the bare token. Texts that promised a "tracking link" now point at
   the order's page in My orders.
6. **Not changed.** The retail list's row button is still labelled "Track" (the page does hold the tracking). The merchant order page,
   its refresher and its actions are untouched.

**Checked by.** `lib/account/order-href.test.ts`, `legacy-paths.test.ts`, `legacy-redirects.test.ts`, `lib/notifications/link.test.ts`,
`components/auth/safe-next.test.ts`, `proxy.test.ts`, `components/store/tracked-order.test.tsx`,
`app/en/account/orders/[id]/page.test.tsx` and `retail-order.test.tsx`, `components/account/orders-table.test.tsx`, the footer, hero
and overview tests, `lib/app-routes.test.ts`, `app/robots.test.ts`; the e2e specs `store`, `routing`, `account`, `checkout`,
`balance-payment`, `stock-delivery`, `support`, `home-sections` and `pre-hydration` were moved to the new addresses.


## Added in review (2026-12-03)

- **No checkout without an account.** The owner: "we do not have guest accounts any more". An order lives in the account that
  bought it, and the public tracking page is gone, so a guest could never open its order again. `checkoutAccess` therefore sends
  every signed-out visitor to sign in or to create an account, whatever `policies.guestCheckout` says (the console's "Guest
  checkout" switch no longer changes the shop). The home hero's point reads "All your orders in one account".
- **A merchant rank and a tracking link.** An address of the order page that is not an order number is read as a tracking token
  for a merchant rank too (a link of a mail, or an order placed before the account was upgraded): the token is the credential
  of that read for any account.
