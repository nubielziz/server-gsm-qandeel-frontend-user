// The star field's pure rules (decision 023): how many stars, where each one is, what the pointer does to it, which stars the pointer
// joins, and which stars carry a halo. Numbers are written with the model's exported constants, so a retuned look changes the
// constant and not the test. The drawing and the listeners are in star-field-run.ts and are covered by e2e/star-field.spec.ts (a real
// canvas).
import { describe, expect, it } from "vitest";
import {
  DRIFT_X,
  HALO_ALPHA,
  HALO_FROM,
  HALO_SIZE,
  LINK,
  NEAR_GLOW,
  NEAR_GROW,
  PAD,
  PARALLAX,
  PULL,
  REACH,
  SKY_SEED,
  STARS_MAX,
  STARS_MAX_COARSE,
  STARS_MIN,
  STAR_ALPHA,
  STAR_ALPHA_SPAN,
  STAR_AREA,
  STAR_AREA_COARSE,
  STAR_RADIUS,
  STAR_RADIUS_SPAN,
  TWINKLE,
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
  wrap,
  type NearPoint,
  type Pointer,
  type Star,
} from "./star-field-model";

const star = (over: Partial<Star> = {}): Star => ({ x: 0.5, y: 0.5, depth: 1, radius: 1, alpha: 0.5, accent: false, phase: 0, speed: 1, ...over });
const pointerAt = (x: number, y: number, strength = 1): Pointer => ({ x, y, strength });
const gap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe("starCount", () => {
  it("is the area over the area of one star, rounded", () => {
    // A 1440 x 900 window holds 216 stars today (1,296,000 over 6000).
    expect(starCount(1440, 900, false)).toBe(Math.round((1440 * 900) / STAR_AREA));
    expect(starCount(800, 600, false)).toBe(Math.round((800 * 600) / STAR_AREA));
    expect(starCount(1440, 900, false)).toBeLessThan(STARS_MAX);
  });

  it("never holds fewer than the minimum, whatever the size", () => {
    expect(starCount(100, 100, false)).toBe(STARS_MIN);
    expect(starCount(100, 100, true)).toBe(STARS_MIN);
  });

  it("never holds more than the maximum, and fewer on a touch screen", () => {
    expect(starCount(5000, 3000, false)).toBe(STARS_MAX);
    expect(starCount(5000, 3000, true)).toBe(STARS_MAX_COARSE);
    expect(STARS_MAX_COARSE).toBeLessThan(STARS_MAX);
  });

  it("is denser per pixel on a touch screen until its cap", () => {
    // A phone, 412 x 915: both counts are under their caps, and the touch screen's is the larger.
    const touch = starCount(412, 915, true);
    const mouse = starCount(412, 915, false);
    expect(touch).toBe(Math.round((412 * 915) / STAR_AREA_COARSE));
    expect(mouse).toBe(Math.round((412 * 915) / STAR_AREA));
    expect(touch).toBeLessThan(STARS_MAX_COARSE);
    expect(touch).toBeGreaterThan(mouse);
  });

  it("is 0 when there is no canvas to draw on", () => {
    expect(starCount(0, 900, false)).toBe(0);
    expect(starCount(1440, 0, false)).toBe(0);
    expect(starCount(-5, 900, true)).toBe(0);
    expect(starCount(Number.NaN, 900, false)).toBe(0);
  });
});

