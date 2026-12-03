import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { common } from "@/lib/i18n/messages/common";
import { ACCEPTED_PAYMENTS } from "@/lib/payments/accepted-methods";
import { PaymentMarks } from "./payment-marks";

const IMAGES = path.join(__dirname, "../../public/images");
const text = { title: common.footer.payments };

describe("PaymentMarks", () => {
  it("names the five methods of the owner's list, in order, in one flat row", () => {
    expect(ACCEPTED_PAYMENTS.map((method) => method.name)).toEqual(["Visa", "Mastercard", "Vodafone Cash", "Binance", "InstaPay"]);
    const html = renderToStaticMarkup(<PaymentMarks t={text} />);
    const names = [...html.matchAll(/<\/span>([^<]+)<\/li>/g)].map((match) => match[1]);
    expect(names).toEqual(["Visa", "Mastercard", "Vodafone Cash", "Binance", "InstaPay"]);
    expect(html).toContain("Payment methods");
    expect(html.match(/<ul/g)).toHaveLength(1);
    expect(html).not.toContain("<h3");
  });

  it("every logo it names is a file, and the marks folder holds no file the list does not use", () => {
    for (const method of ACCEPTED_PAYMENTS) expect(existsSync(path.join(IMAGES, method.logo)), method.logo).toBe(true);
    const used = ACCEPTED_PAYMENTS.flatMap((method) => (method.logo.startsWith("payment-marks/") ? [method.logo.slice("payment-marks/".length)] : []));
    expect(readdirSync(path.join(IMAGES, "payment-marks")).sort()).toEqual(used.sort());
  });

  it("draws each logo as decoration, from the file the list names", () => {
    const html = renderToStaticMarkup(<PaymentMarks t={text} />);
    expect(html.match(/<img/g)).toHaveLength(ACCEPTED_PAYMENTS.length);
    // The image component writes the file as a path, or inside its `url=` parameter when it goes through the optimizer.
    for (const method of ACCEPTED_PAYMENTS) {
      expect(html.includes(method.logo) || html.includes(encodeURIComponent(method.logo)), method.name).toBe(true);
    }
    expect(html).not.toMatch(/<img[^>]*alt="[^"]+"/);
  });
});
