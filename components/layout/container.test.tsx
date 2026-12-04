// Section (components/layout/container.tsx): the accent bar before a section's title (decision 018).
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Section } from "./container";

describe("Section", () => {
  it("puts a 4px accent bar before the title, hidden from assistive technology, and leaves the heading's text alone", () => {
    const html = renderToStaticMarkup(
      <Section title="Featured" headingId="featured">
        <p>Body</p>
      </Section>,
    );
    expect(html).toContain(
      '<span aria-hidden="true" class="mt-[0.3em] h-[0.73em] w-1 shrink-0 rounded-full bg-accent"></span>Featured</h2>',
    );
    expect(html).toContain('<h2 id="featured"');
  });

  it("draws no bar when there is no title", () => {
    const html = renderToStaticMarkup(
      <Section actions={<button type="button">View all</button>}>
        <p>Body</p>
      </Section>,
    );
    expect(html).not.toContain("bg-accent");
    expect(html).not.toContain("<h2");
  });
});
