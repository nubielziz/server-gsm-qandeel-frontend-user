// One order of a retail rank, inside the account (shop decision 013): its details, its result and its tracking in the same page.
// The `[id]` segment of the address holds the row's tracking token (lib/account/order-href.ts). The token is the credential of
// the read, so the order is read at request time with the visitor's IP forwarded (the API's per-IP limit counts the visitor, not
// the site) and is never cached. An unknown or malformed token ends in an empty state with the way back to the list. The page
// itself is the same view the public tracking page used to draw (components/store/tracked-order.tsx).
import { connection } from "next/server";
import { PackageX } from "lucide-react";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { BusyState } from "@/components/ui/busy-state";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { TrackedOrderView } from "@/components/store/tracked-order";
import { isApiError } from "@/lib/api/errors";
import { apiSessionGet } from "@/lib/api/server";
import type { TrackedOrder } from "@/lib/api/types";
import { account } from "@/lib/i18n/messages/account";
import { common } from "@/lib/i18n/messages/common";
import { store } from "@/lib/i18n/messages/store";
import { sitePath } from "@/lib/site-path";

export async function RetailOrder({ token }: { token: string }) {
  const t = store;
  const ordersHref = sitePath("/account/orders");
  // A per-visitor read of a token route: request time by nature (also keeps Next's prerender check from tripping on the fetch).
  await connection();
  let order: TrackedOrder;
  try {
    order = await apiSessionGet<TrackedOrder>(`/store/v1/orders/${encodeURIComponent(token)}`);
  } catch (error) {
    if (isApiError(error) && error.status === 429) {
      return <BusyState error={error} retryHref={sitePath(`/account/orders/${encodeURIComponent(token)}`)} />;
    }
    if (isApiError(error) && (error.status === 404 || error.status === 422)) {
      return (
        <Card className="mx-auto max-w-xl">
          <EmptyState
            icon={<PackageX aria-hidden="true" />}
            title={t.track.notFoundTitle}
            description={t.track.notFoundText}
            action={<ButtonLink href={ordersHref}>{t.track.backToOrders}</ButtonLink>}
          />
        </Card>
      );
    }
    throw error;
  }

  return (
    <div className="grid gap-6">
      <Breadcrumbs
        label={common.workspace.breadcrumbLabel}
        items={[{ label: account.orders.title, href: ordersHref }, { label: order.service.name }]}
      />
      <TrackedOrderView order={order} token={token} />
    </div>
  );
}