describe("mulberry32", () => {
  it("gives the same run for the same seed and another run for another seed", () => {
    const a = mulberry32(SKY_SEED);
    const b = mulberry32(SKY_SEED);
    const run = (next: () => number) => Array.from({ length: 8 }, next);
    expect(run(a)).toEqual(run(b));
    expect(run(mulberry32(SKY_SEED))).not.toEqual(run(mulberry32(SKY_SEED + 1)));
  });

  it("stays from 0 up to but not including 1", () => {
    const next = mulberry32(7);
    for (let i = 0; i < 2000; i += 1) {
      const value = next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe("makeStars", () => {
  it("makes the same sky for the same seed", () => {
    expect(makeStars(60, mulberry32(SKY_SEED))).toEqual(makeStars(60, mulberry32(SKY_SEED)));
  });

  it("keeps the first stars when more are asked for: a taller window adds stars and moves none", () => {
    const few = makeStars(10, mulberry32(SKY_SEED));
    const many = makeStars(40, mulberry32(SKY_SEED));
    expect(many.slice(0, 10)).toEqual(few);
  });

  it("makes none for a count of 0", () => {
    expect(makeStars(0, mulberry32(SKY_SEED))).toEqual([]);
  });

  it("puts every field of every star in its range", () => {
    const stars = makeStars(STARS_MAX, mulberry32(SKY_SEED));
    expect(stars).toHaveLength(STARS_MAX);
    for (const one of stars) {
      expect(one.x).toBeGreaterThanOrEqual(0);
      expect(one.x).toBeLessThan(1);
      expect(one.y).toBeGreaterThanOrEqual(0);
      expect(one.y).toBeLessThan(1);
      expect(one.depth).toBeGreaterThanOrEqual(0.25);
      expect(one.depth).toBeLessThanOrEqual(1);
      expect(one.radius).toBeGreaterThanOrEqual(STAR_RADIUS);
      expect(one.radius).toBeLessThanOrEqual(STAR_RADIUS + STAR_RADIUS_SPAN);
      expect(one.alpha).toBeGreaterThanOrEqual(STAR_ALPHA);
      expect(one.alpha).toBeLessThanOrEqual(STAR_ALPHA + STAR_ALPHA_SPAN);
      expect(typeof one.accent).toBe("boolean");
      expect(one.phase).toBeGreaterThanOrEqual(0);
      expect(one.phase).toBeLessThan(2 * Math.PI);
      expect(one.speed).toBeGreaterThanOrEqual(0.5);
      expect(one.speed).toBeLessThan(1.5);
    }
  });

  it("caps a star's size and its resting brightness by its depth: a far star is never big or bright", () => {
    for (const one of makeStars(STARS_MAX, mulberry32(SKY_SEED))) {
      expect(one.radius).toBeLessThanOrEqual(STAR_RADIUS + STAR_RADIUS_SPAN * one.depth);
      expect(one.alpha).toBeLessThanOrEqual(STAR_ALPHA + STAR_ALPHA_SPAN * one.depth);
    }
  });

  it("makes some accent stars and some plain ones, about three in ten accent", () => {
    const stars = makeStars(2000, mulberry32(SKY_SEED));
    const share = stars.filter((one) => one.accent).length / stars.length;
    expect(share).toBeGreaterThan(0.25);
    expect(share).toBeLessThan(0.35);
  });

  it("takes eight draws a star, in the order x, y, depth, radius, alpha, accent, phase, speed", () => {
    const draws = [0.1, 0.2, 0.4, 0.5, 0.5, 0.29, 0.25, 0.5];
    let next = 0;
    const [made] = makeStars(1, () => draws[next++]);
    expect(next).toBe(8);
    expect(made.x).toBe(0.1);
    expect(made.y).toBe(0.2);
    expect(made.depth).toBeCloseTo(0.25 + 0.75 * 0.4);
    expect(made.radius).toBeCloseTo(STAR_RADIUS + STAR_RADIUS_SPAN * made.depth * 0.5);
    expect(made.alpha).toBeCloseTo(STAR_ALPHA + STAR_ALPHA_SPAN * made.depth * 0.5);
    expect(made.accent).toBe(true);
    expect(made.phase).toBeCloseTo(2 * Math.PI * 0.25);
    expect(made.speed).toBeCloseTo(1);
  });
});

describe("wrap", () => {
  it("brings any value into the range, also a negative one", () => {
    expect(wrap(5, 10)).toBe(5);
    expect(wrap(25, 10)).toBe(5);
    expect(wrap(-3, 10)).toBe(7);
    expect(wrap(-23, 10)).toBe(7);
    expect(wrap(10, 10)).toBe(0);
  });
});

describe("placeStar", () => {
  const width = 1440;
  const height = 900;

  it("always lands from -PAD up to but not including the size plus PAD, for many times and scrolls", () => {
    const stars = makeStars(STARS_MAX, mulberry32(SKY_SEED));
    for (const one of stars) {
      for (const seconds of [0, 0.5, 13, 600, 86400, 1e7]) {
        for (const scroll of [0, 1, 250, 4000, 123456]) {
          const place = placeStar(one, width, height, seconds, scroll);
          expect(place.x).toBeGreaterThanOrEqual(-PAD);
          expect(place.x).toBeLessThan(width + PAD);
          expect(place.y).toBeGreaterThanOrEqual(-PAD);
          expect(place.y).toBeLessThan(height + PAD);
        }
      }
    }
  });

  it("is where the star's fractions say at time 0 with no scroll, less the padding the wrap adds on each side", () => {
    const place = placeStar(star({ x: 0.25, y: 0.5 }), width, height, 0, 0);
    expect(place.x).toBeCloseTo(0.25 * width - PAD);
    expect(place.y).toBeCloseTo(0.5 * height - PAD);
  });

  it("drifts left and up with time", () => {
    const one = star({ x: 0.5, y: 0.5 });
    const before = placeStar(one, width, height, 0, 0);
    const after = placeStar(one, width, height, 10, 0);
    expect(after.x).toBeLessThan(before.x);
    expect(after.y).toBeLessThan(before.y);
  });

  it("drifts a nearer star faster", () => {
    const far = placeStar(star({ depth: 0.25 }), width, height, 10, 0);
    const near = placeStar(star({ depth: 1 }), width, height, 10, 0);
    const start = placeStar(star(), width, height, 0, 0);
    expect(start.x - near.x).toBeGreaterThan(start.x - far.x);
  });

  it("shifts a deeper star more for each pixel scrolled", () => {
    const base = (depth: number) => placeStar(star({ depth }), width, height, 0, 0).y;
    const scrolled = (depth: number) => placeStar(star({ depth }), width, height, 0, 100).y;
    expect(base(1) - scrolled(1)).toBeCloseTo(100 * PARALLAX);
    expect(base(0.5) - scrolled(0.5)).toBeCloseTo(100 * PARALLAX * 0.5);
    expect(base(1) - scrolled(1)).toBeGreaterThan(base(0.25) - scrolled(0.25));
  });

  it("wraps a star that drifts off one edge back in from the other, past the padding", () => {
    const one = star({ x: 0, y: 0.5 });
    // 2 s at depth 1 moves it `2 * DRIFT_X` px left of the edge, which is past the padding, so it comes back near the right edge.
    const seconds = 2;
    expect(DRIFT_X * seconds).toBeLessThan(-PAD);
    expect(placeStar(one, width, height, seconds, 0).x).toBeCloseTo(width + PAD + DRIFT_X * seconds);
  });
});

describe("twinkle", () => {
  it("stays from 1 - TWINKLE to 1 at any time, for any star", () => {
    for (const one of makeStars(STARS_MAX, mulberry32(SKY_SEED))) {
      for (let seconds = 0; seconds < 120; seconds += 0.7) {
        const value = twinkle(one, seconds);
        expect(value).toBeGreaterThanOrEqual(1 - TWINKLE - 1e-9);
        expect(value).toBeLessThanOrEqual(1 + 1e-9);
      }
    }
  });

  it("reaches both ends of its range over a full turn", () => {
    const values = Array.from({ length: 400 }, (_, i) => twinkle(star({ speed: 1 }), i * 0.05));
    expect(Math.min(...values)).toBeCloseTo(1 - TWINKLE, 2);
    expect(Math.max(...values)).toBeCloseTo(1, 2);
  });
});

describe("nearPointer", () => {
  it("is 0 beyond REACH, at it, and with no pointer", () => {
    expect(nearPointer({ x: REACH + 1, y: 0 }, pointerAt(0, 0))).toBe(0);
    expect(nearPointer({ x: REACH, y: 0 }, pointerAt(0, 0))).toBe(0);
    expect(nearPointer({ x: 3, y: 4 }, null)).toBe(0);
  });

  it("is 1 at the pointer when its strength is 1", () => {
    expect(nearPointer({ x: 40, y: 40 }, pointerAt(40, 40))).toBe(1);
  });

  it("falls off in a straight line with the distance", () => {
    expect(nearPointer({ x: REACH / 2, y: 0 }, pointerAt(0, 0))).toBeCloseTo(0.5);
    expect(nearPointer({ x: REACH / 4, y: 0 }, pointerAt(0, 0))).toBeCloseTo(0.75);
  });

  it("scales with the pointer's strength", () => {
    expect(nearPointer({ x: 0, y: 0 }, pointerAt(0, 0, 0.5))).toBeCloseTo(0.5);
    expect(nearPointer({ x: 0, y: 0 }, pointerAt(0, 0, 0))).toBe(0);
    expect(nearPointer({ x: REACH / 2, y: 0 }, pointerAt(0, 0, 0.5))).toBeCloseTo(0.25);
  });
});

describe("pulled", () => {
  it("leaves a star out of reach, or with no pointer, exactly where it is", () => {
    const far = { x: REACH + 50, y: 0 };
    expect(pulled(far, pointerAt(0, 0))).toBe(far);
    expect(pulled({ x: 5, y: 5 }, null)).toEqual({ x: 5, y: 5 });
    expect(pulled({ x: 5, y: 5 }, pointerAt(5, 5, 0))).toEqual({ x: 5, y: 5 });
  });

  it("leaves a star exactly under the pointer where it is", () => {
    expect(pulled({ x: 30, y: 30 }, pointerAt(30, 30))).toEqual({ x: 30, y: 30 });
  });

  it("moves a star toward the pointer, never more than PULL and never past it", () => {
    for (let i = 0; i < 400; i += 1) {
      const angle = (i / 400) * 2 * Math.PI;
      // From just off the pointer to just inside REACH.
      const radius = 0.5 + ((i % 40) / 40) * (REACH - 1);
      const pointer = pointerAt(300, 200, ((i % 10) + 1) / 10);
      const point = { x: 300 + Math.cos(angle) * radius, y: 200 + Math.sin(angle) * radius };
      const moved = pulled(point, pointer);
      expect(gap(point, moved)).toBeLessThanOrEqual(PULL + 1e-9);
      expect(gap(moved, pointer)).toBeLessThanOrEqual(gap(point, pointer) + 1e-9);
      // Past the pointer would mean the direction turned round.
      const dot = (pointer.x - moved.x) * (pointer.x - point.x) + (pointer.y - moved.y) * (pointer.y - point.y);
      expect(dot).toBeGreaterThanOrEqual(-1e-9);
    }
  });

  it("not at all outside the reach, whatever the pointer's strength", () => {
    for (const strength of [0.2, 0.6, 1]) {
      const point = { x: REACH * 1.01, y: 0 };
      expect(pulled(point, pointerAt(0, 0, strength))).toBe(point);
    }
  });

  it("stops at the pointer when the pointer is closer than the pull", () => {
    const moved = pulled({ x: 1, y: 0 }, pointerAt(0, 0));
    expect(moved.x).toBeGreaterThanOrEqual(0);
    expect(moved.x).toBeLessThan(1);
    expect(moved.y).toBeCloseTo(0);
  });

  it("pulls the nearest stars the most", () => {
    const pointer = pointerAt(0, 0);
    const slight = gap({ x: 0.6 * REACH, y: 0 }, pulled({ x: 0.6 * REACH, y: 0 }, pointer));
    const strong = gap({ x: 0.1 * REACH, y: 0 }, pulled({ x: 0.1 * REACH, y: 0 }, pointer));
    expect(strong).toBeGreaterThan(slight);
  });
});

describe("starLinks", () => {
  const near = (x: number, y: number, amount: number): NearPoint => ({ x, y, near: amount });

  it("joins two stars that are both near the pointer and closer than LINK", () => {
    const apart = 0.5 * LINK;
    const links = starLinks([near(0, 0, 1), near(apart, 0, 0.5)]);
    expect(links).toHaveLength(1);
    expect(links[0].a).toBe(0);
    expect(links[0].b).toBe(1);
    expect(links[0].alpha).toBeCloseTo((1 - apart / LINK) * 0.5);
  });

  it("joins no star that is not near the pointer, however close its neighbour", () => {
    expect(starLinks([near(0, 0, 1), near(10, 0, 0)])).toEqual([]);
    expect(starLinks([near(0, 0, 0), near(10, 0, 0)])).toEqual([]);
  });

  it("joins no two stars that are LINK apart or more", () => {
    expect(starLinks([near(0, 0, 1), near(LINK, 0, 1)])).toEqual([]);
    expect(starLinks([near(0, 0, 1), near(LINK + 30, 0, 1)])).toEqual([]);
  });

  it("indexes into the list it was given, skipping the stars that are not near, with a below b", () => {
    const links = starLinks([near(1000, 1000, 0), near(0, 0, 1), near(1000, 0, 0), near(30, 0, 1), near(15, 0, 0.7)]);
    expect(links.map((link) => [link.a, link.b]).sort()).toEqual([
      [1, 3],
      [1, 4],
      [3, 4],
    ]);
    for (const link of links) expect(link.a).toBeLessThan(link.b);
  });

  it("gives every line an alpha from 0 to 1, brighter the shorter it is", () => {
    const points = [near(0, 0, 1), near(0.15 * LINK, 0, 1), near(0.7 * LINK, 0, 1)];
    const links = starLinks(points);
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.alpha).toBeGreaterThanOrEqual(0);
      expect(link.alpha).toBeLessThanOrEqual(1);
    }
    const short = links.find((link) => link.a === 0 && link.b === 1);
    const long = links.find((link) => link.a === 0 && link.b === 2);
    expect(short && long && short.alpha > long.alpha).toBe(true);
  });

  it("finds nothing in an empty list", () => {
    expect(starLinks([])).toEqual([]);
  });
});

describe("starLook", () => {
  const one = star({ alpha: 0.5, radius: 1 });

  it("is the star's own brightness and size when nothing touches it", () => {
    expect(starLook(one, 1, 0, 1)).toEqual({ alpha: 0.5, radius: 1 });
    expect(starLook(one, 0.8, 0, 1).alpha).toBeCloseTo(0.4);
  });

  it("is brighter and bigger near the pointer, by NEAR_GLOW and NEAR_GROW at its closest", () => {
    const rest = starLook(one, 1, 0, 1);
    const pointed = starLook(one, 1, 0.25, 1);
    expect(pointed.alpha).toBeGreaterThan(rest.alpha);
    expect(pointed.radius).toBeGreaterThan(rest.radius);
    expect(pointed.alpha).toBeCloseTo(one.alpha + NEAR_GLOW * 0.25);
    expect(pointed.radius).toBeCloseTo(one.radius * (1 + NEAR_GROW * 0.25));
    expect(starLook(one, 1, 1, 1).radius).toBeCloseTo(one.radius * (1 + NEAR_GROW));
  });

  it("holds alpha between 0 and 1 however much light is added", () => {
    expect(starLook(star({ alpha: 1 }), 1, 1, 1).alpha).toBe(1);
    expect(starLook(one, 1, 0, 0).alpha).toBe(0);
    expect(starLook(one, 1, 0, -1).alpha).toBe(0);
    expect(starLook(one, 1, 5, 3).alpha).toBe(1);
  });

  it("scales with the theme's strength", () => {
    const full = starLook(one, 1, 0.1, 1).alpha;
    const half = starLook(one, 1, 0.1, 0.5).alpha;
    expect(full).toBeLessThan(1);
    expect(half).toBeCloseTo(full * 0.5);
  });
});

describe("starHalo", () => {
  it("is null for a star that is just under HALO_FROM, and for a tiny one", () => {
    expect(starHalo({ alpha: 0.9, radius: HALO_FROM - 0.001 })).toBeNull();
    expect(starHalo({ alpha: 0.9, radius: STAR_RADIUS })).toBeNull();
    expect(starHalo({ alpha: 0.9, radius: 0 })).toBeNull();
  });

  it("is a disc HALO_SIZE times as wide at HALO_ALPHA of the star's brightness, from HALO_FROM up", () => {
    const at = starHalo({ alpha: 0.6, radius: HALO_FROM });
    expect(at).not.toBeNull();
    expect(at!.radius).toBeCloseTo(HALO_FROM * HALO_SIZE);
    expect(at!.alpha).toBeCloseTo(0.6 * HALO_ALPHA);
    const above = starHalo({ alpha: 0.8, radius: HALO_FROM + 0.7 });
    expect(above!.radius).toBeCloseTo((HALO_FROM + 0.7) * HALO_SIZE);
    expect(above!.alpha).toBeCloseTo(0.8 * HALO_ALPHA);
  });

  it("is dimmer than the star it belongs to", () => {
    const look = { alpha: 0.7, radius: HALO_FROM + 0.2 };
    expect(starHalo(look)!.alpha).toBeLessThan(look.alpha);
  });

  it("goes with the look: the biggest resting stars carry one, the smallest do not", () => {
    const biggest = star({ radius: STAR_RADIUS + STAR_RADIUS_SPAN });
    const smallest = star({ radius: STAR_RADIUS });
    expect(starHalo(starLook(biggest, 1, 0, 1))).not.toBeNull();
    expect(starHalo(starLook(smallest, 1, 0, 1))).toBeNull();
  });

  it("is given to a small star when the pointer is right on it and makes it big enough", () => {
    // Its resting radius is under HALO_FROM; with the pointer on it, it grows by NEAR_GROW to just over.
    const small = star({ radius: (HALO_FROM / (1 + NEAR_GROW)) * 1.05 });
    expect(starHalo(starLook(small, 1, 0, 1))).toBeNull();
    expect(starHalo(starLook(small, 1, 1, 1))).not.toBeNull();
  });
});
