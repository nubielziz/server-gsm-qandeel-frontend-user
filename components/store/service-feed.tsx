"use client";
// The services page's feed in the browser (decision 022). The page arrives with the first batch of the list, drawn by the server
// (24 services). When the visitor scrolls near the end of the cards on show, the feed asks the server for the next batch
// (service-feed-load.tsx: the same cards and group headers, the next `?page=` of the same list) and adds it under what is shown; a
// group that crosses two batches stays one group (service-feed-model.ts `appendBatch`). So the page no longer loads and hydrates a
// hundred cards before the visitor has seen the fourth row.
// The server's HTML is the first batch and, under it, the page links (`children`), which reach every other page of the list: that is
// what a reader of the HTML gets (a crawler), and what stands until this script runs. Once it runs, the page links give way to a
// status line ("Showing 1 to 48 of 102") and a "Load more" control, which is itself a link to the next page: a click adds the batch
// in place, and if a batch cannot be loaded (the network, a release in between) the control is left to work as the plain link it is.
// Entrance: each card fades and rises in when it comes into view (globals.css "Card feed"). Cards below the screen wait unseen
// until they are scrolled to, then enter one after the other along their row; cards on the screen at load enter with the page. No
// card is ever hidden by the stylesheet alone, in print, or under reduced motion: only this script sets a card to wait, only when
// it can also reveal it, and the rules that hide it apply only on a screen that allows motion.
// The cards themselves, their prices (the personal price slots) and their links are the server's: this file only places them.
import Link from "next/link";
import { startTransition, useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { buttonClasses } from "@/components/ui/button";
import { formatNumber } from "@/lib/format";
import { fmt } from "@/lib/i18n/define";
import { useMounted } from "@/lib/use-mounted";
import { loadServiceBatch } from "./service-feed-load";
import { appendBatch, feedCount, feedStart, type FeedBatch, type FeedQuery, type FeedState } from "./service-feed-model";
import { FeedSections } from "./service-feed-view";

export type ServiceFeedLabels = {
  /** "Showing {from} to {to} of {total}" */
  showing: string;
  /** "Load more" */
  more: string;
  /** Said while a batch loads. */
  loading: string;
  /** Said when a batch could not be added to the page. */
  failed: string;
};

export type ServiceFeedProps = {
  /** The batch the page opened with. */
  initial: FeedBatch;
  /** The list's own search parameters, to ask for its next pages. */
  query: FeedQuery;
  labels: ServiceFeedLabels;
  /** A row of card skeletons, shown under the cards while a batch loads. */
  skeleton: ReactNode;
  /** The page links: what the server's HTML has under the list, and what stands there until this script runs. */
  children: ReactNode;
};

/** How far under the screen the end of the cards is when the next batch is asked for: about one screen of cards ahead. */
const AHEAD = "0px 0px 900px 0px";
/**
 * A card enters once its top edge is this far above the bottom of the screen. The area reaches up without end, so a card the
 * visitor jumped past (the End key, a dragged scrollbar) is reported too, and never stays hidden above the screen.
 */
const INSIDE = "1000000px 0px -5% 0px";
/** The time between two cards that enter together, and how many steps the last of them waits at most. */
const STEP_MS = 45;
const MAX_STEPS = 7;

/** The cards of the feed under `root`: the children of its grids. */
const cardsOf = (root: HTMLElement) => root.querySelectorAll<HTMLElement>(".card-feed > *");

/** What is on show: the batches so far, whether the last one failed, and the first batch they started from. */
type Shown = { source: FeedBatch; feed: FeedState; failed: boolean };
const startFrom = (source: FeedBatch): Shown => ({ source, feed: feedStart(source), failed: false });

export function ServiceFeed({ initial, query, labels, skeleton, children }: ServiceFeedProps) {
  const mounted = useMounted();
  const [held, setShown] = useState<Shown>(() => startFrom(initial));
  // The server drew the page again (the currency changed, the page was refreshed): its first batch is the truth, and the feed
  // starts over from it rather than keep cards of the older answer.
  const shown = held.source === initial ? held : startFrom(initial);
  if (shown !== held) setShown(shown);
  const { feed, failed } = shown;
  const [pending, setPending] = useState(false);
  /** One batch at a time: the observer below can fire again before the pending state is drawn. */
  const busy = useRef(false);
  /** Set by "Load more": the place of the first card the batch will bring, to move the keyboard to it. */
  const focusAt = useRef<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);

  // More than one page of the list: the feed takes over from the page links.
  const paged = initial.nextPage !== null || initial.page > 1;

  const load = useCallback(() => {
    const page = shown.feed.nextPage;
    if (page === null || busy.current) return;
    busy.current = true;
    setPending(true);
    const settle = (next: FeedState | null) => {
      busy.current = false;
      // Nothing new arrived: the keyboard stays where it is.
      if (!next || feedCount(next.sections) <= feedCount(shown.feed.sections)) focusAt.current = null;
      // Drawing 24 cards is not urgent: a tap or a key meanwhile goes first.
      startTransition(() => {
        setPending(false);
        // Only one batch is ever on its way, so what was shown when it left is still shown, unless the feed started over
        // meanwhile: then this batch belongs to the older answer and is dropped.
        setShown((current) => (current !== shown ? current : next ? { ...current, feed: next } : { ...current, failed: true }));
      });
    };
    // The call itself is not wrapped in a transition, on purpose: React holds every other transition (a click on a card, a
    // chip, a page change) until an async transition ends, so the visitor's navigation would wait for the batch.
    loadServiceBatch(query, page).then(
      (batch) => settle(batch ? appendBatch(shown.feed, batch) : null),
      // The network, or a release between the page and this call: the link to the next page still works.
      () => settle(null),
    );
  }, [shown, query]);

  // Ask for the next batch when the end of the cards comes near the screen. A new observer after every batch: it reports at once
  // whether the end is still near (a tall screen, a short batch), so the feed goes on without another scroll.
  useEffect(() => {
    const mark = end.current;
    if (!mounted || failed || feed.nextPage === null || !mark || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) load();
      },
      { rootMargin: AHEAD },
    );
    observer.observe(mark);
    return () => observer.disconnect();
  }, [mounted, failed, feed.nextPage, load]);

  // The cards' entrance. A card that is under the screen when it arrives is set to wait (unseen there), and enters when it is
  // scrolled into view; a card that is on the screen keeps the entrance the stylesheet gave it. Once a card has entered it is
  // marked done, so coming back to the page (Next keeps it hidden meanwhile) does not play every entrance again.
  useEffect(() => {
    const host = root.current;
    if (!mounted || !host || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const settle = (event: AnimationEvent) => {
      const card = event.target;
      if (event.animationName === "card-in" && card instanceof HTMLElement && card.parentElement?.classList.contains("card-feed")) {
        card.dataset.reveal = "done";
      }
    };
    host.addEventListener("animationend", settle);
    const observer = new IntersectionObserver(
      (entries) => {
        let step = 0;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const card = entry.target as HTMLElement;
          observer.unobserve(card);
          // Jumped past, it is above the screen now: shown as it is, with no entrance nobody would see.
          if (entry.boundingClientRect.bottom <= 0) {
            card.dataset.reveal = "done";
            continue;
          }
          card.style.setProperty("--card-delay", `${Math.min(step, MAX_STEPS) * STEP_MS}ms`);
          card.dataset.reveal = "in";
          step += 1;
        }
      },
      { rootMargin: INSIDE },
    );
    const fold = window.innerHeight;
    for (const card of cardsOf(host)) {
      const state = card.dataset.reveal;
      if (state === "wait") observer.observe(card);
      if (state !== undefined) continue;
      if (card.getBoundingClientRect().top >= fold) {
        card.dataset.reveal = "wait";
        observer.observe(card);
      } else if (typeof card.getAnimations !== "function" || card.getAnimations().length === 0) {
        // On the screen and its entrance is over (or never ran): nothing more to play.
        card.dataset.reveal = "done";
      }
    }
    return () => {
      observer.disconnect();
      host.removeEventListener("animationend", settle);
    };
  }, [mounted, feed.sections]);

  // "Load more" stays under the cards it brings, so the keyboard would be left behind them: once the batch is in, focus goes to
  // the title of its first card (which also brings the new cards into view). A batch that arrives by scrolling moves no focus.
  useEffect(() => {
    const at = focusAt.current;
    const host = root.current;
    const card = at === null || !host ? undefined : cardsOf(host)[at];
    if (!card) return;
    focusAt.current = null;
    card.querySelector<HTMLElement>("h3 a")?.focus();
  }, [feed.sections]);

  const more = (event: MouseEvent<HTMLAnchorElement>) => {
    // After a failure, and for a click that opens a new tab or window, the link does what a link does.
    if (failed || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    // Also when a batch is already on its way (focusing the control scrolled it into view, which asked for one): that batch is
    // the one this press is waiting for, and its first card is at this same place.
    focusAt.current = feedCount(feed.sections);
    load();
  };

  const count = feedCount(feed.sections);
  const status = pending
    ? labels.loading
    : failed
      ? labels.failed
      : fmt(labels.showing, {
          from: formatNumber(feed.from),
          to: formatNumber(feed.from + count - 1),
          total: formatNumber(feed.total),
        });

  return (
    <div ref={root} className="grid min-w-0 gap-4">
      <FeedSections grouped={feed.grouped} sections={feed.sections} />
      {paged && mounted ? (
        <>
          {pending ? <div aria-hidden="true">{skeleton}</div> : null}
          <div ref={end} aria-hidden="true" />
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <p role="status" className="text-small text-ink-subtle">
              {status}
            </p>
            {feed.nextPage !== null && feed.nextHref ? (
              <Link
                href={feed.nextHref}
                prefetch={false}
                rel="next"
                aria-disabled={pending || undefined}
                onClick={more}
                className={buttonClasses({ variant: "secondary" })}
              >
                {labels.more}
              </Link>
            ) : null}
          </div>
        </>
      ) : (
        children
      )}
    </div>
  );
}
