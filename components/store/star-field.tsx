"use client";
// A field of small stars behind a page, which the visitor can touch (decision 023). The stars drift slowly and twinkle, the page's
// scroll shifts them a little, and the mouse (or a finger held on the screen) brightens the stars near it, leans them toward it and
// joins them with thin lines. Under reduced motion it is one still picture.
// Put it as the first child of a page's wrapper. The wrapper must be `position: relative` with `isolation: isolate`: `glow-page` is
// (globals.css), and anything else gets the classes `relative isolate`. The field fills the wrapper and sits behind its content.
// It is decoration only: `aria-hidden`, no text, and it takes no input (`pointer-events: none`), so a link or a button over it works
// as if it were not there. The rules live in star-field-model.ts (where a star is, what the pointer does), star-field-run.ts (the
// canvas, the listeners and the frame loop), globals.css "Star field" (the sticky canvas and the colour tokens) and decision 023.
// The loop starts when the leaf mounts and stops when it unmounts: React unmounts the effects of a page Next keeps hidden, so a hidden
// page runs nothing. This is the one client part of the field; the page that holds it stays a Server Component.
import { useEffect, useRef } from "react";
import { runStarField } from "./star-field-run";

/**
 * The interactive star field behind a page.
 *
 * Why: the owner asked for a background "like a galaxy" that reacts to touch on the home page, the services page and a service's page.
 *
 * @returns an `aria-hidden` wrapper (`.star-field`) holding one canvas; the canvas is drawn by `runStarField` once the page is in the browser
 */
export function StarField() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => (canvas.current ? runStarField(canvas.current) : undefined), []);
  return (
    <div aria-hidden="true" className="star-field">
      <canvas ref={canvas} />
    </div>
  );
}
