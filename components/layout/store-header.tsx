// StoreHeader (mockup "E-Commerce"): logo, search, currency, account area, then a nav row (the service-type links "IMEI services",
// "Server services", "Rent services", "File services" and "Remote services", and the other links) whose black pill marks the current page's
// link and slides to the next one (components/layout/nav-row.tsx); on pages without a current link (the home page) it is
// hidden. "All services" and "All categories" left the row on 2026-12-01 (owner); the phone drawer keeps both.
// A type link opens the catalog filtered to that type (`/services?type=imei`...). Its path is the one of "All services",
// so the mark also reads the `type` parameter (NavLink `param` / `exceptParam`, active-path.ts): the type link is
// current for exactly that one type, "All services" for the catalog without a type or with two or more, never both.
// From `xl` the type links read "IMEI services"; between `lg` and `xl` the row is tight and they read "IMEI" (the word
// "services" stays in the accessible name).
// Which type links show, and whether "Help center" shows, are shop settings that staff switch in the console (decisions 014 and 015):
// the header reads them with the cached public config (`getShopSettings`, lib/store), so it stays a static shell. A type staff hid is
// in neither the row nor the drawer, and "All services" gives way to the types that are drawn only. With the Help Center off its link
// is gone from the row and the drawer (Support stays).
// There is no cart, no favourites, no bell and no social sign-in (the API has none).
// Mobile: a compact bar (logo, search toggle, account, menu button) and a start-side drawer with the nav, the same
// categories in a `<details>` block, and a bottom row with the currency picker and the theme switch. The theme switch is
// beside the currency picker on the desktop bar and inside the drawer on phones: the compact bar has no room for a fifth
// button (the logo's box sizes keep four controls inside 345 px, see components/layout/logo.tsx).
// Static shell: only the account area and the currency picker read request data, each inside its own <Suspense>. The
// categories are a cached catalog read (components/layout/category-menu.tsx): a change shows when the cache turns over.
// The drawer's "All services" link uses `prefetch={true}`: its prefetch carries the catalog's first page (cached, URL data),
// so the list shows at once on the click (plan P3.1, Next docs "Optimizing prefetching"). It is not in the viewport while
// the drawer is closed, so it costs a server render only when seen.
// Search (feature 29, backend plan §7): each copy of the search form (desktop bar, phone row) is wrapped in a
// SearchEnhancer, which turns it into the search combobox on the first interaction (without JavaScript it stays a plain
// GET form). The phone copy carries `autofocus`, so the row's popover focuses it inside
// the tap (a phone then opens its keyboard).
import { ClipboardList, Headset, LayoutGrid, LifeBuoy } from "lucide-react";
import { serviceTypeIcons } from "@/components/store/service-art";
import type { ServiceType } from "@/lib/api/types";
import { sitePath } from "@/lib/site-path";
import { getShopSettings } from "@/lib/store/read-shop-settings";
import { common } from "@/lib/i18n/messages/common";
import { search as searchMessages } from "@/lib/i18n/messages/search";
import { SearchInput } from "@/components/ui/search-input";
import { SearchEnhancer } from "@/components/search/search-enhancer";
import type { SearchComboboxLabels } from "@/components/search/search-combobox";
import { AccountArea } from "./account-area";
import { CategoryDrawerList, loadMenuCategories } from "./category-menu";
import { CurrencySwitcherSlot } from "./currency-switcher-slot";
import { Logo } from "./logo";
import { LogoStrip } from "./logo-strip";
import { NavLink } from "./nav-link";
import { StoreHeaderFrame } from "./store-header-frame";
import { ThemeToggle } from "./theme-toggle";

// The nav row's items. Colours, hover and the selected look are `.nav-item` in globals.css (they depend on the pill's
// state); one weight for every link, so selecting one never changes the row's widths. 44 px high; from
// `xl` the text is a step larger (owner, 2026-12-01; below it the row is tight).
const navLinkClasses =
  "nav-item relative inline-flex h-11 items-center gap-2 rounded-full px-3 text-body font-medium xl:px-4 xl:text-subheading xl:font-medium " +
  "[&_svg]:size-4 [&_svg]:shrink-0 xl:[&_svg]:size-5";

const drawerLinkClasses =
  "flex min-h-12 items-center gap-3 rounded-control px-3 text-body font-semibold text-ink transition-colors hover:bg-surface-muted " +
  "aria-[current=page]:bg-surface-sunken [&_svg]:size-5 [&_svg]:text-ink-muted";

/** Query parameter of the catalog that holds the service type (the catalog page reads `type`, components/store/service-list.tsx). */
const TYPE_PARAM = "type";

/** The catalog filtered to one type. */
const typeHref = (type: ServiceType) => sitePath(`/services?${TYPE_PARAM}=${type}`);

