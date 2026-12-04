// The star field's pure rules (decision 023): how many stars a canvas holds, where each one is at a given moment, how the pointer
// brightens, enlarges and moves a star, which stars the pointer joins with a line, and which stars carry a halo. Every number the look
// depends on is a named constant here. No DOM, no React, no clock and no randomness of its own (the sky is made from a seed you pass in): safe anywhere,
// unit-tested (star-field-model.test.ts). The browser side, which reads the colours, the canvas, the pointer and the frames, is
// star-field-run.ts; the leaf that mounts it is star-field.tsx; the canvas's CSS is globals.css "Star field".

/** Pixels of canvas (area, px squared) for each star on a mouse screen: a 1440 x 900 screen holds 216 stars. */
export const STAR_AREA = 6000;
/** The same on a touch screen: a little denser per pixel, because the screen is small, but the count below is capped lower. */
export const STAR_AREA_COARSE = 5500;
/** The fewest stars a canvas of any size holds (a tiny window still shows a sky). */
export const STARS_MIN = 24;
/** The most stars on a mouse screen: a very large window gets no more, so a frame stays cheap. */
export const STARS_MAX = 220;
/** The most stars on a touch screen: phones have the least battery and the least room, so the cap is lower. */
export const STARS_MAX_COARSE = 80;

/** How fast a star at depth 1 drifts sideways, in px per second (negative: to the left). Deeper means nearer, so faster. */
export const DRIFT_X = -5;
/** How fast a star at depth 1 drifts up and down, in px per second (negative: upward). */
export const DRIFT_Y = -2.5;
/** How far a star at depth 1 shifts for each pixel the page is scrolled (parallax): nearer stars shift more, so the sky has depth. */
export const PARALLAX = 0.12;
/** How far, in px, a star travels past an edge of the canvas before it wraps to the other side (so it never pops in view). */
export const PAD = 8;

/** The pointer's radius in px: a star farther than this from the mouse or the finger is not touched by it. */
export const REACH = 200;
/** The longest line, in px, the pointer draws between two stars. */
export const LINK = 140;
/** The most, in px, a star leans toward the pointer (the star right under the pointer; it falls off with the square of the closeness). */
export const PULL = 12;
/** How much of its brightness a star loses at the dimmest point of its twinkle (0.25: it never drops below three quarters). */
export const TWINKLE = 0.25;

/** The radius of the smallest star, in px, and how much a star at depth 1 can add to it (so stars are 0.6 to 2.1 px). */
export const STAR_RADIUS = 0.6;
export const STAR_RADIUS_SPAN = 1.5;
/** The resting brightness of the dimmest star, and how much a star at depth 1 can add to it (so stars rest at 0.35 to 1). */
export const STAR_ALPHA = 0.35;
export const STAR_ALPHA_SPAN = 0.65;
/** How much brightness the pointer right on a star adds (at full strength). */
export const NEAR_GLOW = 0.8;
/** How much bigger (as a share of its radius) the pointer right on a star makes it (at full strength). */
export const NEAR_GROW = 0.8;
/** A star drawn at this radius (px) or more has a halo: a soft light `HALO_SIZE` times as wide, at `HALO_ALPHA` of the star's brightness. */
export const HALO_FROM = 1.3;
export const HALO_SIZE = 6;
export const HALO_ALPHA = 0.45;

/** The least time, in ms, between two drawn frames while nobody touches the field (30 frames a second). */
export const IDLE_GAP_MS = 1000 / 30;

/** The seed of the sky: every visit draws the same stars (and a resize keeps them, because positions are fractions of the canvas). */
export const SKY_SEED = 20261204;

/**
 * One star. `x` and `y` are fractions (0 to 1) of the canvas, so a resize keeps the same sky. `depth` (0.25 to 1) is how near the star
 * is: nearer stars are bigger, brighter, drift faster and shift more when the page scrolls. `radius` is in px, `alpha` its resting
 * brightness; `accent` stars are drawn in the accent colour; `phase` and `speed` (radians, and radians per second) drive its twinkle.
 */
export type Star = { x: number; y: number; depth: number; radius: number; alpha: number; accent: boolean; phase: number; speed: number };

