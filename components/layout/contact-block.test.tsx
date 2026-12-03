// The footer's "Contact us" row (decision 016): one link per detail the server sends, in the order Telegram, Facebook, email, phone;
// nothing at all with none; web links only over https and in a new tab; dark theme tokens only.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { contactLinks, type ShopContact } from "@/lib/store/shop-settings";
import { ContactBlock } from "./store-footer";

const contact = (over: Partial<ShopContact> = {}): ShopContact => ({ telegram: null, email: null, phone: null, facebook: null, ...over });
const draw = (details: ShopContact | null) => renderToStaticMarkup(<ContactBlock links={contactLinks(details)} />);
const hrefs = (html: string) => [...html.matchAll(/href="([^"]*)"/g)].map((match) => match[1]);
const count = (html: string, pattern: RegExp) => (html.match(pattern) ?? []).length;

const ALL = contact({
  telegram: "https://t.me/imeihub",
  facebook: "https://www.facebook.com/imeihub",
  email: "help@example.test",
  phone: "+962 7 9000-0000",
});

describe("ContactBlock", () => {
  it("draws nothing when the server sent no detail (or none that can be linked)", () => {
    expect(draw(null)).toBe("");
    expect(draw(contact())).toBe("");
    expect(draw(contact({ telegram: "http://t.me/x", email: "not an email" }))).toBe("");
  });

  it("draws the heading and one link per detail, in the order Telegram, Facebook, email, phone", () => {
    const html = draw(ALL);
    expect(html).toContain(">Contact us</h2>");
    expect(hrefs(html)).toEqual([
      "https://t.me/imeihub",
      "https://www.facebook.com/imeihub",
      "mailto:help@example.test",
      "tel:+962790000000",
    ]);
    expect(html.indexOf("Telegram")).toBeLessThan(html.indexOf("Facebook"));
    expect(html.indexOf("Facebook")).toBeLessThan(html.indexOf("help@example.test"));
    expect(html.indexOf("help@example.test")).toBeLessThan(html.indexOf("+962 7 9000-0000"));
  });

  it("draws only the details that were sent", () => {
    expect(hrefs(draw(contact({ email: "help@example.test" })))).toEqual(["mailto:help@example.test"]);
    expect(hrefs(draw(contact({ facebook: "https://fb.me/imeihub", phone: "+44 20 7946 0000" })))).toEqual([
      "https://fb.me/imeihub",
      "tel:+442079460000",
    ]);
  });

  it("opens the two web links in a new tab with noopener noreferrer, and leaves the email and the phone in place", () => {
    const html = draw(ALL);
    expect(count(html, /target="_blank"/g)).toBe(2);
    expect(count(html, /rel="noopener noreferrer"/g)).toBe(2);
    expect(count(html, /<a /g)).toBe(4);
    expect(draw(contact({ email: "help@example.test", phone: "+44 20 7946 0000" }))).not.toContain("_blank");
  });

  it("puts the name in text beside every icon, and hides the icon from a screen reader", () => {
    const html = draw(ALL);
    expect(count(html, /<svg/g)).toBe(4);
    expect(count(html, /<svg[^>]*aria-hidden="true"/g)).toBe(4);
    expect(html).toContain("Telegram");
    expect(html).toContain("Facebook");
    expect(html).toContain('<span class="sr-only">Email </span>');
    expect(html).toContain('<span class="sr-only">Phone </span>');
  });

  it("shows the phone as typed, left to right", () => {
    expect(draw(ALL)).toContain('<span dir="ltr">+962 7 9000-0000</span>');
  });

  it("never draws a link that is not https (a javascript: or http: address from the server)", () => {
    const html = draw(contact({ telegram: "javascript:alert(1)", facebook: "http://facebook.com/x", email: "help@example.test" }));
    expect(hrefs(html)).toEqual(["mailto:help@example.test"]);
    expect(html).not.toContain("javascript:");
  });

  it("uses the theme's tokens, not a colour of its own or a dark: variant (decision 006)", () => {
    const html = draw(ALL);
    expect(html).not.toContain("dark:");
    expect(html).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(html).toContain("text-on-inverse");
    expect(html).toContain("border-inverse-raised");
  });
});
