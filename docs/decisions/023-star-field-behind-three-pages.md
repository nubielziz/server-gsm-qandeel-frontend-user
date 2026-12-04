# 023 A field of stars behind the home page, the services page and a service's page, which the visitor can touch

**Context.** After the light blue glow of decision 022 the owner asked for something the visitor can play with: "i want add touch in backgroun touch can user
interaction like glaxy or something like that", and then, naming the places, "do it in these page home page , page services and order page". The pages
are calm and the glow does not move; a background that reacts to the mouse or a finger gives the shop some life without adding a word or a control.

**Decision.**

1. **What it is.** A field of small stars behind the page (`StarField`, `components/store/star-field.tsx`). The stars drift slowly (left and a little up,
   5 px and 2.5 px a second for the nearest) and twinkle (each on its own slow sine, never dimmer than three quarters of its resting light). Each star has a
   depth: a nearer star is bigger (0.6 to 2.1 px across the radius), brighter (it rests at 0.35 to 1 of full light), drifts faster and shifts more when the
   page scrolls. **Scrolling shifts the stars a little** (parallax: 0.12 px for each pixel scrolled, at the nearest depth), so the sky has depth. The sky is the
   same on every visit (a fixed seed, `SKY_SEED`), and a window that is resized keeps the same stars, because a star's place is a fraction of the canvas.
2. **The mouse.** Near the mouse (200 px) the stars brighten and grow, lean toward it (at most 12 px, only the nearest the full amount, and never past the
   pointer) and join with thin lines: every pair of stars that are both near the mouse and closer than 140 px to each other, brighter the shorter the line.
   The effect eases in over about a quarter of a second when the mouse arrives and out over about 0.6 seconds when it leaves the window.
3. **A finger.** A finger held on the screen does what the mouse does under it. Touch uses the touch events (`touchstart`, `touchmove`, `touchend`) and not
   pointer events, because the browser cancels pointer events as soon as it starts to scroll the page, and the finger would be lost on the first swipe.
4. **A click or a tap does nothing.** A ring that spread from a click was built; the owner tried the preview and said "remove the light effect one click", so it
   was removed, with its code, its constants and its tests.
5. **A bright star carries a soft glow.** A star drawn at 1.3 px of radius or more (`HALO_FROM`) has a halo: a soft round light 6 times as wide as the star
   (`HALO_SIZE`) at 0.45 of the star's own brightness (`HALO_ALPHA`). So the biggest stars glow at rest, and a small star glows while the pointer is right on it
   and makes it big enough. The glow is a small picture built once per colour from the theme's own colour (discs of that colour laid one on another, a bright
   core and a faint edge) and stamped behind the star, so no gradient is computed for any star in any frame; the picture is built again when the theme changes.
6. **Colours: three tokens, two themes** (`app/globals.css`, in the light block and in `:root[data-theme="dark"]`): `--star` (the colour of a star),
   `--star-accent` (of an accent star, three in ten) and `--star-strength` (how strongly the whole field is drawn). Light: every star is a pale blue dot
   (`accent`) at half strength (0.5). Dark: soft white stars (`ink`) at full strength, and one in three blue. The canvas cannot read a stylesheet colour by
   itself, so the script reads the three tokens from the canvas's computed style and reads them again whenever the theme changes. No colour is written in
   a file of the field, and there is no `dark:` variant.
7. **A sticky canvas** (`.star-field`, globals.css "Star field"): the field fills the wrapper of the page, behind its content (`z-index: -1`), and holds one
   canvas that is one screen tall (`height: 100vh`) and sticks to the top of the screen (`position: sticky; top: 0`) while the page scrolls under it. A long
   page therefore costs one screen of pixels and not the page's whole height. The wrapper cuts the canvas at the page's own box with `overflow: clip`, not
   `hidden`: `hidden` makes a scroll container, and a sticky element sticks only against the scroll container it is in, so it would stop sticking. The host
   of the field must be `position: relative` with `isolation: isolate`: `glow-page` is, and the service's page gets the classes `relative isolate`.
   **The moving sky is laid out on the screen, not on the canvas:** at the top of a page the canvas starts under the site's header and rides up with the
   page until it sticks, and at the page's end it scrolls away. A star's place is therefore where it stands in the viewport, and each frame is drawn
   shifted by where the canvas is, so the stars keep one speed through both (laid out on the canvas they would ride with the page there and seem to brake
   when it sticks).
8. **It takes no input and is hidden from assistive technology.** The wrapper is `aria-hidden="true"` and has no text; it has `pointer-events: none`, so a
   click, a tap, a text selection or a focus goes to the page under it as if the field were not there. The script listens on `window`, all listeners passive,
   so it never blocks a scroll. A card, a link or a button over the field works as it did.
