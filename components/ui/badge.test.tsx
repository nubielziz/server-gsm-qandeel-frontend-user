// The tones of a Badge (decision 018): the accent tint, the solid primary, and one hue for each service type.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Badge, badgeToneClasses } from "./badge";

describe("Badge tones", () => {
  it("has an accent tone: the soft tint with its ink", () => {
    expect(renderToStaticMarkup(<Badge tone="accent">Featured</Badge>)).toContain("bg-accent-soft text-accent-ink");
  });

  it("keeps the inverse tone as the solid primary and the status tones as they were", () => {
    expect(badgeToneClasses.inverse).toBe("bg-primary text-on-primary");
    expect(badgeToneClasses.success).toBe("bg-success-soft text-success-ink");
    expect(badgeToneClasses.warning).toBe("bg-warning-soft text-warning-ink");
    expect(badgeToneClasses.danger).toBe("bg-danger-soft text-danger-ink");
  });

  it("gives each service type its own soft tint and ink", () => {
    for (const type of ["imei", "server", "remote", "file", "rent"] as const) {
      expect(badgeToneClasses[type]).toBe(`bg-type-${type}-soft text-type-${type}-ink`);
      expect(renderToStaticMarkup(<Badge tone={type}>Type</Badge>)).toContain(badgeToneClasses[type]);
    }
  });
});
