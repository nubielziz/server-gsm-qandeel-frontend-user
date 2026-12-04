// The star field in the browser (decision 023): everything that touches the page. It reads the colours from the canvas's CSS
// (`--star`, `--star-accent`, `--star-strength`, globals.css "Star field"), sizes the canvas to its CSS box, listens for the mouse and
// for touches, runs the frame loop, draws, and stops itself when nobody can see it. The rules of the look (where a star is, what the
// pointer does to it, which stars carry a halo) are in star-field-model.ts; the leaf that calls `runStarField` is star-field.tsx.
// No React here, and no "use client": only that leaf imports this file, in an effect, so it never runs on the server.
// - The field takes no input. Its listeners sit on `window`, all passive, and the canvas itself has `pointer-events: none`.
// - Mouse: `pointermove` brightens and pulls the stars near it and joins them with thin lines. Touch uses touch events instead, because
//   the browser cancels pointer events as soon as it starts to scroll: a finger held on the screen acts like the mouse. A click or a
//   tap does nothing.
// - The loop runs at the screen's rate while something changes fast (the pointer moved in the last 300 ms or is easing in or out, the
//   page was scrolled in the last 200 ms) and at 30 frames a second otherwise. It stops while the tab is hidden or the canvas is off
//   screen, and the time it counts (`seconds`) does not advance meanwhile, so nothing jumps when it starts again.
// - Reduced motion: one still frame (time 0, no scroll, no pointer), redrawn only on a resize or a theme change; no pointer
//   or touch listener and no loop. Switching the setting while the page is open switches modes.
// - Tests can read `data-stars` (how many stars) and `data-motion` ("on" or "still") on the canvas.
import { subscribeTheme } from "@/lib/theme/theme";
import {
  IDLE_GAP_MS,
  SKY_SEED,
  makeStars,
  mulberry32,
  nearPointer,
  placeStar,
  pulled,
  starCount,
  starHalo,
  starLinks,
  starLook,
  twinkle,
  type NearPoint,
  type Pointer,
  type Star,
} from "./star-field-model";

/** How long, in ms, the field keeps its full frame rate after the page last scrolled (the stars shift as it scrolls). */
const SCROLL_ACTIVE_MS = 200;
/** The same after the pointer last moved: a mouse that rests on the page keeps its lines, at the idle rate. */
const MOVE_ACTIVE_MS = 300;
/** How long the pointer's strength takes to ease in when it arrives, and to ease out when it leaves, in ms. */
const EASE_IN_MS = 250;
const EASE_OUT_MS = 600;
/** The longest step of time a frame counts, in ms: a slow frame (or the first one after a pause) never makes the stars jump. */
const MAX_STEP_MS = 100;
/** Frames arrive a hair early or late of the 33 ms gap: without this slack every other idle frame would slip to the third (20 a second). */
const FRAME_SLACK_MS = 4;
/** The largest pixel ratio the canvas is drawn at: a ratio of 3 would cost more than twice the pixels for stars nobody can tell apart. */
const MAX_DPR = 2;
/** The share of their own light (and the theme's strength) at which the pointer's lines are drawn. */
const LINE_ALPHA = 0.9;
/** The halo's picture: its side in px, and how it is built (discs of one colour, each a little smaller, laid one on another). */
const GLOW_PX = 64;
const GLOW_STEPS = 24;
const GLOW_STEP_ALPHA = 0.1;

/**
 * A soft round light in one colour: strongest at its centre, fading to nothing at its edge. It is drawn once per colour and then
 * stamped behind each bright star, which costs far less than a gradient per star per frame. It is built from discs of the theme's
 * own colour, so no colour is written here.
 */
function glowOf(tint: string): HTMLCanvasElement | null {
  const picture = document.createElement("canvas");
  picture.width = GLOW_PX;
  picture.height = GLOW_PX;
  const pen = picture.getContext("2d");
  if (!pen || !tint) return null;
  const half = GLOW_PX / 2;
  pen.fillStyle = tint;
  pen.globalAlpha = GLOW_STEP_ALPHA;
  for (let step = 0; step < GLOW_STEPS; step += 1) {
    // The discs shrink fast at first (the cube), so most of them pile up near the centre: a bright core and a long faint edge.
    pen.beginPath();
    pen.arc(half, half, half * (1 - step / GLOW_STEPS) ** 3, 0, 2 * Math.PI);
    pen.fill();
  }
  return picture;
}

/** The pointer in viewport px (the position the events give); `on` says whether a mouse is over the page or a finger is on it. */
type Held = { x: number; y: number; on: boolean };

/**
 * Starts the star field on a canvas and returns the function that stops everything it started.
 *
 * Why: the owner asked for a background the visitor can touch (decision 023). It stands behind the home page, the services page and a
 * service's page, and never takes input or covers content.
 *
 * @param canvas the field's canvas (`.star-field > canvas`); its CSS box is the size of one screen
 * @returns the stop function: it cancels the frame, disconnects both observers, removes every listener (including the two media query
 *   ones), and unsubscribes from the theme. A no-op when the browser gives no 2D context.
 * @sideEffects sets `data-stars` and `data-motion` on the canvas; sets its pixel size; paints it
 */
