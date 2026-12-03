# 016 Contact links at the bottom of the site

**Context.** On 2026-12-03 the owner asked for contact details at the bottom of the site: Telegram, email, phone number and Facebook page. The owner
has not sent them: staff type them in the console, and the backend (decision 088) sends `contact` (`telegram`, `email`, `phone`, `facebook`, each
`null` when empty) in `GET /store/v1/config`. The footer said "no social links (none supplied)" until now.

**Decision.**

1. **A "Contact us" row** in the footer (`ContactBlock`, `components/layout/store-footer.tsx`), between the payment marks and the copyright line. A row,
   not a fifth column: the four link columns already fill the grid at `lg`, and a wrapping row fits a phone and a desktop alike. One link per detail,
   in this order: Telegram, Facebook, email, phone, each a bordered pill with an icon and its name in text. `lucide-react` has no brand marks, so:
   `Send` for Telegram, `Users` for Facebook, `Mail`, `Phone`. Telegram and Facebook say their name and open in a new tab with
   `rel="noopener noreferrer"`; an email shows the address (`mailto:`), a phone shows the number as typed, `dir="ltr"` (`tel:` with spaces and hyphens
   removed); both have the kind ("Email", "Phone") said to a screen reader before the text.
2. **Only what is sent, only what is safe.** `contactLinks` (`lib/store/shop-settings.ts`) leaves out a detail the server did not send, draws no block at
   all with none, and, as a second guard after the server's own checks, links a web address only when it starts with `https://` and parses, an email only
   when it looks like one, and a phone only when it is an optional `+` and at least four digits after spaces and hyphens are removed. A missing `contact`
   (a server that does not send it yet) means no block.
3. **Dark theme (decision 006).** The footer is a dark surface in both themes: the pills use `border-inverse-raised`, `text-on-inverse`,
   `hover:bg-inverse-raised` and the icon `text-on-inverse-muted`; no colour of their own and no `dark:`.

**Checked by.** `components/layout/contact-block.test.tsx` (drawn and not drawn, order, hrefs, new tab and `rel`, `https` only, phone `dir`, tokens),
`lib/store/shop-settings.test.ts` (`contactLinks`, the reading of `contact`).
