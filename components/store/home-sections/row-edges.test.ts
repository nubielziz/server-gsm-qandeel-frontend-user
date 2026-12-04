import { describe, expect, it } from "vitest";
import { rowState, rowStep, showsBack, showsForward, type RowMetrics } from "./row-edges";

const row = (scrollLeft: number, scrollWidth = 3000, clientWidth = 1000): RowMetrics => ({ scrollLeft, scrollWidth, clientWidth });

describe("rowState: where the row stands", () => {
  it("is at the start before any scrolling", () => {
    expect(rowState(row(0))).toBe("start");
  });

  it("is in the middle between the ends", () => {
    expect(rowState(row(1))).toBe("start");
    expect(rowState(row(2))).toBe("middle");
    expect(rowState(row(1000))).toBe("middle");
    expect(rowState(row(1998))).toBe("middle");
  });

  it("is at the end when the last pixel is in view", () => {
    expect(rowState(row(2000))).toBe("end");
    expect(rowState(row(1999))).toBe("end");
  });

  it("counts a fraction of a pixel from an end as that end", () => {
    expect(rowState(row(0.4))).toBe("start");
    expect(rowState(row(1999.6))).toBe("end");
    expect(rowState(row(1999.4))).toBe("end");
  });

  it("fits when the content is no wider than the box, or wider by a pixel", () => {
    expect(rowState(row(0, 1000, 1000))).toBe("fits");
    expect(rowState(row(0, 640, 1000))).toBe("fits");
    expect(rowState(row(0, 1000.6, 1000))).toBe("fits");
    expect(rowState(row(0, 1001, 1000))).toBe("fits");
    expect(rowState(row(0, 1002, 1000))).toBe("start");
  });

  it("fits for a box with no size yet", () => {
    expect(rowState(row(0, 0, 0))).toBe("fits");
  });
});

describe("the buttons", () => {
  it("shows none when everything fits", () => {
    expect(showsBack("fits")).toBe(false);
    expect(showsForward("fits")).toBe(false);
  });

  it("hides the back button at the start and the forward button at the end", () => {
    expect(showsBack("start")).toBe(false);
    expect(showsForward("start")).toBe(true);
    expect(showsBack("end")).toBe(true);
    expect(showsForward("end")).toBe(false);
  });

  it("shows both in the middle", () => {
    expect(showsBack("middle")).toBe(true);
    expect(showsForward("middle")).toBe(true);
  });
});

describe("rowStep: how far a click scrolls", () => {
  it("is about one view, forward or back", () => {
    expect(rowStep(1000, 1)).toBe(900);
    expect(rowStep(1000, -1)).toBe(-900);
    expect(rowStep(1376, 1)).toBe(1238);
  });

  it("is never zero", () => {
    expect(rowStep(0, 1)).toBe(1);
    expect(rowStep(0, -1)).toBe(-1);
    expect(rowStep(1, 1)).toBe(1);
  });
});
