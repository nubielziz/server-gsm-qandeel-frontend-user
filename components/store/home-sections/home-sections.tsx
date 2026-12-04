// The sections staff manage on the home page, below the hero and the brand tiles (shop decision 019): `HomeSections` reads them
// (a Server Component the page puts behind ONE <Suspense>), `HomeSectionList` draws them, `HomeSectionsSkeleton` holds their
// place. Each section is a services row (services-section.tsx) or a pictures row (images-section.tsx), in the server's order.
// The read is the cached `listHomeSections` in the visitor's currency (so the cookie is read: hence the boundary), checked by
// `readHomeSections` (lib/store/home-sections.ts). It fails soft like the hero's banners: a failed read (the API not updated yet,
// the network) shows no sections, and since the read throws it is not cached as an answer, so the next request asks again.
import { serviceCardLabels } from "@/components/store/card-labels";
import { ServiceCardSkeleton, type ServiceCardLabels } from "@/components/store/service-card";
import { Skeleton } from "@/components/ui/skeleton";
import { listHomeSections } from "@/lib/api/public";
import { getCurrency } from "@/lib/currency";
import { common } from "@/lib/i18n/messages/common";
import { store } from "@/lib/i18n/messages/store";
import { readHomeSections, type HomeSectionView } from "@/lib/store/home-sections";
import { ImagesSection } from "./images-section";
import { ServicesSection } from "./services-section";

export type HomeSectionListProps = {
  sections: readonly HomeSectionView[];
  /** Display decimals of the visitor's currency. */
  decimals: number;
  cardLabels: ServiceCardLabels;
};

/** The sections, one after the other (each is a grid item of the page, so the page's gap spaces them). */
export function HomeSectionList({ sections, decimals, cardLabels }: HomeSectionListProps) {
  const t = store.home.sections;
  return (
    <>
      {sections.map((section) =>
        section.kind === "services" ? (
          <ServicesSection key={section.id} section={section} decimals={decimals} cardLabels={cardLabels} t={t} />
        ) : (
          <ImagesSection key={section.id} section={section} t={t} />
        ),
      )}
    </>
  );
}

/** The staff's sections in the visitor's currency; nothing when there are none or the read fails. */
export async function HomeSections() {
  const currency = await getCurrency();
  const sections = readHomeSections(await listHomeSections(currency.code).catch(() => []));
  if (sections.length === 0) return null;
  return <HomeSectionList sections={sections} decimals={currency.decimals} cardLabels={serviceCardLabels(store, common)} />;
}

/** The cards one skeleton row holds: more than a wide screen shows, cut by the row's box. */
const SKELETON_CARDS = 6;

/** A heading and a row of card skeletons of the real size, for each of the `rows` the sections will probably be. */
export function HomeSectionsSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} aria-hidden="true" className="grid min-w-0 gap-4">
          <div className="text-heading">
            <Skeleton className="h-[1lh] w-48" />
          </div>
          <div className="-my-3 flex gap-4 overflow-hidden px-gutter py-3 [margin-inline:calc(var(--gutter)*-1)]">
            {Array.from({ length: SKELETON_CARDS }, (_, i) => (
              <div key={i} className="grid w-[15rem] shrink-0 sm:w-[17rem]">
                <ServiceCardSkeleton />
              </div>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}
