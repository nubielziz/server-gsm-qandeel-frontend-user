"use client";
// The sideways row of a home section: a list that scrolls by itself (touch, wheel, the keys: native scroll-snap, so it works
// before and without script) with, from lg up and once the script runs, a "Scroll back" and a "Scroll forward" button over its
// ends. The script only adds the buttons: a click scrolls the row by about one view (instantly under reduced motion), a button
// hides at its end of the row, both hide when everything fits, and a hidden button is out of the tab order (its box has `hidden`). The
// items are server-rendered `li` (children), so this leaf ships no card markup. The edge logic is row-edges.ts.
// Layout: the list bleeds into the page gutters (`--gutter`) and keeps them as padding, so the first card stands on the page's
// edge at rest, a card scrolls out under the screen's edge, and a card's shadow and lift are not cut off by the scroll box.
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useRef, useSyncExternalStore, type ReactNode } from "react";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/cn";
import { rowState, rowStep, showsBack, showsForward, type RowState } from "./row-edges";

/** The row: one line of items that scrolls sideways and snaps near an item's start; the scrollbar is hidden (the buttons and touch move it). */
const ROW =
  "flex gap-4 overflow-x-auto overscroll-x-contain snap-x snap-proximity [scrollbar-width:none] [&::-webkit-scrollbar]:hidden " +
  "-my-3 py-3 px-gutter [margin-inline:calc(var(--gutter)*-1)] [scroll-padding-inline:var(--gutter)]";

/** The box of a button: half over the row's end, half in the gutter, level with the middle of the row; not under lg (touch scrolls there). */
const BUTTON_BOX = "absolute top-1/2 z-20 -mt-5.5 max-lg:hidden";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

export type ScrollRowLabels = {
  /** "Scroll back" */
  back: string;
  /** "Scroll forward" */
  forward: string;
};

export type ScrollRowProps = {
  /** One `li` per card or picture, each with its own width. */
  children: ReactNode;
  labels: ScrollRowLabels;
  /** More classes for the list: a layout that only a few items take (the columns of two or three pictures from `md`). */
  className?: string;
  /** The id of the section's heading: names the list when it takes a tab stop (`focusable`). */
  labelledBy?: string;
  /** Nothing in the row can take the keyboard's focus (pictures without a link): the list takes a tab stop, so the arrow keys scroll it. */
  focusable?: boolean;
};

export function ScrollRow({ children, labels, className, labelledBy, focusable }: ScrollRowProps) {
  const list = useRef<HTMLUListElement>(null);

  // The row's state is read from the element itself and re-read when it scrolls or any box of it changes size. The server and
  // the hydrating render answer "fits": no button until the script has measured, so both draw the same markup.
  const subscribe = useCallback((notify: () => void) => {
    const element = list.current;
    if (!element) return () => {};
    element.addEventListener("scroll", notify, { passive: true });
    const resize = new ResizeObserver(notify);
    resize.observe(element);
    for (const item of element.children) resize.observe(item);
    return () => {
      element.removeEventListener("scroll", notify);
      resize.disconnect();
    };
  }, []);
  const state = useSyncExternalStore<RowState>(
    subscribe,
    () => (list.current ? rowState(list.current) : "fits"),
    () => "fits",
  );

  const scroll = (direction: 1 | -1) => {
    const element = list.current;
    if (!element) return;
    const reduced = window.matchMedia(REDUCED_MOTION).matches;
    element.scrollBy({ left: rowStep(element.clientWidth, direction), behavior: reduced ? "auto" : "smooth" });
  };

  return (
    // `min-w-0`: as a grid item the row must scroll inside the page, not widen it. `reveal`: it fades and rises in as it scrolls
    // into view (globals.css); the cards do not reveal themselves, since a view timeline inside a sideways scroller never runs.
    <div className="reveal relative min-w-0">
      <ul
        ref={list}
        role="list"
        tabIndex={focusable ? 0 : undefined}
        aria-labelledby={focusable ? labelledBy : undefined}
        className={cn(ROW, className)}
      >
        {children}
      </ul>
      <div hidden={!showsBack(state)} className={cn(BUTTON_BOX, "-start-5.5")}>
        <IconButton label={labels.back} variant="secondary" className="shadow-raised" onClick={() => scroll(-1)}>
          <ChevronLeft aria-hidden="true" />
        </IconButton>
      </div>
      <div hidden={!showsForward(state)} className={cn(BUTTON_BOX, "-end-5.5")}>
        <IconButton label={labels.forward} variant="secondary" className="shadow-raised" onClick={() => scroll(1)}>
          <ChevronRight aria-hidden="true" />
        </IconButton>
      </div>
    </div>
  );
}