/** The shop header. Render it in the (store) layout; it needs no props. */
export async function StoreHeader() {
  const t = common;
  const s = searchMessages;
  const [categories, shop] = await Promise.all([loadMenuCategories(), getShopSettings()]);
  const p = (path: string) => sitePath(path);
  // The types on show, in the row's order (the owner's order, not the catalog's): `shop.serviceTypes` is already in it.
  const navTypes = shop.serviceTypes;

  // The combobox's texts (it is a Client Component: it gets only the strings it shows).
  const labels: SearchComboboxLabels = {
    label: s.label,
    suggestions: s.suggestions,
    services: s.services,
    filters: s.filters,
    recent: s.recent,
    clearRecent: s.clearRecent,
    popular: s.popular,
    fill: s.fill,
    didYouMean: s.didYouMean,
    taxNote: s.taxNote,
    status: s.status,
    country: s.country,
    brand: s.brand,
    network: s.network,
    category: s.category,
    inStock: t.availability.inStock,
    onRequest: t.availability.onRequest,
  };
  const searchCopy = (phone: boolean) => {
    const field = (
      <SearchInput
        action={p("/services")}
        label={t.header.searchLabel}
        placeholder={t.header.searchPlaceholder}
        submitLabel={t.actions.search}
        enhance
        autoFocus={phone}
      />
    );
    return (
      <SearchEnhancer labels={labels} paths={{ results: p("/services") }}>
        {field}
      </SearchEnhancer>
    );
  };

  /** "All services" gives way to a type link when the URL is the catalog with exactly one of the types that are drawn. */
  const exceptTypes = { name: TYPE_PARAM, oneOf: navTypes };
  const typeLabels = t.nav.typeLinks;

  const nav = (
    <>
      {/* Text only: the row is tight. "services" is hidden below `xl` for sighted visitors (sr-only keeps it in the
          accessible name; the no-break space keeps the name "IMEI services" and the gap at `xl`). One inner span, so
          the link's flex gap does not open between the two words. */}
      {navTypes.map((type) => (
        <NavLink key={type} href={typeHref(type)} param={{ name: TYPE_PARAM, is: type }} className={navLinkClasses}>
          <span>
            {typeLabels[type].short}
            <span className="max-xl:sr-only">&nbsp;{typeLabels[type].rest}</span>
          </span>
        </NavLink>
      ))}
      <NavLink href={p("/account/orders")} className={navLinkClasses}>
        {t.nav.myOrders}
      </NavLink>
      {shop.helpCenter ? (
        <NavLink href={p("/help")} className={navLinkClasses}>
          {t.nav.help}
        </NavLink>
      ) : null}
      <span className="ms-auto" />
      <NavLink href={p("/support")} className={navLinkClasses}>
        <Headset aria-hidden="true" />
        {t.nav.support}
      </NavLink>
    </>
  );

  const drawerContent = (
    <div className="grid gap-6">
      <nav aria-label={t.nav.label} className="grid gap-1">
        <NavLink href={p("/services")} exceptParam={exceptTypes} prefetch className={drawerLinkClasses}>
          <LayoutGrid aria-hidden="true" />
          {t.nav.allServices}
        </NavLink>
        {navTypes.map((type) => {
          const Icon = serviceTypeIcons[type];
          return (
            <NavLink key={type} href={typeHref(type)} param={{ name: TYPE_PARAM, is: type }} className={drawerLinkClasses}>
              <Icon aria-hidden="true" />
              {typeLabels[type].short} {typeLabels[type].rest}
            </NavLink>
          );
        })}
        <CategoryDrawerList categories={categories} label={t.nav.categories} summaryClassName={drawerLinkClasses} />
        <NavLink href={p("/account/orders")} className={drawerLinkClasses}>
          <ClipboardList aria-hidden="true" />
          {t.nav.myOrders}
        </NavLink>
        {shop.helpCenter ? (
          <NavLink href={p("/help")} className={drawerLinkClasses}>
            <LifeBuoy aria-hidden="true" />
            {t.nav.help}
          </NavLink>
        ) : null}
        <NavLink href={p("/support")} className={drawerLinkClasses}>
          <Headset aria-hidden="true" />
          {t.nav.support}
        </NavLink>
      </nav>
      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <CurrencySwitcherSlot />
        <ThemeToggle label={t.theme.dark} />
      </div>
    </div>
  );

  return (
    <StoreHeaderFrame
      strip={<LogoStrip label={t.logoStrip} />}
      logo={<Logo tagline />}
      search={searchCopy(false)}
      searchPhone={searchCopy(true)}
      switchers={
        <>
          <CurrencySwitcherSlot />
          <ThemeToggle label={t.theme.dark} />
        </>
      }
      account={<AccountArea />}
      nav={nav}
      drawerContent={drawerContent}
      labels={{
        openSearch: t.header.openSearch,
        closeSearch: t.header.closeSearch,
        openMenu: t.header.openMenu,
        menuTitle: t.nav.menu,
      }}
    />
  );
}
