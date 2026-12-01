// The home page's hero row (owner's reference, 2026-12-01). From xl (container "wide") three columns: Top Categories (14rem),
// the banner slider with the shortcut bar under it, and the welcome card with the quick links (15.25rem), the side columns
// exactly as tall as the middle one. Without categories the first column is empty and has no width, so the middle grows. From
// lg: the middle and the right column; below lg everything stacks: banner, shortcuts, welcome card, quick links in a 2 x 2 grid.
// The banners and categories are cached reads (part of the prerendered page); the welcome card reads the visitor's session
// and streams in. Each waits behind a skeleton of its own size. No banner: the shop's own hero slide takes the slider's place.
import { Suspense } from "react";
import { store } from "@/lib/i18n/messages/store";
import { ActionBar } from "./action-bar";
import { FallbackSlide } from "./fallback-slide";
import { FallbackPrice, GuestPointFromConfig, HeroBanners, HeroCategories, HeroWelcome } from "./hero-data";
import { QuickLinks } from "./quick-links";
import { HeroSliderSkeleton } from "./slider-skeleton";
import { TopCategoriesSkeleton } from "./top-categories";
import { WelcomeCardSkeleton } from "./welcome-card";

export function HomeHeroRow() {
  const t = store.home;
  const fallback = (
    <FallbackSlide
      t={t}
      thirdPoint={
        <Suspense fallback={<li aria-hidden="true" className="h-[1lh] w-36 rounded-badge bg-inverse-raised" />}>
          <GuestPointFromConfig t={t} />
        </Suspense>
      }
      price={<FallbackPrice label={t.hero.from} />}
    />
  );
  return (
    // The first column is `auto`: the categories' own width, or none. The gaps to its neighbours are margins (xl), so an
    // empty first column leaves no gap behind; the other two columns are placed by number, so they stay put without it.
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_15.25rem] xl:grid-cols-[auto_minmax(0,1fr)_15.25rem] xl:gap-x-0">
      <Suspense fallback={<TopCategoriesSkeleton />}>
        <HeroCategories />
      </Suspense>
      <div className="flex min-w-0 flex-col gap-3 xl:col-start-2 xl:me-3">
        <Suspense fallback={<HeroSliderSkeleton />}>
          <HeroBanners t={t} fallback={fallback} />
        </Suspense>
        <ActionBar t={t.actions} />
      </div>
      <div className="flex min-w-0 flex-col gap-3 xl:col-start-3">
        <Suspense fallback={<WelcomeCardSkeleton />}>
          <HeroWelcome />
        </Suspense>
        <QuickLinks t={t.quickLinks} />
      </div>
    </div>
  );
}
