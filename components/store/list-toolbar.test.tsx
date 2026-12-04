// The search box and the Categories menu above the list (decision 020): what the server draws, and the address a choice goes to.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, refresh: () => {} }) }));

import { ListToolbar, toolbarQuery, type ListToolbarProps } from "./list-toolbar";

const props: ListToolbarProps = {
  action: "/en/services",
  q: "unlock",
  category: "4-imei-checks",
  options: [
    { value: "", label: "All categories" },
    { value: "4-imei-checks", label: "IMEI checks", hint: "12" },
    { value: "7-carrier-unlocks", label: "Carrier unlocks", hint: "1,820" },
  ],
  keep: [
    ["brand", "Samsung"],
    ["brand", "Apple"],
    ["sort", "popular"],
  ],
  labels: {
    search: "Search",
    searchPlaceholder: "Search services",
    searchSubmit: "Search",
    category: "Category",
    searchCategories: "Search categories",
    noCategory: "No category matches",
  },
};
const draw = (over: Partial<ListToolbarProps> = {}) => renderToStaticMarkup(createElement(ListToolbar, { ...props, ...over }));

describe("ListToolbar", () => {
  it("is one GET search form to the page, with no sort control and no filters button", () => {
    const html = draw();
    // The attributes are read one by one: the order React writes them in is not part of the page.
    const form = /<form[^>]*>/.exec(html)?.[0] ?? "";
    expect(form).toContain('action="/en/services"');
    expect(form).toContain('method="get"');
    expect(form).toContain('role="search"');
    expect(html.match(/<form/g)).toHaveLength(1);
    expect(html).not.toContain("Sort by");
    expect(html).not.toContain("Filters");
  });

  it("holds the search box with the text of the URL and a submit button", () => {
    const html = draw();
    const box = /<input[^>]*type="search"[^>]*>/.exec(html)?.[0] ?? "";
    expect(box).toContain('name="q"');
    expect(box).toContain('value="unlock"');
    expect(box).toContain('placeholder="Search services"');
    expect(/<button[^>]*type="submit"[^>]*>/.exec(html)?.[0]).toContain('aria-label="Search"');
  });

  it("carries the filters and the sort a link named as hidden fields, names repeated", () => {
    const html = draw();
    expect(html.match(/<input type="hidden" name="brand" value="[^"]+"\/>/g)).toEqual([
      '<input type="hidden" name="brand" value="Samsung"/>',
      '<input type="hidden" name="brand" value="Apple"/>',
    ]);
    expect(html).toContain('<input type="hidden" name="sort" value="popular"/>');
  });

  it("draws the Categories menu after the search box, naming the chosen category, with its hidden select", () => {
    const html = draw();
    expect(html.indexOf('name="q"')).toBeLessThan(html.indexOf('role="combobox"'));
    expect(html).toMatch(/<button[^>]*role="combobox"[^>]*>[\s\S]*?<bdi>IMEI checks<\/bdi>[\s\S]*?<\/button>/);
    expect(html).toMatch(/<select[^>]*name="category"/);
    expect(html).toContain('<option value="">All categories</option>');
    expect(html).toContain('<option value="7-carrier-unlocks">Carrier unlocks</option>');
    // The label stays for screen readers only.
    expect(html).toMatch(/<label[^>]*sr-only[^>]*>Category/);
  });

  it("says All categories while no category is chosen, and then sends no category field", () => {
    const html = draw({ category: "" });
    expect(html).toMatch(/<button[^>]*role="combobox"[^>]*>[\s\S]*?<bdi>All categories<\/bdi>[\s\S]*?<\/button>/);
    expect(/<select[^>]*>/.exec(html)?.[0]).not.toContain('name="category"');
  });
});

describe("toolbarQuery", () => {
  const form = (entries: [string, string][]) => entries as [string, FormDataEntryValue][];

  it("keeps every field with text, in order, names repeated, and drops empty ones", () => {
    const query = toolbarQuery(form([["brand", "Apple"], ["brand", "Samsung"], ["q", " kg lock "], ["max", ""], ["sort", "popular"]]));
    expect(query).toBe("brand=Apple&brand=Samsung&q=kg+lock&sort=popular");
  });

  it("keeps the form's own category fields when the menu chose nothing (a search submit)", () => {
    expect(toolbarQuery(form([["q", "a"], ["category", "4-imei-checks"]]))).toBe("q=a&category=4-imei-checks");
    expect(toolbarQuery(form([["category", "4-imei-checks"], ["category", "7-carrier-unlocks"]]))).toBe("category=4-imei-checks&category=7-carrier-unlocks");
  });

  it("replaces every category of the form with the menu's choice", () => {
    const fields = form([["category", "4-imei-checks"], ["category", "7-carrier-unlocks"], ["q", "a"], ["brand", "Apple"]]);
    expect(toolbarQuery(fields, "9-servers")).toBe("q=a&brand=Apple&category=9-servers");
  });

  it("removes the category when the menu chose All categories (the empty value), keeping the rest", () => {
    const fields = form([["category", "4-imei-checks"], ["q", "unlock"], ["brand", "Apple"]]);
    expect(toolbarQuery(fields, "")).toBe("q=unlock&brand=Apple");
  });

  it("never carries the page number: a new choice starts again at page 1", () => {
    expect(toolbarQuery(form([["q", "a"]]), "4-imei-checks")).not.toContain("page");
  });

  it("is empty for no fields", () => {
    expect(toolbarQuery([])).toBe("");
  });
});
