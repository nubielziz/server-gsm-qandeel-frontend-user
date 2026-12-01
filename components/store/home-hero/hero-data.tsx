// What the home hero reads, as Server Components for its <Suspense> boundaries (hero-row.tsx):
// - the banners and the categories are shared, cached reads (lib/api/public.ts), so they are part of the prerendered page;
//   either read failing leaves the hero without that part and never breaks the page;
// - the welcome card reads the visitor's session and wallet (personal, never cached): it streams in behind its own skeleton.
import { Suspense, type ReactNode } from "react";
import { loadMenuCategories } from "@/components/layout/category-menu";
import { RetailOnly } from "@/components/store/own-price";
import { readAccountWallet } from "@/lib/account/wallet-read";
import { getStoreConfig, listHomeBanners } from "@/lib/api/public";
import { lowestPrice } from "@/lib/catalog";
import { getCurrency } from "@/lib/currency";
import { store, type StoreMessages } from "@/lib/i18n/messages/store";
import { homeBalance } from "@/lib/wallet/home-balance";
import { BannerSlide } from "./banner-slide";
import { topCategories } from "./categories-view";
import { GuestPoint, HeroPrice, HeroPriceSpace } from "./fallback-slide";
import { HomeSlider } from "./home-slider";
import { sliderBanners } from "./slider-view";
import { TopCategories } from "./top-categories";
import { WelcomeCardView } from "./welcome-card";

/**
 * The slider of the active banners. With none (nothing uploaded, a failed or malformed read) it draws `fallback`, the
 * shop's own hero slide. The page has one `h1`: the fallback slide's, or here the same headline for screen readers, since the
 * banners carry their words in the image.
 */
export async function HeroBanners({ t, fallback }: { t: StoreMessages["home"]; fallback: ReactNode }) {
  const banners = sliderBanners(await listHomeBanners().catch(() => []));
  if (banners.length === 0) return fallback;
  return (
    <>
      <h1 className="sr-only">{t.hero.headline}</h1>
      <HomeSlider titles={banners.map((banner) => banner.title)} labels={t.slider}>
        {banners.map((banner, i) => (
          <BannerSlide key={banner.id} banner={banner} first={i === 0} opensNewTab={t.slider.opensNewTab} />
        ))}
      </HomeSlider>
    </>
  );
}

/** The "Top Categories" card: the categories with the most services; no card (and no column) when there are none. */
export async function HeroCategories() {
  return <TopCategories categories={topCategories(await loadMenuCategories())} t={store.home.categories} />;
}

/** The welcome card of this request's visitor. A read that fails shows the signed-out state: the card never breaks the page. */
export async function HeroWelcome() {
  const wallet = await readAccountWallet().catch(() => null);
  return <WelcomeCardView state={homeBalance(wallet)} t={store.home.welcome} />;
}

/**
 * The fallback slide's third point says whether an account is needed: the shop config is cached, so this streams in. The
 * fallback shows when the API fails, so its streamed parts fail soft too: no point, no price, never an error page.
 */
export async function GuestPointFromConfig({ t }: { t: StoreMessages["home"] }) {
  const config = await getStoreConfig().catch(() => null);
  if (!config) return null;
  return <GuestPoint guestCheckout={config.policies.guestCheckout} t={t} />;
}

/** The lowest price of the catalog in the visitor's currency (with that currency), or null for an empty catalog. */
async function lowestInVisitorCurrency() {
  const currency = await getCurrency();
  const price = await lowestPrice(currency.code);
  return price ? { currency, price } : null;
}

/** "Starting from": the lowest price of the catalog in the visitor's currency. Nothing for an empty catalog or a failed read. */
export async function LowestPrice({ label }: { label: string }) {
  const found = await lowestInVisitorCurrency().catch(() => null);
  if (!found) return null;
  return <HeroPrice amount={found.price.gross} currency={found.price.currency} decimals={found.currency.decimals} label={label} />;
}

/** The fallback slide's price: the shop's lowest, for a retail visitor only (a merchant rank has its own prices, decision 003). */
export function FallbackPrice({ label }: { label: string }) {
  return (
    <RetailOnly as="div" fallback={<HeroPriceSpace />}>
      <Suspense fallback={<HeroPriceSpace />}>
        <LowestPrice label={label} />
      </Suspense>
    </RetailOnly>
  );
}
