# 012 The footer shows five payment marks, and the logo strip shows telecom carriers

**Context.** On 2026-12-03 the owner asked for two changes to the shop's chrome. Footer: "Add Visa, MasterCard, Vodafone Cash, Binance
and InstaPay in the footer and remove anything else." Logo strip above the header: "Remove the phone logos from the logo strip and
replace them with telecom carriers." Until then the footer named 23 payment methods in three groups (cards and bank transfers,
exchange pay, crypto and Web3 wallets) and the strip showed 29 tools followed by 23 phone brands.

**Decision.**

1. **The footer list is five marks in this order: Visa, Mastercard, Vodafone Cash, Binance, InstaPay** (`lib/payments/accepted-methods.ts`,
   a flat list, not read from the API). `PaymentMarks` draws one row: each mark is its logo on the small light tile (the footer is dark
   in both themes and the marks are made for a light background, decision 006) with its name beside it. There are no group headings, no
   bank and wallet icons and no entry without a file. The three groups, bank transfers, Gate.io Pay and the 17 crypto and wallet entries
   are gone, with their texts (`footer.paymentGroups`) and the 16 files of `public/images/payment-marks` that nothing else used. A method's
   `logo` is now a path under `public/images`: Visa, Mastercard and Binance are files of `payment-marks/`, Vodafone Cash and InstaPay are the
   bundled logos of the ready-made payment methods in `payments/` (already listed in `lib/payment-logo-sizes.json`, so `npm run logos` and
   its test are unchanged). All five files are 128 x 128 pixels, drawn at the fixed 20 pixel size of the other marks.
2. **The strip holds the tools, then the carriers.** `STRIP_PHONES` is replaced by `STRIP_CARRIERS` (`lib/store/logo-strip.ts`), built from the
   files of `public/images/carriers/` with their proper names as alt text (AT&T, Verizon, Vodafone, Orange, O2, STC, du, Umniah, WE, Jawwal,
   Korek, Omantel, Turkcell, Telekom, Telefónica, Movistar, Airtel, Jio, Rakuten, Virgin Media), in an order that mixes the regions.
   `STRIP_LOGOS = [...STRIP_TOOLS, ...STRIP_CARRIERS]`; the 29 tools are untouched. `carriers/t-mobile.png` is not listed: it is
   byte for byte the same picture as `carriers/telekom.png` (the Deutsche Telekom mark), and one mark must not stand twice in the row. The
   strip's accessible name is "Tools and carriers we work with".
3. **The phone brand files stay.** `public/images/brands/` holds the brand logos that the service cards, the brand filters and the search
   suggestions look up by name (`logoCandidates`), so a file with no static reference may still be drawn. None was deleted.

**Checked by.** `components/layout/payment-marks.test.tsx` (the five names in order, one row, every file exists, the `payment-marks` folder
holds exactly the files the list uses), `components/layout/logo-strip.test.tsx` (tools then carriers, no phone brand, the carriers are
the files of the folder), `lib/payments/logo-files.test.ts` (unchanged).
