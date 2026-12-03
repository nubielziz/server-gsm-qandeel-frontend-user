# 017 A merchant's order row opens its order on a click anywhere

**Context.** On 2026-12-03, the day the order page moved into the account (decision 013), the owner opened `/en/account/orders` as a merchant,
clicked an order and nothing opened. The proxy's log showed the list and the prefetch of each order page, and not one request for an order: on a
computer only the small order number (`#11`) was a link, in the colour of plain text, and a click on the rest of the row did nothing. On a phone the
same link already covers the whole row.

**Decision.**

1. **The whole row opens the order from 768px up too.** `OpenRow` (`components/account/open-row.tsx`, a client row of the table kit) sends a plain
   click on the row to the order's page with the router; the row shows a pointer and a tint under the mouse (`md:cursor-pointer`,
   `md:hover:bg-surface-muted`).
2. **The number stays the one real link**: keyboard, screen readers, "open in a new tab" and the prefetch use it; the row adds the mouse only.
3. **Not a link stretched over the row** (what the phone layout does): people copy an IMEI or a code from the list on a computer, and a stretched link
   takes the selection away; a row of a real table is also not a positioning box in every browser. So the rule is in code
   (`rowClickOpens`, `lib/account/row-open.ts`): only a main-button click with no modifier key, not on a link, a button, a form control or a dialog
   (the Cancel and Verify buttons and their confirm dialog keep their clicks, also when the dialog is drawn through a portal), and not while text is
   selected.

**Checked by.** `lib/account/row-open.test.ts` (the rule), `components/account/orders-table.test.tsx` (the row is marked, one link per row).
