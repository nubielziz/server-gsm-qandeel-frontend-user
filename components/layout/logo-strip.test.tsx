import { existsSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { common } from "@/lib/i18n/messages/common";
import { logoSize } from "@/lib/site-images";
import { STRIP_LOGOS, STRIP_PHONES, STRIP_TOOLS } from "@/lib/store/logo-strip";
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

  it("shows the tools first, then the phone brands", () => {
    const alts = [...html.matchAll(/alt="([^"]+)"/g)].map((match) => match[1]);
    expect(alts).toEqual([...STRIP_TOOLS, ...STRIP_PHONES].map((logo) => logo.name));
  });

  it("the copy that closes the loop is hidden from assistive technology, and nothing is a link", () => {
    expect(html.match(/<ul/g)).toHaveLength(2);
    expect(html.match(/<ul aria-hidden="true"/g)).toHaveLength(1);
    expect(html.match(/<img/g)).toHaveLength(STRIP_LOGOS.length * 2);
    expect(html).not.toContain("<a ");
  });
});
