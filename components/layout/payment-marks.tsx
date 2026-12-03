// PaymentMarks: the footer's one row of the payment methods the shop takes (owner, 2026-12-03, decision 012): Visa, Mastercard,
// Vodafone Cash, Binance and InstaPay. Static: the list is lib/payments/accepted-methods.ts, nothing is read from the API.
// Each method is its logo on a small light tile (the footer is dark, the marks are made for a light background) with its name
// beside it; the logo is decoration, the name is the text. Logos are files (public/images, docs/LOGOS.md), never drawn.
import Image from "next/image";
import { ACCEPTED_PAYMENTS } from "@/lib/payments/accepted-methods";

export type PaymentMarksText = { title: string };

export function PaymentMarks({ t }: { t: PaymentMarksText }) {
  return (
    <section aria-labelledby="footer-payments" className="mt-10 border-t border-inverse-raised pt-8">
      <h2 id="footer-payments" className="text-body font-bold text-on-inverse">
        {t.title}
      </h2>
      <ul aria-labelledby="footer-payments" className="mt-4 flex flex-wrap gap-2">
        {ACCEPTED_PAYMENTS.map((method) => (
          <li
            key={method.name}
            className="inline-flex items-center gap-2 rounded-control border border-inverse-raised py-1 ps-1 pe-3 text-small text-on-inverse"
          >
            <span className="grid size-7 shrink-0 place-items-center rounded-badge bg-plate text-on-plate">
              <Image src={"/images/" + method.logo} alt="" width={20} height={20} />
            </span>
            {method.name}
          </li>
        ))}
      </ul>
    </section>
  );
}
