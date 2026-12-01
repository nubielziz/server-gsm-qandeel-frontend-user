// The slide the home hero shows when there are no banners to slide (none uploaded, or the read failed): the shop's own
// headline, points, price and button over the owner's `home-hero.jpg`, as one static slide with no controls, so the hero is
// never empty. It is the page's `h1`; with banners the slider's headline is read-only text instead (hero-data.tsx).
import { PackageSearch, ShieldCheck, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { BannerArt, OutlineTag, linkArrow as arrow, litSurface } from "@/components/store/banner";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Money } from "@/components/ui/money";
import { cn } from "@/lib/cn";
import type { StoreMessages } from "@/lib/i18n/messages/store";
import { sitePath } from "@/lib/site-path";

type Home = StoreMessages["home"];

/** One feature point of the hero (an icon and a short text). */
export function HeroPoint({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <li className="flex items-center gap-2 [&_svg]:size-4 [&_svg]:text-on-inverse-muted">
      {icon}
      {text}
    </li>
  );
}

/** The third point says whether an account is needed: it depends on the shop's checkout policy, so the page streams it. */
export function GuestPoint({ guestCheckout, t }: { guestCheckout: boolean; t: Home }) {
  return <HeroPoint icon={<UserRound aria-hidden="true" />} text={guestCheckout ? t.hero.pointNoAccount : t.hero.pointAccount} />;
}

/** "$0.79 Starting from": the lowest listed price in the visitor's currency (the page streams it). */
export function HeroPrice({ amount, currency, decimals, label }: { amount: string; currency: string; decimals: number; label: string }) {
  return (
    <p className="flex items-baseline gap-2.5">
      {/* The amount shows first, like the mockup; it is still read as "Starting from $0.79". */}
      <span className="text-small font-medium text-on-inverse-muted order-2">{label}</span>
      <Money amount={amount} currency={currency} decimals={decimals} className="text-stat text-on-inverse" />
    </p>
  );
}

/** Holds the line of HeroPrice while the price loads, so the button under it does not move. */
export function HeroPriceSpace() {
  return (
    <p aria-hidden="true" className="text-stat">
      &nbsp;
    </p>
  );
}

export function FallbackSlide({ t, thirdPoint, price }: { t: Home; thirdPoint: ReactNode; price: ReactNode }) {
  return (
    // From xl it fills the middle column's height like the slider; `min-h` keeps the room the old hero had.
    <Card tone="inverse" radius="card" className={cn("relative overflow-hidden lg:min-h-[25.5rem] xl:flex-1", litSurface("home-hero.jpg", "inverse"))}>
      {/* Eager instead of a preload: the largest image depends on the screen (this one from md up), and Next's image docs
          advise against `preload` then. The sizes follow the art's 60% of the column: 1px below md, where it is hidden. */}
      <BannerArt
        file="home-hero.jpg"
        alt={t.hero.artAlt}
        sizes="(min-width: 1280px) 36vw, (min-width: 1024px) 40vw, (min-width: 768px) 56vw, 1px"
        loading="eager"
        tone="inverse"
        className="hidden w-3/5 md:block"
      />
      <div className="relative flex flex-1 flex-col items-start justify-center gap-5 p-6 sm:p-8 md:max-w-[39rem] lg:p-10">
        <OutlineTag tone="inverse">{t.hero.eyebrow}</OutlineTag>
        <div className="grid gap-3">
          <h1 className="text-hero text-on-inverse">{t.hero.headline}</h1>
          <p className="text-body text-on-inverse-muted">{t.hero.subline}</p>
        </div>
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-small font-medium text-on-inverse">
          <HeroPoint icon={<ShieldCheck aria-hidden="true" />} text={t.hero.pointPay} />
          <HeroPoint icon={<PackageSearch aria-hidden="true" />} text={t.hero.pointTrack} />
          {thirdPoint}
        </ul>
        <div className="grid justify-items-start gap-4">
          {price}
          <ButtonLink href={sitePath("/services")} variant="inverse" endIcon={arrow}>
            {t.hero.cta}
          </ButtonLink>
        </div>
      </div>
    </Card>
  );
}
