// The searchable select as the server draws it: the button a person uses, and the hidden select that carries the value; and the
// search the panel runs over its options (the panel itself opens in the browser: e2e/catalog-filters.spec.ts).
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SearchSelect, matchOptions, type SearchSelectProps } from "./search-select";

const options = [
  { value: "", label: "All categories" },
  { value: "4-imei-checks", label: "IMEI checks", hint: "12" },
  { value: "7-carrier-unlocks", label: "Carrier unlocks", hint: "1,820" },
];
const draw = (over: Partial<SearchSelectProps> = {}) =>
  renderToStaticMarkup(
    <SearchSelect
      name="category"
      label="Category"
      options={options}
      searchPlaceholder="Search categories"
      noMatch="No category matches"
      {...over}
    />,
  );
const button = (html: string) => /<button[^>]*role="combobox"[^>]*>/.exec(html)?.[0] ?? "";
const select = (html: string) => /<select[^>]*>/.exec(html)?.[0] ?? "";

describe("SearchSelect", () => {
  it("is a button the label points at, closed, that says the chosen option", () => {
    const html = draw({ value: "7-carrier-unlocks" });
    const id = /id="([^"]+)"/.exec(button(html))?.[1];
    expect(id).toBeTruthy();
    expect(html).toContain(`<label for="${id}"`);
    expect(button(html)).toContain('aria-haspopup="listbox"');
    expect(button(html)).toContain('aria-expanded="false"');
    expect(html).toMatch(/<button[^>]*role="combobox"[^>]*>[\s\S]*?<bdi>Carrier unlocks<\/bdi>[\s\S]*?<\/button>/);
  });

  it("says the option of the empty value (All categories) while nothing is chosen, and the default value when uncontrolled", () => {
    expect(draw()).toMatch(/<button[^>]*role="combobox"[^>]*>[\s\S]*?<bdi>All categories<\/bdi>[\s\S]*?<\/button>/);
    expect(draw({ defaultValue: "4-imei-checks" })).toMatch(/<button[^>]*role="combobox"[^>]*>[\s\S]*?<bdi>IMEI checks<\/bdi>[\s\S]*?<\/button>/);
  });

  it("can hide its label and keep it as the button's name", () => {
    const html = draw({ labelHidden: true });
    expect(html).toMatch(/<label[^>]*class="[^"]*sr-only[^"]*"[^>]*>Category/);
  });

  it("without a label it is a bare button named by aria-label", () => {
    const html = draw({ label: undefined, "aria-label": "Category" });
    expect(html).not.toContain("<label");
    expect(button(html)).toContain('aria-label="Category"');
  });

  it("keeps a native select for the value and the options, hidden from sight and from assistive technology", () => {
    const html = draw({ value: "4-imei-checks" });
    expect(select(html)).toContain('name="category"');
    expect(select(html)).toContain('aria-hidden="true"');
    expect(select(html)).toContain('tabindex="-1"');
    expect(select(html)).toContain('class="sr-only"');
    expect(html).toContain('<option value="">All categories</option>');
    expect(html).toContain('<option value="4-imei-checks" selected="">IMEI checks</option>');
    expect(html).toContain('<option value="7-carrier-unlocks">Carrier unlocks</option>');
  });

  it("leaves the empty value out of a form submit (an unnamed select is not sent)", () => {
    expect(select(draw({ value: "" }))).not.toContain("name=");
    expect(select(draw({ value: "4-imei-checks" }))).toContain('name="category"');
  });

  it("does not put the list in the server HTML: it is drawn when the panel opens", () => {
    const html = draw({ value: "4-imei-checks" });
    expect(html).not.toContain('role="option"');
    expect(html).not.toContain('role="listbox"');
    expect(html).not.toContain("Search categories");
    expect(html).toMatch(/<div[^>]*popover="auto"[^>]*><\/div>/);
  });

  it("does not open before the script has loaded (the button names no panel in the server HTML)", () => {
    expect(button(draw())).not.toContain("popovertarget");
  });

  it("marks the button, not the hidden select, when the field has an error or is required", () => {
    const html = draw({ error: "Choose a category.", required: true });
    expect(button(html)).toContain('aria-invalid="true"');
    expect(button(html)).toContain('aria-required="true"');
    expect(button(html)).toMatch(/aria-describedby="[^"]*-error"/);
    expect(select(html)).not.toContain("aria-invalid");
    expect(select(html)).not.toContain("required");
    expect(html).toContain("Choose a category.");
  });

  it("still shows a value the list does not offer (an old link), as it is written", () => {
    const html = draw({ value: "9-gone" });
    expect(html).toContain('<option value="9-gone" selected="">9-gone</option>');
    expect(html).toMatch(/<button[^>]*role="combobox"[^>]*>[\s\S]*?<bdi>9-gone<\/bdi>[\s\S]*?<\/button>/);
  });

  it("says the placeholder when the value is none of the options, and offers an empty choice only then", () => {
    const bare = [{ value: "a", label: "Alpha" }];
    const html = draw({ options: bare, placeholder: "Pick one" });
    expect(html).toMatch(/<button[^>]*role="combobox"[^>]*>[\s\S]*?Pick one[\s\S]*?<\/button>/);
    expect(html).toMatch(/<option[^>]*value=""[^>]*disabled=""[^>]*>Pick one<\/option>/);
    // The list already has an empty choice of its own: no second one.
    expect(draw({ placeholder: "Pick one" })).not.toContain('disabled=""');
  });
});

describe("matchOptions", () => {
  it("keeps every option, in order, for an empty search", () => {
    expect(matchOptions(options, "")).toEqual(options);
    expect(matchOptions(options, "   ")).toEqual(options);
  });

  it("finds a text anywhere in the label, without caring about case", () => {
    expect(matchOptions(options, "unlock").map((option) => option.label)).toEqual(["Carrier unlocks"]);
    expect(matchOptions(options, "CHECKS").map((option) => option.label)).toEqual(["IMEI checks"]);
    expect(matchOptions(options, "  eck ").map((option) => option.label)).toEqual(["IMEI checks"]);
    expect(matchOptions(options, "c").map((option) => option.label)).toEqual(["All categories", "IMEI checks", "Carrier unlocks"]);
  });

  it("does not care about accents, and keeps the order it was given (the staff's order of the groups)", () => {
    const named = [{ label: "Zebra" }, { label: "Café services" }, { label: "Alpha" }];
    expect(matchOptions(named, "cafe")).toEqual([{ label: "Café services" }]);
    expect(matchOptions(named, "a").map((option) => option.label)).toEqual(["Zebra", "Café services", "Alpha"]);
  });

  it("is empty when nothing matches", () => {
    expect(matchOptions(options, "zzz")).toEqual([]);
  });
});
