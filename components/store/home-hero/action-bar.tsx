// The three shortcuts under the home banner: Add Funds, Place Order, My Orders. One card of three cells with thin dividers (on
// phones two cells, then the last one across the card): an icon, a bold title and a caption each. Static: no hooks, no reads.
// Every address is a page of the one account area or the shop, whatever the rank; a signed-out visitor is sent to sign in by
// the account pages. There is no Track Order cell (decision 013): an order is followed on its page in My Orders.
import Link from "next/link";
import { ListOrdered, ShoppingCart, Wallet, type LucideIcon } from "lucide-react";
import type { StoreMessages } from "@/lib/i18n/messages/store";
import { sitePath } from "@/lib/site-path";

type ActionsMessages = StoreMessages["home"]["actions"];

type Action = { key: Exclude<keyof ActionsMessages, "label">; icon: LucideIcon; href: string };

const ACTIONS: Action[] = [
  { key: "addFunds", icon: Wallet, href: sitePath("/account/wallet/add-funds") },
  { key: "placeOrder", icon: ShoppingCart, href: sitePath("/services") },
  { key: "myOrders", icon: ListOrdered, href: sitePath("/account/orders") },
];

export function ActionBar({ t }: { t: ActionsMessages }) {
  return (
    // The cells sit on the line colour with a 1px gap, so the dividers need no borders of their own.
    <nav aria-label={t.label} className="shrink-0 overflow-hidden rounded-card border border-line bg-line shadow-card">
      <ul className="grid grid-cols-2 gap-px sm:grid-cols-3">
        {ACTIONS.map(({ key, icon: Icon, href }) => (
          <li key={key} className="bg-surface max-sm:last:col-span-2">
            <Link
              href={href}
              className="flex h-full min-h-[3.75rem] items-center gap-2.5 px-3.5 py-3 transition-colors hover:bg-surface-muted -outline-offset-2 max-sm:flex-col max-sm:items-start max-sm:gap-2"
            >
              <Icon aria-hidden="true" className="size-5 shrink-0 text-ink" />
              <span className="min-w-0">
                <span className="block text-small font-bold text-ink">{t[key].title}</span>
                <span className="block text-caption text-ink-subtle">{t[key].text}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
