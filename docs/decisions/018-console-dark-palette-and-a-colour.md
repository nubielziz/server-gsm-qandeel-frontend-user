# 018 The console's dark palette, and one colour for the whole site

**Context.** On 2026-12-04 the owner asked for two things. First: "change how dark mode looks on the site so it resembles the dark mode of the
admin dashboard". The shop's dark theme (decision 006) was a cool zinc grey; the console's is a warm near-black with an off-white ink. Second:
"add some colours and liveliness to the site", because the client's note is that white and black is gloomy. The shop was monochrome: `primary` was
black in light and near-white in dark, and there was no accent at all.

**Decision.**

1. **The dark theme takes the console's palette** (`frontend-admin/src/styles/index.css`, the `:root[data-theme='dark']` block). Only values change,
   in the `:root[data-theme="dark"]` block of `app/globals.css`; no component changes for it. The `themeColor` of `app/en/layout.tsx` follows the new
   page colour (`#0d0d0d`).
2. **One colour: the console's blue**, in both themes. `primary` is the blue (solid controls), and a new `accent` family serves text, tints and
   decoration. The light theme's neutrals do not change.
3. **A hue for each service type**, used on the small type mark only.

**The rule.** Pick the token by what the thing is:

| The thing | Token |
|---|---|
| A solid control or mark: the main button, a checked box, the selected pill, a count, the current page of a pager | `primary` / `primary-raised` (hover) with `on-primary` |
| Coloured text on a page or card: a link in prose, "View all" | `accent-ink` |
| A tinted background: an active tab, the "Featured" badge, the chosen segment | `accent-soft`, with `accent-ink` text |
| Decoration: the bar before a section title, the glow on a dark panel, the mark on the rail | `accent` (never under small text) |
| The mark of a service type (a tag, an icon tile, the caption under a brand) | `type-<imei, server, remote, file, rent>-soft` with `-ink`; the plain hue only for decoration |
| A dark panel (hero card, rail, footer) | `inverse` / `on-inverse`, unchanged |
| A neutral mark that must not turn blue (the logo's plate, the rail's tooltip) | `ink` with `surface` |
| Prices | `ink` |

Form controls keep their neutral borders; their focus ring is blue (`focus`).

