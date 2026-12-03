// HelpCenterGate: the Help Center's two pages (`/help`, `/help/<slug>`) while staff have the Help Center switched off (decision 014).
// It reads the cached public config and, with the switch off, sends the visitor to Support with a temporary redirect (`redirect`: 307,
// or an instant redirect inside a streamed 200): the switch can come back, so a permanent redirect (308) would be wrong, and a
// crawler or a browser must not remember it. Render it first in each help page, outside any <Suspense>, so the redirect is the
// page's own answer. With the switch on it draws nothing.
import { redirect } from "next/navigation";
import { sitePath } from "@/lib/site-path";
import { getShopSettings } from "@/lib/store/read-shop-settings";

/** Redirects to `/en/support` when the Help Center is off; draws nothing otherwise. */
export async function HelpCenterGate() {
  const shop = await getShopSettings();
  if (!shop.helpCenter) redirect(sitePath("/support"));
  return null;
}
