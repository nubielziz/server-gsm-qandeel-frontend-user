// How the services page lays its services out (decisions 021 and 022). The server draws the cards and the group headers
// (service-groups.tsx); this file only places them: in the group order one bordered section per group, its header bar on top and
// its cards in a grid under it; in the flat view (a sort, a search) one grid. No state and no server read, so both the server and
// the feed in the browser (service-feed.tsx) draw the same markup with it.
import { Fragment } from "react";
import type { FeedSection } from "./service-feed-model";

/**
 * The cards' grid: one a row on a phone, two from `sm`, three from `lg`, four from `xl` (the page is the wide container, so a card
 * keeps about the width it has on the home page). The grid stretches the cards of a row to one height.
 */
export const SERVICE_GRID = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";

/**
 * The grid of the feed: `card-feed` makes each card fade and rise in when it arrives (globals.css "Card feed"), the cards of a row
 * one after the other. The skeletons use SERVICE_GRID alone: a placeholder does not make an entrance.
 */
export const FEED_GRID = `card-feed ${SERVICE_GRID}`;

/** The border around a group (decision 022): the header bar and the group's cards sit inside one rounded frame. */
export const GROUP_PANEL = "grid min-w-0 gap-4 rounded-panel border border-line-strong p-3 sm:p-4";

/** The header bar of a group and of its skeleton: a tinted, bordered bar across the group's frame, the "roof" its cards sit under. */
export const GROUP_HEADER =
  "flex flex-wrap items-center gap-x-3 gap-y-1 rounded-card border border-line bg-surface-muted px-4 py-3 md:px-5";

/** The space between two groups. */
export const GROUP_STACK = "grid gap-6";

function Cards({ section }: { section: FeedSection }) {
  return (
    <div className={FEED_GRID}>
      {section.cards.map((card) => (
        <Fragment key={card.id}>{card.node}</Fragment>
      ))}
    </div>
  );
}

/** The sections of the feed, in order: a bordered group each (`grouped`), or the one flat grid under its hidden heading. */
export function FeedSections({ grouped, sections }: { grouped: boolean; sections: readonly FeedSection[] }) {
  if (!grouped) {
    return (
      <div className="grid min-w-0">
        {sections.map((section, position) => (
          <Fragment key={position}>
            {section.header}
            <Cards section={section} />
          </Fragment>
        ))}
      </div>
    );
  }
  return (
    <div className={GROUP_STACK}>
      {sections.map((section, position) => (
        // The group's place in the list is part of the key: a run the API's order broke shows its group twice.
        <section key={`${section.id}:${position}`} aria-label={section.name ?? undefined} className={GROUP_PANEL}>
          {section.header}
          <Cards section={section} />
        </section>
      ))}
    </div>
  );
}