9. **Performance.** One screen of canvas (point 7). The pixel ratio is capped at 2. A touch screen gets fewer stars: one for each 5,500 px squared and at most
   80, against one for each 6,000 and at most 220 on a mouse screen (never fewer than 24; a 1440 x 900 window holds 216, a phone of 412 x 915 holds 69). The
   frame loop runs at the screen's own rate only while something changes fast: the pointer moved in the last 300 ms or is easing in or out, or the page
   scrolled in the last 200 ms. Otherwise it draws 30 frames a second (a mouse that rests on the page keeps its lines, at that rate). It stops while the tab is
   hidden and while the canvas is off the screen (an `IntersectionObserver`), and the time it counts does not advance while it is stopped, so nothing jumps
   when it starts again. Next keeps a page it left in the document, hidden; React unmounts the effects of such a page, so the field there stops and costs
   nothing. A frame that took long counts at most 100 ms of time. A page with no `ResizeObserver` or `IntersectionObserver` still works: it takes its size
   from the window's `resize` event and has no pause by visibility. The canvas is sized again when its box changes and when only the pixel ratio does (a
   window dragged to a sharper screen), so the picture stays sharp. With no pointer on the page a frame does no pointer work at all.
10. **Reduced motion.** With `prefers-reduced-motion: reduce` the field is one still picture (time 0, no scroll, no pointer), drawn again only when
    the canvas is resized or the theme changes; it registers no pointer or touch listener and runs no loop. The setting is watched, so switching it while the
    page is open switches the field between the two modes.
11. **Print and forced colours.** `@media print, (forced-colors: active)` hides the field (`display: none`): on paper it is only toner, and under forced
    colours the canvas's colours would not follow the visitor's.
12. **No dependency and no server work.** The field is one client leaf (`StarField`), a browser module (`star-field-run.ts`) and a pure module
    (`star-field-model.ts`). No library, no image, no request. The three pages stay Server Components; the leaf renders an empty canvas on the server and the
    script paints it after hydration.
13. **Where it stands.** The home page and the services page: the first child of the `glow-page` wrapper, so the stars lie over the glow and under the
    content. The service's page (`/en/services/[slug]`): a wrapper `relative isolate` around the page's container, with no glow.

**Not changed.** The glow (decision 022) and its strength, the cards, the feed, the hero, the service page's own content and layout, the footer, the other
pages of the shop and the account area. The contrast check is not changed: the stars sit behind the page's text at half strength in the light theme, and
a star is smaller than a letter.

**My choices the owner may overrule.**
- "The order page" was read as the service's page, where the order form is (`/en/services/[slug]`), not the page of one order inside the account area or the
  checkout. Say if one of those was meant.
- The order page gets the stars and **not** the blue glow, because the owner asked for the glow only on the home page and the services page.
- In the light theme the stars are pale blue dots at half strength, not white and not a moving light: a moving fill of light would lower the contrast of the
  grey text, which decision 022 measured at its limit, and white stars do not show on a light page.
- The same sky on every visit (a fixed seed), so the page does not change between two visits and the tests can count.
- A touch screen has fewer stars (at most 80) than a mouse screen (at most 220).

**Checked by.** `components/store/star-field-model.test.ts`, written with the model's constants (the star count and its clamps, the coarse cap and zero size;
the same sky for a seed and every field in its range, the radius from `STAR_RADIUS` and the resting alpha from `STAR_ALPHA`; a star always inside
`[-PAD, size + PAD)` for many times and scrolls, drifting with time, and a deeper star shifting more for each pixel scrolled; the twinkle's range; the
pointer's reach, strength and null; a pull never more than `PULL`, never past the pointer and none outside `REACH`; the lines only between stars near the
pointer and closer than `LINK`; the look's `NEAR_GLOW` and `NEAR_GROW`, its clamp and its strength; the halo: none just under `HALO_FROM`, and from there a
disc `HALO_SIZE` times as wide at `HALO_ALPHA` of the star's brightness), `components/store/star-field.test.tsx` (one `aria-hidden` wrapper with the class and
one canvas, no text), `e2e/star-field.spec.ts` (on each of the three pages: the canvas is attached, holds at least 24 stars, has painted, and its picture a moment later is
another one, so the loop runs; the field is `aria-hidden` with `pointer-events: none` and raises no error while the mouse moves over it; under reduced
motion the picture is the same half a second later and after the mouse has moved over it; a click on the first card's title still opens that service's
page).