export function runStarField(canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => undefined;

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const coarseQuery = window.matchMedia("(pointer: coarse)");

  // What the theme says (read again whenever the theme changes). An empty colour draws nothing.
  let colour = "";
  let accent = "";
  let tone = 1;
  // The halo's picture in each of the two colours (made again when the theme changes).
  let glow: HTMLCanvasElement | null = null;
  let accentGlow: HTMLCanvasElement | null = null;
  // The canvas's size in CSS px and its stars.
  let width = 0;
  let height = 0;
  let stars: Star[] = [];
  // Motion: still under reduced motion, and what the visitor does.
  let still = motionQuery.matches;
  const held: Held = { x: 0, y: 0, on: false };
  /** How much the pointer counts now, 0 to 1: it eases toward 1 while `held.on` and toward 0 otherwise. */
  let level = 0;
  // The loop.
  let frame = 0;
  let seconds = 0;
  let last = 0;
  let drawn = 0;
  let lastScroll = window.scrollY;
  let scrolledAt = -Infinity;
  let movedAt = -Infinity;
  // Whether anyone can see the canvas.
  let onScreen = true;
  let unlisten: (() => void) | null = null;

  /** Reads the three colour tokens of the canvas's CSS. */
  const readColours = () => {
    const style = getComputedStyle(canvas);
    colour = style.getPropertyValue("--star").trim();
    accent = style.getPropertyValue("--star-accent").trim();
    const number = Number.parseFloat(style.getPropertyValue("--star-strength"));
    tone = Number.isFinite(number) ? number : 1;
    glow = glowOf(colour);
    accentGlow = glowOf(accent);
  };

  /** Draws one frame: the stars (the bright ones with a halo), then the pointer's lines. `moving` false is the still picture. */
  const paint = (moving: boolean) => {
    ctx.clearRect(0, 0, width, height);
    if (width <= 0 || height <= 0 || !colour || !accent) return;
    const rect = moving ? canvas.getBoundingClientRect() : null;
    // The moving sky is laid out on the screen, not on the canvas: a star's place is where it stands in the viewport, and the frame
    // is drawn shifted by where the canvas is. The canvas sticks to the top of the screen for most of the page, but at the page's
    // top it starts under the site's header and at its end it scrolls away; laid out on the screen, the stars keep one speed
    // through both (else they would ride with the page there and seem to brake when the canvas sticks).
    const left = rect?.left ?? 0;
    const top = rect?.top ?? 0;
    const pointer: Pointer | null = moving && level > 0 ? { x: held.x - left, y: held.y, strength: level } : null;
    const time = moving ? seconds : 0;
    const scroll = moving ? window.scrollY : 0;

    ctx.save();
    ctx.translate(0, -top);
    // The stars the pointer may join with lines: filled only while there is a pointer.
    const places: NearPoint[] = [];
    for (const star of stars) {
      const base = placeStar(star, width, height, time, scroll);
      const near = pointer ? nearPointer(base, pointer) : 0;
      const place = pointer ? pulled(base, pointer) : base;
      if (pointer) places.push({ x: place.x, y: place.y, near });
      const look = starLook(star, twinkle(star, time), near, tone);
      if (look.alpha <= 0) continue;
      ctx.fillStyle = star.accent ? accent : colour;
      const halo = starHalo(look);
      const light = star.accent ? accentGlow : glow;
      if (halo && light) {
        ctx.globalAlpha = halo.alpha;
        ctx.drawImage(light, place.x - halo.radius, place.y - halo.radius, 2 * halo.radius, 2 * halo.radius);
      }
      ctx.globalAlpha = look.alpha;
      ctx.beginPath();
      ctx.arc(place.x, place.y, look.radius, 0, 2 * Math.PI);
      ctx.fill();
    }

    if (pointer) {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1;
      for (const link of starLinks(places)) {
        ctx.globalAlpha = LINE_ALPHA * link.alpha * tone;
        ctx.beginPath();
        ctx.moveTo(places[link.a].x, places[link.a].y);
        ctx.lineTo(places[link.b].x, places[link.b].y);
        ctx.stroke();
      }
    }

    ctx.restore();
    ctx.globalAlpha = 1;
  };

  /** Draws the frame that belongs to the mode now (a still picture, or the moving one at this moment). */
  const paintNow = () => paint(!still);

  /** The loop runs only in motion mode, with the tab shown and the canvas on screen. */
  const running = () => !still && onScreen && !document.hidden;

  const tick = () => {
    frame = 0;
    if (!running()) return;
    frame = requestAnimationFrame(tick);
    const now = performance.now();
    const step = Math.min(now - last, MAX_STEP_MS);
    last = now;
    seconds += step / 1000;
    // The pointer eases in over about 250 ms and out over about 600 ms.
    level = held.on ? Math.min(1, level + step / EASE_IN_MS) : Math.max(0, level - step / EASE_OUT_MS);
    if (window.scrollY !== lastScroll) {
      lastScroll = window.scrollY;
      scrolledAt = now;
    }
    // Full rate while something changes fast: the pointer moves or eases in or out, the page scrolls.
    const easing = held.on ? level < 1 : level > 0;
    const active = easing || now - movedAt < MOVE_ACTIVE_MS || now - scrolledAt < SCROLL_ACTIVE_MS;
    if (!active && now - drawn < IDLE_GAP_MS - FRAME_SLACK_MS) return;
    drawn = now;
    paint(true);
  };

  /** Starts the loop when it should run and is not running; stops it when it should not and is. */
  const sync = () => {
    if (running()) {
      if (frame === 0) {
        // The time the loop was away does not count.
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    } else if (frame !== 0) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };

  /** Sizes the canvas to its CSS box, and makes the stars the box holds (the same sky: only the count can change it). */
  const fit = () => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const pixelsWide = Math.round(width * ratio);
    const pixelsHigh = Math.round(height * ratio);
    // Setting a size clears the canvas, so it is set only when it changes.
    if (canvas.width !== pixelsWide) canvas.width = pixelsWide;
    if (canvas.height !== pixelsHigh) canvas.height = pixelsHigh;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const count = starCount(width, height, coarseQuery.matches);
    if (count !== stars.length) stars = makeStars(count, mulberry32(SKY_SEED));
    canvas.dataset.stars = String(stars.length);
    paintNow();
  };

  /** Registers every pointer and touch listener (motion mode only) and returns the function that removes them. */
  const listen = (): (() => void) => {
    const passive = { passive: true } as const;
    const root = document.documentElement;
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      held.x = event.clientX;
      held.y = event.clientY;
      held.on = true;
      movedAt = performance.now();
    };
    const onLeave = (event: PointerEvent) => {
      if (event.pointerType !== "touch") held.on = false;
    };
    const onBlur = () => {
      held.on = false;
    };
    const onTouchStart = (event: TouchEvent) => {
      const first = event.touches[0];
      if (!first) return;
      held.x = first.clientX;
      held.y = first.clientY;
      held.on = true;
      movedAt = performance.now();
    };
    const onTouchMove = (event: TouchEvent) => {
      const first = event.touches[0];
      if (!first) return;
      held.x = first.clientX;
      held.y = first.clientY;
      movedAt = performance.now();
    };
    const onTouchEnd = (event: TouchEvent) => {
      // A finger that stays (the other one of two lifted) keeps the pointer, at its own place.
      const first = event.touches[0];
      held.on = first !== undefined;
      if (!first) return;
      held.x = first.clientX;
      held.y = first.clientY;
    };
    window.addEventListener("pointermove", onMove, passive);
    root.addEventListener("pointerleave", onLeave, passive);
    window.addEventListener("blur", onBlur, passive);
    window.addEventListener("touchstart", onTouchStart, passive);
    window.addEventListener("touchmove", onTouchMove, passive);
    window.addEventListener("touchend", onTouchEnd, passive);
    window.addEventListener("touchcancel", onTouchEnd, passive);
    return () => {
      window.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
    };
  };

  /** Applies the reduced-motion setting: still mode has no listeners and no loop; motion mode has both. */
  const applyMotion = () => {
    still = motionQuery.matches;
    canvas.dataset.motion = still ? "still" : "on";
    unlisten?.();
    unlisten = null;
    held.on = false;
    level = 0;
    if (!still) unlisten = listen();
    sync();
    paintNow();
  };

  const onTheme = () => {
    readColours();
    paintNow();
  };

  // Resize: the canvas's own box. Without a ResizeObserver, the window's size is the best sign there is.
  const sizeWatcher = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
  if (sizeWatcher) {
    // The canvas's size in the screen's own pixels changes with its box and with the pixel ratio (a window dragged to a sharper
    // screen, a zoom): watching that keeps the picture sharp. A browser that cannot watch it watches the box.
    try {
      sizeWatcher.observe(canvas, { box: "device-pixel-content-box" });
    } catch {
      sizeWatcher.observe(canvas);
    }
  }
  if (!sizeWatcher) window.addEventListener("resize", fit);
  // Seen: an observer says when the canvas leaves the screen (with no observer, only a hidden tab pauses the loop).
  const seenWatcher =
    typeof IntersectionObserver === "undefined"
      ? null
      : new IntersectionObserver((entries) => {
          const latest = entries[entries.length - 1];
          if (!latest) return;
          onScreen = latest.isIntersecting;
          sync();
        });
  seenWatcher?.observe(canvas);

  document.addEventListener("visibilitychange", sync);
  motionQuery.addEventListener("change", applyMotion);
  coarseQuery.addEventListener("change", fit);
  const unsubscribeTheme = subscribeTheme(onTheme);

  readColours();
  fit();
  applyMotion();

  return () => {
    if (frame !== 0) cancelAnimationFrame(frame);
    frame = 0;
    sizeWatcher?.disconnect();
    seenWatcher?.disconnect();
    window.removeEventListener("resize", fit);
    document.removeEventListener("visibilitychange", sync);
    motionQuery.removeEventListener("change", applyMotion);
    coarseQuery.removeEventListener("change", fit);
    unlisten?.();
    unlisten = null;
    unsubscribeTheme();
  };
}
