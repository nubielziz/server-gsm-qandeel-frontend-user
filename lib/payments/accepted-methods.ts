// The payment methods the footer names (owner, 2026-12-03, decision 012): five marks, in this order, one flat row. A fixed list
// the owner gave, written here and not read from the API. The checkout offers what staff switch on in the console; this list
// only tells a visitor what the shop can take. A method's `logo` is a file under public/images (docs/LOGOS.md): the card and
// Binance marks of payment-marks/, the Vodafone Cash and InstaPay logos of payments/ (the bundled logos of the ready-made
// payment methods, which the add-funds forms also use). The names are brand names: they are not translated.

export type AcceptedMethod = {
  name: string;
  /** A file under public/images, for example `payment-marks/visa.png` or `payments/instapay.png`. */
  logo: string;
};

export const ACCEPTED_PAYMENTS: readonly AcceptedMethod[] = [
  { name: "Visa", logo: "payment-marks/visa.png" },
  { name: "Mastercard", logo: "payment-marks/mastercard.png" },
  { name: "Vodafone Cash", logo: "payments/vodafone_cash.png" },
  { name: "Binance", logo: "payment-marks/binance.png" },
  { name: "InstaPay", logo: "payments/instapay.png" },
];
