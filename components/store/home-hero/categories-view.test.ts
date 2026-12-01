import { describe, expect, it } from "vitest";
import type { StoreCategory } from "@/lib/api/types";
import { TOP_CATEGORIES, categoryMark, topCategories } from "./categories-view";

const category = (id: number, name: string, serviceCount: number, type: StoreCategory["type"] = "imei"): StoreCategory => ({
  id,
  slug: `${id}-${name.toLowerCase().replace(/\s+/g, "-")}`,
  name,
  type,
  serviceCount,
});

describe("topCategories", () => {
  it("lists the categories with the most services first", () => {
    const rows = topCategories([category(1, "A", 2), category(2, "B", 9), category(3, "C", 5)]);
    expect(rows.map((c) => c.name)).toEqual(["B", "C", "A"]);
  });

  it("breaks a tie by name, then by id", () => {
    const rows = topCategories([category(3, "B", 4), category(2, "A", 4), category(1, "A", 4)]);
    expect(rows.map((c) => c.id)).toEqual([1, 2, 3]);
  });

  it("takes nine rows and leaves the input as it was", () => {
    const input = Array.from({ length: 12 }, (_, i) => category(i + 1, `Category ${String.fromCharCode(65 + i)}`, i + 1));
    const rows = topCategories(input);
    expect(rows).toHaveLength(TOP_CATEGORIES);
    expect(rows[0].serviceCount).toBe(12);
    expect(input[0].serviceCount).toBe(1);
  });

  it("is empty for no categories", () => {
    expect(topCategories([])).toEqual([]);
  });
});

describe("categoryMark", () => {
  it("is the brand logo when the name starts with a known brand", () => {
    expect(categoryMark(category(1, "Samsung FRP Tools", 3))).toEqual({ kind: "logo", folder: "brands", name: "Samsung FRP Tools" });
  });

  it("finds a logo name in the middle of the name", () => {
    expect(categoryMark(category(1, "Best Samsung Tool", 3))).toEqual({ kind: "logo", folder: "brands", name: "Samsung Tool" });
  });

  it("uses a carrier logo when no brand matches", () => {
    expect(categoryMark(category(1, "Verizon Unlock", 3))).toEqual({ kind: "logo", folder: "carriers", name: "Verizon Unlock" });
  });

  it("is the icon of the service type when the name holds no logo name", () => {
    expect(categoryMark(category(1, "BEST FRP TOOL", 3, "server"))).toEqual({ kind: "icon", type: "server" });
    expect(categoryMark(category(2, "Carrier Unlock", 3, "imei"))).toEqual({ kind: "icon", type: "imei" });
  });

  it("does not take a number for the carrier Three", () => {
    expect(categoryMark(category(1, "3 Months Plans", 3, "remote"))).toEqual({ kind: "icon", type: "remote" });
  });
});
