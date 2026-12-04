// A services section of the home page: its title, "View all" when the services have a catalog page, and the full service cards
// side by side in one line that scrolls sideways (scroll-row.tsx). The cards are the ones of the catalog, so the price (a slot
// of the personal price layer, decision 003), the art and the quick view work as everywhere. A card has a fixed width: 15rem on
// phones, 17rem from `sm`, so four to five show on a wide screen. No card is `priority`: the hero owns the page's LCP.
import { Section } from "@/components/layout/container";
import { ServiceCard, type ServiceCardLabels } from "@/components/store/service-card";
import type { StoreMessages } from "@/lib/i18n/messages/store";
import type { ServicesSectionView } from "@/lib/store/home-sections";
import { ScrollRow } from "./scroll-row";
import { sectionHeadingId } from "./section-id";
import { ViewAll } from "./view-all";

export type ServicesSectionProps = {
  section: ServicesSectionView;
  /** Display decimals of the visitor's currency. */
  decimals: number;
  cardLabels: ServiceCardLabels;
  t: StoreMessages["home"]["sections"];
};

export function ServicesSection({ section, decimals, cardLabels, t }: ServicesSectionProps) {
  return (
    // `min-w-0`: a grid item of the page must not grow with its row. The title is typed by staff and may run either way (`bdi`).
    <Section
      reveal
      className="min-w-0"
      headingId={sectionHeadingId(section.id)}
      title={<bdi>{section.title}</bdi>}
      actions={section.viewAll ? <ViewAll href={section.viewAll} /> : undefined}
    >
      <ScrollRow labels={{ back: t.scrollBack, forward: t.scrollForward }}>
        {section.services.map((service) => (
          // A grid item stretches its card to the height of the tallest of the row.
          <li key={service.id} className="grid w-[15rem] shrink-0 snap-start sm:w-[17rem]">
            <ServiceCard service={service} decimals={decimals} labels={cardLabels} />
          </li>
        ))}
      </ScrollRow>
    </Section>
  );
}