**A. Dark theme values** (the console's `bg`, `surface` and so on; ratios are checked by `scripts/check-contrast.mjs`):

| Token | Was | Now | Console name |
|---|---|---|---|
| `page` | `#0a0a0b` | `#0d0d0d` | `bg` |
| `surface` | `#151517` | `#1a1a19` | `surface` |
| `surface-muted` | `#1b1b1e` | `#1e1e1d` | between surface and sunken |
| `surface-sunken` | `#242428` | `#262625` | `neutral-bg` |
| `surface-raised` | `#38383f` | `#3a3a37` | `line2` |
| `inverse` | `#1e1e22` | `#212120` | `sunken` |
| `inverse-raised`, `inverse-edge` | `#2c2c32`, `#2e2e35` | `#2c2c2a` | `line` |
| `ink` | `#f4f4f5` | `#f0efec` | `ink` |
| `ink-muted` | `#b1b1bb` | `#c3c2b7` | `ink2` |
| `ink-subtle` | `#8f8f9a` | `#9a998f` | `ink3`: 6.8:1 on page, 6.1:1 on surface, 5.3:1 on sunken |
| `line`, `line-strong` | `#27272c`, `#38383f` | `#2c2c2a`, `#3a3a37` | `line`, `line2` |
| `control` | `#74747f` | `#84837a` | 4.6:1 on surface (3:1 needed) |
| `success-soft` / `-ink` | `#0f2a1a` / `#86efac` | `#14301a` / `#4cc24c` | `good` (6.2:1) |
| `warning-soft` / `-ink` | `#2e2109` / `#fcd34d` | `#3a2c0a` / `#f5b93a` | `warn` (7.7:1) |
| `danger-soft` / `-ink` | `#311516` / `#fca5a5` | `#3d1a1a` / `#f07a7a` | `crit` (5.7:1) |
| `focus` | `#60a5fa` | `#6da7ec` | `accent-ink` |
| `on-inverse-muted` (dark only) | `#a1a1aa` | `#a8a79d` | a warm neighbour of the cool grey (5.8:1 on `inverse-raised`) |

Shadows, the overlay hairline, the skeleton sheen and the backdrop are neutral black or white and stay. The white `plate` stays.

**B. The colour** (light is the console's light accent; dark is its dark accent):

| Token | Light | Dark | Contrast |
|---|---|---|---|
| `primary` | `#2468c0` | `#2a6fd0` | `on-primary` (`#ffffff`) on it: 5.5:1 light, 4.9:1 dark |
| `primary-raised` (hover) | `#1c5cab` | `#2468c0` | white on it: 6.6:1, 5.5:1 |
| `accent` (decoration only) | `#2a78d6` | `#3987e5` | not used under small text |
| `accent-ink` (links, coloured text) | `#1c5cab` | `#6da7ec` | on page 6.0:1 / 7.8:1, on surface 6.6:1 / 7.0:1, on `accent-soft` 5.7:1 / 6.1:1 |
| `accent-soft` (tint) | `#e6effb` | `#14263d` | |

The service types start from the console's chart hues (`--s1` to `--s4`). The ink is drawn on the soft tint and also on a card; both reach 4.5:1:

| Type | Hue (light / dark) | Soft (light / dark) | Ink (light / dark) | Ink on its soft, light / dark |
|---|---|---|---|---|
| `imei` | `#2a78d6` / `#3987e5` | `#e6effb` / `#14263d` | `#1c5cab` / `#6da7ec` | 5.7 / 6.1 |
| `server` | `#eb6834` / `#d95926` | `#fdeee7` / `#3b2216` | `#a8400f` / `#f0a07c` | 5.5 / 7.0 |
| `remote` | `#1baf7a` / `#199e70` | `#e3f6ee` / `#10302a` | `#0b6b49` / `#4cc9a0` | 5.8 / 6.9 |
| `file` | `#eda100` / `#c98500` | `#fdf3d9` / `#3a2c0a` | `#7a4f00` / `#f5b93a` | 6.5 / 7.7 |
| `rent` | `#7c5cd6` / `#8a6fe0` | `#efeafb` / `#221a3d` | `#5a3fb0` / `#b4a0f0` | 6.4 / 7.2 |

The violet of `rent` is ours (the console has four hues).

**Where the colour shows** (kept measured):

- Solid controls turn blue by the token alone: buttons, checked boxes and switches, radio dots, the header nav pill, the current page of a pager,
  the selected pill of link tabs, the drawer's current link, counts, the skip link.
- Tinted marks: the phone tab bar's pill and the settings nav's current row (`accent-soft`, `accent-ink`), the chosen segment of a segmented
  control, the new `accent` badge tone (a merchant's rank chip, an unread notification), the underline of link tabs and the rail's edge mark (blue).
- Coloured text: links in prose (`.prose a`), the `link` button, links inside a sentence (sign-in, support, terms, receipts), "View all categories".
- Type marks: the tag on the service page, the quick view and the merchant order pages (`TypeBadge`), the icon tile where a service has no picture
  (`ServiceThumb`, `ServiceArt`, the home hero's category rows), and the type's name under a brand on a card.
- A soft blue glow (`glow-inverse`, `accent` at 18% in the bottom corner on the start side) on the home hero's dark card and banners (through `litSurface`)
  and on the footer. It is drawn under the content, so text keeps its contrast (checked with the glow over `inverse`).
- A 4px accent bar before the title of every `Section` (`components/layout/container.tsx`).
- Moved off `primary` to a neutral because they must not turn blue: the logo's fallback mark (`logo.tsx`) and the GSM mark of the error page
  (`bg-ink text-surface`), and the rail's tooltip (`ink` on `surface`).

**Changing the colour later.** Edit these values in `app/globals.css` and nothing else: `primary`, `primary-raised`, `on-primary` (light in `@theme`, dark
in the dark block) and `accent`, `accent-ink`, `accent-soft` (the same), then run `node scripts/check-contrast.mjs`. The script reads the file, takes the
light and the dark value of every colour token and checks every pair of text on its background (4.5:1 for text, 3:1 for the border of a control and the focus
ring); `npm run lint` runs it, so GitHub does too. Change a failing value by the smallest step. A type hue is changed the same way, in its three tokens.

**Checked by.** `scripts/check-contrast.mjs` (92 pairs, both themes), `app/en/layout.test.ts` (the theme colours of the browser's bars),
`components/account/overview/overview-header.test.tsx` (the accent rank chip), `components/ui/badge.test.tsx` (the accent and type tones),
`components/merchant/type-badge.test.tsx`, `components/layout/container.test.tsx` (the section bar), `components/store/banner.test.ts` (the glow).
Decision 006 stays as written for the mechanism of the two themes; its values and its "monochrome" look are replaced by this decision.
