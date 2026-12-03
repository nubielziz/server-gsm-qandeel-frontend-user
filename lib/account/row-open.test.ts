// The rule of a row click (./row-open.ts, shop decision 017): a plain click on the row opens it, anything else is left alone.
import { describe, expect, it } from "vitest";
import { rowClickOpens, type RowClick } from "./row-open";

const plain: RowClick = { button: 0, modified: false, onControl: false, selecting: false, handled: false };

describe("rowClickOpens", () => {
  it("opens the row on a plain main-button click", () => {
    expect(rowClickOpens(plain)).toBe(true);
  });

  it("leaves a click on a link, a button or a dialog of the row to that control", () => {
    expect(rowClickOpens({ ...plain, onControl: true })).toBe(false);
  });

  it("does not open the row while the visitor selects text to copy it", () => {
    expect(rowClickOpens({ ...plain, selecting: true })).toBe(false);
  });

  it("ignores the other mouse buttons and a click with a modifier key", () => {
    expect(rowClickOpens({ ...plain, button: 1 })).toBe(false);
    expect(rowClickOpens({ ...plain, button: 2 })).toBe(false);
    expect(rowClickOpens({ ...plain, modified: true })).toBe(false);
  });

  it("ignores a click something inside the row already handled", () => {
    expect(rowClickOpens({ ...plain, handled: true })).toBe(false);
  });
});
