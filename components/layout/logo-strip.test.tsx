import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { common } from "@/lib/i18n/messages/common";
import { logoSize } from "@/lib/site-images";
import { STRIP_CARRIERS, STRIP_LOGOS, STRIP_TOOLS } from "@/lib/store/logo-strip";
import { LogoStrip } from "./logo-strip";

const html = renderToStaticMarkup(<LogoStrip label={common.logoStrip} />);

describe("LogoStrip", () => {
  it("every logo is a file with a recorded size, named once", () => {
    for (const logo of STRIP_LOGOS) {
      expect(existsSync(path.join(__dirname, "../../public/images", logo.file)), logo.file).toBe(true);
      expect(logoSize(logo.file), logo.file).not.toBeNull();
    }
    expect(new Set(STRIP_LOGOS.map((logo) => logo.file)).size).toBe(STRIP_LOGOS.length);
    expect(new Set(STRIP_LOGOS.map((logo) => logo.name)).size).toBe(STRIP_LOGOS.length);
  });

  it("shows the tools first, then the telecom carriers, and no phone brand", () => {
    // The markup escapes an ampersand in the alt text (AT&T).
    const alts = [...html.matchAll(/alt="([^"]+)"/g)].map((match) => match[1].replace(/&amp;/g, "&"));
    expect(alts).toEqual([...STRIP_TOOLS, ...STRIP_CARRIERS].map((logo) => logo.name));
    expect(STRIP_LOGOS).toEqual([...STRIP_TOOLS, ...STRIP_CARRIERS]);
    for (const phone of ["Apple", "Samsung", "Xiaomi", "Huawei"]) expect(alts).not.toContain(phone);
  });

  it("the carriers are the files of the carriers folder under their proper names", () => {
    expect(STRIP_CARRIERS.map((logo) => logo.name)).toEqual([
      "AT&T",
      "Verizon",
      "Vodafone",
      "Orange",
      "O2",
      "STC",
      "du",
      "Umniah",
      "WE",
      "Jawwal",
      "Korek",
      "Omantel",
      "Turkcell",
      "Telekom",
      "Telefónica",
      "Movistar",
      "Airtel",
      "Jio",
      "Rakuten",
      "Virgin Media",
    ]);
    // carriers/t-mobile.png is the same picture as carriers/telekom.png, so the strip names Telekom only.
    const folder = readdirSync(path.join(__dirname, "../../public/images/carriers")).map((file) => "carriers/" + file);
    expect(STRIP_CARRIERS.map((logo) => logo.file).sort()).toEqual(folder.filter((file) => file !== "carriers/t-mobile.png").sort());
  });

  it("the copy that closes the loop is hidden from assistive technology, and nothing is a link", () => {
    expect(html.match(/<ul/g)).toHaveLength(2);
    expect(html.match(/<ul aria-hidden="true"/g)).toHaveLength(1);
    expect(html.match(/<img/g)).toHaveLength(STRIP_LOGOS.length * 2);
    expect(html).not.toContain("<a ");
  });
});
