// The shop settings as a Server Component reads them: the cached public read of `GET /store/v1/config` (lib/api/public.ts, no
// cookies, the same for every visitor), turned into `ShopSettings` (./shop-settings.ts). Server only.
import { getStoreConfig } from "@/lib/api/public";
import { DEFAULT_SHOP_SETTINGS, readShopSettings, type ShopSettings } from "./shop-settings";

/**
 * The shop settings (Help Center switch, service types on show, contact details). Never throws: when the config cannot be read
 * (503, network) the shop of before is drawn, so a header, a footer or a link never breaks a page. The result is not cached
 * here: the read under it is (`cacheLife('catalog')`, tag `store-config`), so a change in the console shows within a minute.
 */
export async function getShopSettings(): Promise<ShopSettings> {
  try {
    return readShopSettings(await getStoreConfig());
  } catch {
    return DEFAULT_SHOP_SETTINGS;
  }
}
