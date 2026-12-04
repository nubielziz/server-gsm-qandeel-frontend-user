// The star field as the server sends it (decision 023): one hidden wrapper holding one empty canvas, and nothing a reader of the page
// would hear or see. The canvas is drawn only in the browser (star-field-run.ts, covered by e2e/star-field.spec.ts); the Node tests
// never run an effect, so this is the whole of what they can see. The run module is mocked: it needs a canvas and the page.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("./star-field-run", () => ({ runStarField: vi.fn(() => () => undefined) }));

import { StarField } from "./star-field";

describe("StarField, as the server sends it", () => {
  const html = renderToStaticMarkup(createElement(StarField));

  it("is one wrapper hidden from assistive technology, with the star-field class, holding one canvas", () => {
    expect(html).toBe('<div aria-hidden="true" class="star-field"><canvas></canvas></div>');
    expect(html.match(/aria-hidden="true"/g)).toHaveLength(1);
    expect(html.match(/<canvas/g)).toHaveLength(1);
  });

  it("has no text, no link and no control", () => {
    expect(html.replace(/<[^>]*>/g, "")).toBe("");
    expect(html).not.toMatch(/<(a|button|input|select|textarea)\b/);
    expect(html).not.toContain("tabindex");
  });

  it("draws nothing yet: the stars and the motion setting are set by the script", () => {
    expect(html).not.toContain("data-stars");
    expect(html).not.toContain("data-motion");
  });
});
