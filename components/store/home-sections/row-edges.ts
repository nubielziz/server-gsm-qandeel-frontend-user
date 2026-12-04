// The edge logic of a sideways row (scroll-row.tsx), kept pure so a test can draw it: where the row stands, which of the two
// buttons over its ends show, and how far a click moves it. No hooks, no reads: unit-tested (row-edges.test.ts).

/** What a scroll container reports about itself (an element has all three). */
export type RowMetrics = { scrollLeft: number; scrollWidth: number; clientWidth: number };

/** `fits`: nothing to scroll to; `start` and `end`: at that end; `middle`: room on both sides. */
export type RowState = "fits" | "start" | "middle" | "end";

/** Pixels under which the row counts as at an end: layouts and zoom round a scroll position to a fraction of a pixel. */
export const EDGE_TOLERANCE = 1;

/** How much of a view a click moves the row: a little less than one, so the card at the edge stays in sight. */
export const STEP_RATIO = 0.9;

/** Where the row stands. A row whose content is no wider than its box (or by less than the tolerance) fits. */
export function rowState({ scrollLeft, scrollWidth, clientWidth }: RowMetrics): RowState {
  const room = scrollWidth - clientWidth;
  if (room <= EDGE_TOLERANCE) return "fits";
  if (scrollLeft <= EDGE_TOLERANCE) return "start";
  if (scrollLeft >= room - EDGE_TOLERANCE) return "end";
  return "middle";
}

/** The "Scroll back" button shows when there is something before the view. */
export function showsBack(state: RowState): boolean {
  return state === "middle" || state === "end";
}

/** The "Scroll forward" button shows when there is something after the view. */
export function showsForward(state: RowState): boolean {
  return state === "start" || state === "middle";
}

/** The distance one click scrolls the row by: about one view of it, forward (`1`) or back (`-1`); never 0. */
export function rowStep(clientWidth: number, direction: 1 | -1): number {
  return direction * Math.max(1, Math.round(clientWidth * STEP_RATIO));
}