/** A place on the canvas, in px. */
export type Point = { x: number; y: number };

/** The pointer in canvas px; `strength` (0 to 1) is how much it counts now: it eases in when the pointer arrives and out when it leaves. */
export type Pointer = Point & { strength: number };

/** The distance between two places, in px. */
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** `value` held between 0 and 1. */
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/**
 * How many stars a canvas of `width` x `height` px holds: its area over `STAR_AREA` (`STAR_AREA_COARSE` on a touch screen), rounded,
 * and kept between `STARS_MIN` and the screen kind's maximum. A canvas with no size (a hidden page) holds none.
 *
 * @param width canvas width in px
 * @param height canvas height in px
 * @param coarse true on a touch screen (`(pointer: coarse)`)
 * @returns a whole number, 0 or from `STARS_MIN` up to `STARS_MAX` (`STARS_MAX_COARSE` when coarse)
 */
export function starCount(width: number, height: number, coarse: boolean): number {
  if (!(width > 0) || !(height > 0)) return 0;
  const area = coarse ? STAR_AREA_COARSE : STAR_AREA;
  const most = coarse ? STARS_MAX_COARSE : STARS_MAX;
  return Math.min(most, Math.max(STARS_MIN, Math.round((width * height) / area)));
}

/**
 * The standard 32-bit generator "mulberry32": the same seed always gives the same run of numbers, so the same sky is drawn on every
 * visit (and in every test).
 *
 * @param seed any whole number
 * @returns a function that returns the next number, from 0 up to but not including 1
 */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Makes `count` stars from a source of numbers between 0 and 1. Each star takes eight draws, in this order: `x`, `y`, depth (0.25 to 1),
 * radius (0.6 to 2.1 px, bigger when nearer), resting alpha (0.35 to 1, brighter when nearer), accent (three in ten), twinkle phase
 * and twinkle speed. The order is part of the contract: a change to it changes every visitor's sky.
 *
 * @param count how many stars (`starCount`)
 * @param random the source, for example `mulberry32(SKY_SEED)`
 * @returns the stars, in the order they were drawn
 */
export function makeStars(count: number, random: () => number): Star[] {
  const stars: Star[] = [];
  for (let i = 0; i < count; i += 1) {
    const x = random();
    const y = random();
    const depth = 0.25 + 0.75 * random();
    const radius = STAR_RADIUS + STAR_RADIUS_SPAN * depth * random();
    const alpha = STAR_ALPHA + STAR_ALPHA_SPAN * depth * random();
    const accent = random() < 0.3;
    const phase = 2 * Math.PI * random();
    const speed = 0.5 + random();
    stars.push({ x, y, depth, radius, alpha, accent, phase, speed });
  }
  return stars;
}

/** `value` wrapped into the range from 0 up to but not including `size` (also for a negative value). */
export function wrap(value: number, size: number): number {
  return ((value % size) + size) % size;
}

/**
 * Where a star is on the canvas, in px. It drifts with time (`DRIFT_X`, `DRIFT_Y`, faster when nearer), shifts against the page's
 * scroll (`PARALLAX`, more when nearer), and wraps round `PAD` px past each edge, so it leaves the screen before it comes back on the
 * other side. The result is always from `-PAD` up to but not including `size + PAD` on each axis.
 *
 * @param star the star
 * @param width canvas width in px
 * @param height canvas height in px
 * @param seconds the time the field has run, in seconds (0 for a still picture)
 * @param scroll how far the page is scrolled, in px (0 for a still picture)
 */
export function placeStar(star: Star, width: number, height: number, seconds: number, scroll: number): Point {
  return {
    x: wrap(star.x * width + DRIFT_X * star.depth * seconds, width + 2 * PAD) - PAD,
    y: wrap(star.y * height + DRIFT_Y * star.depth * seconds - scroll * PARALLAX * star.depth, height + 2 * PAD) - PAD,
  };
}

/**
 * The brightness a star's twinkle gives it now: a slow sine between `1 - TWINKLE` and 1 that multiplies its resting alpha.
 *
 * @param star the star (its `phase` and `speed` drive the sine)
 * @param seconds the time the field has run, in seconds
 * @returns a number from `1 - TWINKLE` to 1
 */
