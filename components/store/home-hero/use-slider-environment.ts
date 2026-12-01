// What the slider asks of the browser: whether the page is hydrated (before that nothing is inert and nothing autoplays),
// whether the visitor prefers reduced motion (then it never autoplays) and whether the tab is hidden (then it holds).
// The server and the first client render answer "not hydrated, not reduced, visible", so both draw the same markup.
import { useSyncExternalStore } from "react";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

const never = () => () => {};

function onReducedMotion(notify: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

function onVisibility(notify: () => void) {
  document.addEventListener("visibilitychange", notify);
  return () => document.removeEventListener("visibilitychange", notify);
}

export function useSliderEnvironment() {
  const hydrated = useSyncExternalStore(never, () => true, () => false);
  const reduced = useSyncExternalStore(onReducedMotion, () => window.matchMedia(REDUCED_MOTION).matches, () => false);
  const hidden = useSyncExternalStore(onVisibility, () => document.hidden, () => false);
  return { hydrated, reduced, hidden };
}
