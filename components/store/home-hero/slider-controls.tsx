// The controls over the bottom of the home slider: one thin progress segment per slide (the active one fills while the slide
// waits for the next), the counter, a pause button and the round previous / next buttons, on a dark scrim so they read on any
// banner. A view of the slider's state (home-slider.tsx): no hooks, so a test can draw it. Phones keep the segments and the
// pause button; swiping and the segments replace the round buttons there.
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import type { AnimationEventHandler } from "react";
import { cn } from "@/lib/cn";
import { fmt } from "@/lib/i18n/define";
import type { StoreMessages } from "@/lib/i18n/messages/store";
import { AUTOPLAY_MS, counterText } from "./slider-view";

export type SliderLabels = Pick<StoreMessages["home"]["slider"], "region" | "slide" | "goTo" | "previous" | "next" | "pause" | "play">;

export type SliderControlsProps = {
  titles: string[];
  active: number;
  labels: SliderLabels;
  /** The slides advance by themselves (hydrated, no reduced motion, not paused by the visitor). */
  autoplay: boolean;
  /** Autoplay waits for now (pointer over, focus inside, a drag, a hidden tab): the active segment holds where it is. */
  holding: boolean;
  /** The visitor paused it. */
  paused: boolean;
  /** Reduced motion: nothing runs, so there is nothing to pause. */
  reducedMotion: boolean;
  onGo: (index: number) => void;
  onPrevious: () => void;
  onNext: () => void;
  onTogglePause: () => void;
  /** The active segment finished filling: time for the next slide. */
  onProgressEnd: AnimationEventHandler<HTMLSpanElement>;
};

const roundButton =
  "touch-target grid size-8 shrink-0 place-items-center rounded-full transition-colors duration-(--duration-base) ease-standard [&_svg]:size-4";

export function SliderControls({ titles, active, labels, autoplay, holding, paused, reducedMotion, onGo, onPrevious, onNext, onTogglePause, onProgressEnd }: SliderControlsProps) {
  return (
    // The active segment's track is brighter than the others, so it stands out while its fill is held at the start.
    // The scrim lets clicks through to the banner; only the controls take them. Their focus ring is white, as on a dark panel.
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-linear-to-t from-inverse/80 to-transparent px-3 pt-2 sm:px-5 sm:pt-4 [--focus-ring:var(--color-on-inverse)]">
      <div className="pointer-events-auto flex items-center gap-3">
        <div className="flex min-w-0 flex-1 gap-1.5">
          {titles.map((title, i) => (
            <button
              key={i}
              type="button"
              aria-label={fmt(labels.goTo, { n: i + 1, title })}
              aria-current={i === active ? "true" : undefined}
              onClick={() => onGo(i)}
              className="group flex h-11 min-w-0 flex-1 items-center"
            >
              <span aria-hidden="true" className={cn("block h-[3px] w-full overflow-hidden rounded-full transition-[height] group-hover:h-1", i === active ? "bg-on-inverse/60" : "bg-on-inverse/30")}>
                <span
                  className={cn(
                    "block size-full origin-left rounded-full bg-on-inverse",
                    i !== active && "scale-x-0",
                    i === active && !autoplay && "scale-x-100",
                    i === active && autoplay && "animate-hero-progress",
                    i === active && autoplay && holding && "[animation-play-state:paused]",
                  )}
                  style={i === active && autoplay ? { animationDuration: `${AUTOPLAY_MS}ms` } : undefined}
                  onAnimationEnd={i === active ? onProgressEnd : undefined}
                />
              </span>
            </button>
          ))}
        </div>
        <p aria-hidden="true" className="num hidden shrink-0 text-small font-semibold text-on-inverse sm:block">
          {counterText(active, titles.length)}
        </p>
        <div className="flex shrink-0 items-center gap-2">
          {reducedMotion ? null : (
            <button
              type="button"
              aria-label={paused ? labels.play : labels.pause}
              onClick={onTogglePause}
              className={cn(roundButton, "bg-inverse/60 text-on-inverse hover:bg-inverse")}
            >
              {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
            </button>
          )}
          <button type="button" aria-label={labels.previous} onClick={onPrevious} className={cn(roundButton, "max-sm:hidden bg-plate text-on-plate hover:bg-plate-raised")}>
            <ChevronLeft aria-hidden="true" />
          </button>
          <button type="button" aria-label={labels.next} onClick={onNext} className={cn(roundButton, "max-sm:hidden bg-plate text-on-plate hover:bg-plate-raised")}>
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
