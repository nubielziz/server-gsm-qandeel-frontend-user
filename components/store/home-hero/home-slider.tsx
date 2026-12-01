"use client";
// The home page's banner slider: a native scroll-snap track (a swipe works before and without script) with the controls of
// slider-controls.tsx over its bottom. The script only adds the buttons, the arrow keys, the counter and the autoplay.
// Autoplay: every slide waits AUTOPLAY_MS, shown by the active progress segment, whose end moves on (so a paused animation
// is a paused timer). It holds while the pointer is over the slider, focus is inside it, a finger is down or the tab is
// hidden; the pause button stops it for good (WCAG 2.2.2); with reduced motion it never starts. It loops.
// The slides are server-rendered children (banner-slide.tsx): this file ships no slide markup. Slides out of view are inert.
import { Children, useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { fmt } from "@/lib/i18n/define";
import { SliderControls, type SliderLabels } from "./slider-controls";
import { BANNER_RATIO, nextIndex, wrapIndex } from "./slider-view";
import { useSliderEnvironment } from "./use-slider-environment";

/** How much of a slide must be in view for it to count as the active one. */
const SEEN = 0.6;

export type HomeSliderProps = {
  /** The title of each banner, in the order of the children. */
  titles: string[];
  labels: SliderLabels;
  /** One element per banner (`BannerSlide`). */
  children: ReactNode;
};

export function HomeSlider({ titles, labels, children }: HomeSliderProps) {
  const slides = Children.toArray(children);
  const count = slides.length;
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [drag, setDrag] = useState(false);
  const { hydrated, reduced, hidden } = useSliderEnvironment();
  const autoplay = hydrated && !reduced && !paused && count > 1;
  const holding = hover || focus || drag || hidden;

  // The slide that is mostly in view is the active one, whoever moved it: a swipe, the keys, a button.
  useEffect(() => {
    const element = track.current;
    if (!element || count < 2) return;
    const seen = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.intersectionRatio >= SEEN) setActive(Number((entry.target as HTMLElement).dataset.index));
        }
      },
      { root: element, threshold: SEEN },
    );
    for (const slide of element.children) seen.observe(slide);
    return () => seen.disconnect();
  }, [count]);

  /** Brings slide `to` into view (looping). A jump of more than one slide is instant, so no slide in between is active on the way. */
  const go = (to: number) => {
    const element = track.current;
    const index = wrapIndex(to, count);
    if (!element) return;
    element.scrollTo({ left: index * element.clientWidth, behavior: reduced || Math.abs(index - active) > 1 ? "auto" : "smooth" });
    setActive(index);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === "ArrowRight") go(nextIndex(active, count));
    else if (event.key === "ArrowLeft") go(nextIndex(active, count, -1));
    else return;
    event.preventDefault();
  };

  // A finger resting on the slider does not count as hover: touch has no pointer to leave.
  const onPointerEnter = (event: PointerEvent) => {
    if (event.pointerType !== "touch") setHover(true);
  };

  const onBlur = (event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocus(false);
  };

  const onPointerDown = () => {
    setDrag(true);
    const end = () => {
      setDrag(false);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={labels.region}
      onKeyDown={onKeyDown}
      onPointerEnter={onPointerEnter}
      onPointerLeave={() => setHover(false)}
      onFocus={(event) => setFocus(event.target.matches(":focus-visible"))}
      onBlur={onBlur}
      // The spacer gives the box its height from the banner ratio; the track fills it. From xl the box also grows to the row.
      className="relative isolate overflow-hidden rounded-card bg-surface-sunken xl:flex-1"
    >
      <div aria-hidden="true" className={BANNER_RATIO} />
      <div
        ref={track}
        aria-live={autoplay && !holding ? "off" : "polite"}
        onPointerDown={onPointerDown}
        className="absolute inset-0 flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((slide, i) => (
          <div
            key={i}
            role="group"
            aria-roledescription="slide"
            aria-label={fmt(labels.slide, { n: i + 1, total: count })}
            data-index={i}
            inert={hydrated && i !== active}
            className="relative h-full basis-full shrink-0 snap-start snap-always"
          >
            {slide}
          </div>
        ))}
      </div>
      {count > 1 ? (
        <SliderControls
          titles={titles}
          active={active}
          labels={labels}
          autoplay={autoplay}
          holding={holding}
          paused={paused}
          reducedMotion={reduced}
          onGo={go}
          onPrevious={() => go(nextIndex(active, count, -1))}
          onNext={() => go(nextIndex(active, count))}
          onTogglePause={() => setPaused((value) => !value)}
          onProgressEnd={() => autoplay && go(nextIndex(active, count))}
        />
      ) : null}
    </div>
  );
}