export function twinkle(star: Star, seconds: number): number {
  return 1 - TWINKLE * (0.5 + 0.5 * Math.sin(star.phase + star.speed * seconds));
}

/**
 * How near the pointer is to a place, from 0 (farther than `REACH`, or no pointer) to 1 (right under a pointer of full strength). It falls
 * off in a straight line with the distance and scales with the pointer's own strength, so a pointer that is leaving fades the effect out.
 *
 * @param point a place on the canvas, in px
 * @param pointer the pointer in canvas px, or null when there is none
 */
export function nearPointer(point: Point, pointer: Pointer | null): number {
  if (!pointer) return 0;
  return Math.max(0, 1 - distance(point, pointer) / REACH) * pointer.strength;
}

/**
 * Where a star leans to near the pointer: moved straight toward it by `PULL * near * near` px at most (so only a star very close to the
 * pointer leans the full `PULL`), and never past it. A star out of reach, or exactly under the pointer, stays where it is.
 *
 * @param point the star's place
 * @param pointer the pointer in canvas px, or null
 * @returns a new place; `point` itself when nothing moves it
 */
export function pulled(point: Point, pointer: Pointer | null): Point {
  const near = nearPointer(point, pointer);
  if (!pointer || near <= 0) return point;
  const gap = distance(point, pointer);
  if (gap === 0) return point;
  const step = Math.min(gap, PULL * near * near);
  return { x: point.x + ((pointer.x - point.x) / gap) * step, y: point.y + ((pointer.y - point.y) / gap) * step };
}

/** A place on the canvas and how near the pointer is to it (`nearPointer`). */
export type NearPoint = Point & { near: number };

/** A line between two stars: their indexes in the list given to `starLinks`, and how bright it is (0 to 1). */
export type StarLink = { a: number; b: number; alpha: number };

/**
 * The thin lines the pointer draws between stars: every pair of stars that are both near the pointer (`near` above 0) and closer to each
 * other than `LINK` px. A line is brighter the shorter it is and the nearer to the pointer its farther end is. Only the stars near
 * the pointer are compared with each other, so the work does not grow with the number of stars on the whole canvas.
 *
 * @param points every star's place with its `near`
 * @returns the links, with `a` below `b`, both indexes into `points`; `alpha` from 0 to 1
 */
export function starLinks(points: readonly NearPoint[]): StarLink[] {
  const close: number[] = [];
  points.forEach((point, index) => {
    if (point.near > 0) close.push(index);
  });
  const links: StarLink[] = [];
  for (let i = 0; i < close.length; i += 1) {
    const a = close[i];
    for (let j = i + 1; j < close.length; j += 1) {
      const b = close[j];
      const gap = distance(points[a], points[b]);
      if (gap >= LINK) continue;
      links.push({ a, b, alpha: (1 - gap / LINK) * Math.min(points[a].near, points[b].near) });
    }
  }
  return links;
}

/**
 * What a star looks like now: its brightness and size, from its resting values, its twinkle, how near the pointer is, and the theme's
 * strength. Near the pointer a star is brighter and bigger.
 *
 * @param star the star
 * @param twinkleValue `twinkle(star, seconds)`
 * @param near `nearPointer` at the star's place
 * @param strength the theme's `--star-strength` (0.5 in the light theme, 1 in the dark one)
 * @returns alpha from 0 to 1 and a radius in px
 */
export function starLook(star: Star, twinkleValue: number, near: number, strength: number): { alpha: number; radius: number } {
  return {
    alpha: clamp01((star.alpha * twinkleValue + NEAR_GLOW * near) * strength),
    radius: star.radius * (1 + NEAR_GROW * near),
  };
}

/**
 * The halo of a star as it looks now: a soft disc around a star big enough to carry one, or null for a small star.
 *
 * @param look `starLook` of the star
 * @returns the halo's radius in px and its alpha (a small share of the star's own), or null below `HALO_FROM`
 */
export function starHalo(look: { alpha: number; radius: number }): { alpha: number; radius: number } | null {
  if (look.radius < HALO_FROM) return null;
  return { alpha: look.alpha * HALO_ALPHA, radius: look.radius * HALO_SIZE };
}
