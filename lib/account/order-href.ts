// Where a row of an orders list leads, by the family of the account that reads the list. Pure: the lists, the overview, the
// checkout's "done" pages and the order form's confirmation ask here, so no page builds an order address by hand.
//
// Both families open the same page of the account area, `/account/orders/<segment>` (shop decision 013); the segment differs:
// - a retail row's segment is the row's tracking token: the token is the credential of the order read, so a row without one has
//   no page to open (a second way in, by the order's id, would weaken the rule that guards the read);
// - a merchant row's segment is the order's id, which only a merchant rank can read.
import { sitePath } from "@/lib/site-path";
import type { AccountFamily } from "./family";

/** The part of a list row the link needs: its id and, on a retail row, its tracking token. */
export type OrderLinkRow = { id: number; trackingToken?: string | null };

/**
 * The order page of a retail rank for a tracking token: `/en/account/orders/<token>`, the token encoded so it can never leave the
 * path. The one place that writes it: `orderHref` for a list row, and the checkout's "done" pages, which hold a token and no row.
 */
export function retailOrderHref(token: string): string {
  return sitePath(`/account/orders/${encodeURIComponent(token)}`);
}

/**
 * The address a row of an orders list opens.
 *
 * @param family "client" for a merchant rank, "store" for every other rank (`familyOf(me)`)
 * @param row the list row
 * @returns a merchant row: `/en/account/orders/<id>`; a retail row: `/en/account/orders/<token>` (the token is encoded), or
 *   null when the row has no token
 */
export function orderHref(family: "client", row: OrderLinkRow): string;
export function orderHref(family: AccountFamily, row: OrderLinkRow): string | null;
export function orderHref(family: AccountFamily, row: OrderLinkRow): string | null {
  if (family === "client") return sitePath(`/account/orders/${row.id}`);
  return row.trackingToken ? retailOrderHref(row.trackingToken) : null;
}
