// The service type tag (components/merchant/type-badge.tsx): its label, in the hue of its type (decision 018).
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { common } from "@/lib/i18n/messages/common";
import { TypeBadge, typeTone } from "./type-badge";

describe("TypeBadge", () => {
  it("draws each service type with its label in its own hue", () => {
    for (const type of ["imei", "server", "remote", "file", "rent"] as const) {
      const html = renderToStaticMarkup(<TypeBadge type={type} t={common} />);
      expect(html, type).toContain(`bg-type-${type}-soft text-type-${type}-ink`);
      expect(html, type).toContain(common.serviceType[type]);
    }
  });

  it("keeps a type the site does not know as a plain outlined tag with its raw name", () => {
    expect(typeTone("gift_card")).toBe("outline");
    const html = renderToStaticMarkup(<TypeBadge type="gift_card" t={common} />);
    expect(html).toContain("border border-line-strong");
    expect(html).toContain(">gift_card<");
  });
});
