// Contrast check of the colour tokens (decision 018). Reads `app/globals.css`, takes the light and the dark value of every
// `--color-*` token (the `@theme` block, then the `:root[data-theme="dark"]` block over it) and checks a table of pairs: a text
// colour on the background it is drawn on, with the ratio it needs (WCAG 2.x: 4.5 for text, 3 for the border of a control, a
// focus ring and large bold text). It prints one line per pair and exits 1 when a pair fails, so GitHub runs it in `npm run lint`.
// When you change a colour, run it: `node scripts/check-contrast.mjs`. Plain Node, no dependency.
import { readFileSync } from "node:fs";
import { join } from "node:path";

const TEXT = 4.5;
const NON_TEXT = 3;

const raw = readFileSync(join(import.meta.dirname, "..", "app", "globals.css"), "utf8");
const css = raw.replace(/\/\*[\s\S]*?\*\//g, "");

/** The text between the braces that follow `open` (nested braces, such as the keyframes of `@theme`, are skipped). */
function blockAfter(open) {
  const at = css.indexOf(open);
  if (at < 0) throw new Error(`app/globals.css has no "${open}"`);
  const start = css.indexOf("{", at);
  let depth = 0;
  for (let i = start; i < css.length; i += 1) {
    if (css[i] === "{") depth += 1;
    else if (css[i] === "}") {
      depth -= 1;
      if (depth === 0) return css.slice(start + 1, i);
    }
  }
  throw new Error(`app/globals.css: the block of "${open}" is not closed`);
}

/** Every `--color-<name>: #rrggbb;` of a block, as { name: "#rrggbb" }. */
function colours(block) {
  const out = {};
  for (const [, name, value] of block.matchAll(/--color-([a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) out[name] = value.toLowerCase();
  return out;
}

const light = colours(blockAfter("@theme static"));
const dark = { ...light, ...colours(blockAfter(':root[data-theme="dark"]')) };
const themes = { light, dark };

// The share of `accent` in the blue glow of the dark panels (`glow-inverse`, globals.css): read from the file, so a change
// there is checked here.
const glow = /@utility glow-inverse[\s\S]*?var\(--color-accent\)\s+(\d+(?:\.\d+)?)%/.exec(css);
if (!glow) throw new Error("app/globals.css: the share of accent in `glow-inverse` was not found");
const GLOW = Number(glow[1]) / 100;

// The share of `accent` in the light blue glow behind a page (`glow-page`, globals.css): `--glow-page`, one value per theme,
// read from the file. The glow's mask never adds light, so this share is the strongest tint any text of the page stands on.
const pageGlowOf = (block, where) => {
  const share = /--glow-page\s*:\s*(\d+(?:\.\d+)?)%\s*;/.exec(block);
  if (!share) throw new Error(`app/globals.css: \`--glow-page\` was not found in ${where}`);
  return Number(share[1]) / 100;
};
const PAGE_GLOW = {
  light: pageGlowOf(blockAfter(":root {"), "the `:root` block"),
  dark: pageGlowOf(blockAfter(':root[data-theme="dark"]'), "the dark theme"),
};

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb) => `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
const linear = (c) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex) => {
  const [r, g, b] = channels(hex).map(linear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** The WCAG contrast ratio of two colours, 1 to 21. */
function ratio(a, b) {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/**
 * A token's value in a theme. `inverse+glow` is the token with the blue glow of the dark panels over it; `page+pageglow` is the
 * token under the light blue glow of a page at its strongest.
 */
function valueOf(theme, spec) {
  const [name, extra] = spec.split("+");
  const base = themes[theme][name];
  if (!base) throw new Error(`no colour token "${name}" in the ${theme} theme`);
  if (!extra) return base;
  if (extra !== "glow" && extra !== "pageglow") throw new Error(`unknown modifier "+${extra}"`);
  const share = extra === "glow" ? GLOW : PAGE_GLOW[theme];
  const accent = channels(themes[theme].accent);
  return toHex(channels(base).map((c, i) => c * (1 - share) + accent[i] * share));
}

// [text or mark, background, needed ratio, what it is]
const pairs = [];
const add = (fg, bgs, needs, note) => {
  for (const bg of bgs) pairs.push([fg, bg, needs, note]);
};

// Body text on every surface it can stand on.
const SURFACES = ["page", "surface", "surface-muted", "surface-sunken"];
for (const ink of ["ink", "ink-muted", "ink-subtle"]) add(ink, SURFACES, TEXT, "text");

// The page under its light blue glow (the home page, the services page): the text that stands on the page itself, a link, and
// the edges that have to show there.
for (const ink of ["ink", "ink-muted", "ink-subtle", "accent-ink"]) add(ink, ["page+pageglow"], TEXT, "text on the page's glow");
add("primary", ["page+pageglow"], NON_TEXT, "the edge of a solid control on the page's glow");
add("focus", ["page+pageglow"], NON_TEXT, "the focus ring on the page's glow");

// The blue: white on the solid controls, coloured text on the surfaces and on its own tint.
add("on-primary", ["primary", "primary-raised"], TEXT, "text on a solid control");
add("accent-ink", [...SURFACES, "accent-soft"], TEXT, "coloured text");
add("primary", ["page", "surface"], NON_TEXT, "the edge of a solid control");
add("focus", ["page", "surface"], NON_TEXT, "the focus ring");
add("control", ["surface"], NON_TEXT, "the border of a form control");

// Status: the ink on its own soft background; white on the danger buttons.
for (const status of ["success", "warning", "danger"]) add(`${status}-ink`, [`${status}-soft`], TEXT, "status text");
add("on-inverse", ["danger", "danger-strong"], TEXT, "text on a danger button");

// A service type: the ink on its soft tile or tag, and the ink alone on a card (the caption under a brand).
for (const type of ["imei", "server", "remote", "file", "rent"]) {
  add(`type-${type}-ink`, [`type-${type}-soft`, "surface"], TEXT, "service type mark");
}

// Dark panels (hero cards, the rail, the footer): white and grey text, also under the blue glow.
add("on-inverse", ["inverse", "inverse-raised", "inverse+glow"], TEXT, "text on a dark panel");
add("on-inverse-muted", ["inverse", "inverse-raised", "inverse+glow"], TEXT, "grey text on a dark panel");
add("on-plate", ["plate"], TEXT, "text on a white plate");

let failed = 0;
for (const theme of Object.keys(themes)) {
  for (const [fg, bg, needs, note] of pairs) {
    const got = ratio(valueOf(theme, fg), valueOf(theme, bg));
    const ok = got >= needs;
    if (!ok) failed += 1;
    console.log(`${ok ? "pass" : "FAIL"}  ${theme.padEnd(5)}  ${fg} on ${bg}  ${got.toFixed(2)}:1 (needs ${needs})  ${note}`);
  }
}

const total = pairs.length * Object.keys(themes).length;
if (failed > 0) {
  console.error(`\n${failed} of ${total} pairs fail. Change the value of the failing token by the smallest step and run again.`);
  process.exit(1);
}
console.log(`\nAll ${total} pairs pass.`);
