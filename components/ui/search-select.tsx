"use client";
// SearchSelect: a searchable select for any list of choices (the Categories menu of the services page). It feels like CountrySelect
// (country-select.tsx) and is built the same way: a button (`role="combobox"`) in the look of a text field shows the chosen
// option and a chevron; it opens a panel (a native popover placed by useAnchoredPopover) with a search box and the options as a
// `listbox`, mounted only when the panel opens, so the search starts empty each time and a long list is never in the server HTML.
// A `<select>` hidden from sight and from assistive technology carries the field's `name`, the options and the value, so a form
// submit before the script loads, and the server HTML, stay those of a plain select (an empty value is left out of a submit).
// Keyboard: Enter, Space or an arrow opens the panel; a letter opens it with that letter in the search box; in the panel the search
// box keeps the focus, Up, Down, Home and End move the marked option, Enter chooses it, Tab closes the panel and Esc is the
// popover's own. A search matches anywhere in an option's label, case and accents aside, and keeps the options in the order given.
// It takes its texts as props, like any component of `components/ui` that a page names in its own words.
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { useMounted } from "@/lib/use-mounted";
import { Field, type FieldControlProps, type FieldMessages } from "./field";
import { controlBoxClasses } from "./input";
import { useAnchoredPopover } from "./use-anchored-popover";

export type SearchSelectOption = {
  /** What the field's value becomes ("" is a choice like any other: "All categories"). */
  value: string;
  /** The text of the option, named in the page's language. Text of the API is drawn as it comes. */
  label: string;
  /** A muted text at the end of the line: the number of services of a category. */
  hint?: string;
};

export type SearchSelectProps = FieldMessages & {
  /** Overrides the generated id of the button (the label points at it). */
  id?: string;
  /** The field's name (on the hidden select). Nothing is submitted while the value is "". */
  name?: string;
  options: readonly SearchSelectOption[];
  /** The chosen value, to control the field. Without it the field keeps its own value, starting at `defaultValue`. */
  value?: string;
  defaultValue?: string;
  /** Called with the new value when a person chooses an option. */
  onChange?: (value: string) => void;
  /** What the button says while the value is none of the options. */
  placeholder?: string;
  /** The name and the placeholder of the search box in the panel ("Search categories"). */
  searchPlaceholder: string;
  /** What the panel says when the search finds nothing ("No category matches"). */
  noMatch: string;
  disabled?: boolean;
  /** The button's name when the field has no visible label. */
  "aria-label"?: string;
  /** Classes for the box around the button. */
  className?: string;
};

/** A search text and an option's label compared without case or accents. */
function fold(text: string): string {
  return text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
}

/** The options whose label holds the search text (anywhere in it), in their own order; every option for an empty search. */
export function matchOptions<T extends { label: string }>(options: readonly T[], query: string): readonly T[] {
  const wanted = fold(query.trim());
  if (wanted === "") return options;
  return options.filter((option) => fold(option.label).includes(wanted));
}

/** A searchable select. Uncontrolled by default (`defaultValue`), controlled with `value`. */
export function SearchSelect({
  label,
  hint,
  error,
  required,
  optionalLabel,
  labelHidden,
  fieldClassName,
  id,
  name,
  options,
  value: controlled,
  defaultValue = "",
  onChange,
  placeholder,
  searchPlaceholder,
  noMatch,
  disabled,
  "aria-label": ariaLabel,
  className,
}: SearchSelectProps) {
  const mounted = useMounted();
  const base = useId().replace(/:/g, "");
  const panelId = `ss${base}`;
  const listId = `${panelId}-list`;
  const [kept, setKept] = useState(defaultValue);
  const value = controlled ?? kept;
  // How many times the panel opened: each opening mounts a fresh list (an empty search, the chosen option in sight).
  const [opens, setOpens] = useState(0);
  // The letter that opened the panel from the keyboard: the search box starts with it.
  const [seed, setSeed] = useState("");
  const { anchor, panel, open, show, hide, onBeforeToggle, onToggle } = useAnchoredPopover<HTMLButtonElement>({
    minWidth: 288,
    maxHeight: 360,
    onOpenChange: (open) => {
      if (open) setOpens((count) => count + 1);
      else setSeed("");
    },
  });

  const known = options.find((option) => option.value === value);
  // A value the list does not offer (an old link) is still shown, as it is written.
  const chosen = known ?? (value ? { value, label: value } : null);

  function change(next: string) {
    setKept(next);
    onChange?.(next);
  }

  function choose(next: string) {
    change(next);
    hide();
    anchor.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      show();
      return;
    }
    // A letter typed on the closed button starts a search, as typing on a native select jumps to a name.
    if (event.key.length === 1 && event.key !== " " && !event.ctrlKey && !event.metaKey && !event.altKey && !open) {
      event.preventDefault();
      setSeed(event.key);
      show();
    }
  }

  const control = (wiring: Partial<FieldControlProps>) => {
    const buttonId = wiring.id ?? `${panelId}-button`;
    return (
      <div className={cn("relative", className)}>
        <button
          ref={anchor}
          type="button"
          id={buttonId}
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-describedby={wiring["aria-describedby"]}
          aria-invalid={wiring["aria-invalid"] ?? (error ? true : undefined)}
          aria-required={wiring.required}
          aria-label={ariaLabel}
          disabled={disabled}
          popoverTarget={mounted ? panelId : undefined}
          onKeyDown={onKeyDown}
          className={cn(controlBoxClasses, "flex h-11 items-center gap-2.5 text-start")}
        >
          {chosen ? (
            <span className="min-w-0 flex-1 truncate">
              <bdi>{chosen.label}</bdi>
            </span>
          ) : (
            <span className="min-w-0 flex-1 truncate text-ink-subtle">{placeholder}</span>
          )}
          <ChevronDown
            aria-hidden="true"
            className={cn("size-4 shrink-0 text-ink-subtle transition-transform", open && "rotate-180")}
          />
        </button>
        {/* The form's value and the options in the server HTML. Not a control a person meets. */}
        <select
          name={value === "" ? undefined : name}
          value={value}
          onChange={(event) => change(event.target.value)}
          disabled={disabled}
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
        >
          {placeholder !== undefined && !options.some((option) => option.value === "") ? (
            <option value="" disabled>
              {placeholder}
            </option>
          ) : null}
          {known || !value ? null : <option value={value}>{value}</option>}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <div
          ref={panel}
          id={panelId}
          popover="auto"
          onBeforeToggle={onBeforeToggle}
          onToggle={onToggle}
          className="popover-menu overflow-hidden p-0"
        >
          {opens > 0 ? (
            <SearchSelectList
              key={opens}
              id={listId}
              labelledBy={buttonId}
              options={options}
              selected={value}
              initialQuery={seed}
              searchPlaceholder={searchPlaceholder}
              noMatch={noMatch}
              onSelect={choose}
              onTab={hide}
            />
          ) : null}
        </div>
      </div>
    );
  };

  if (!label) return control({ id, "aria-invalid": error ? true : undefined, required });
  return (
    <Field
      label={label}
      hint={hint}
      error={error}
      required={required}
      optionalLabel={optionalLabel}
      labelHidden={labelHidden}
      fieldClassName={fieldClassName}
      id={id}
    >
      {control}
    </Field>
  );
}

type SearchSelectListProps = {
  id: string;
  labelledBy: string;
  options: readonly SearchSelectOption[];
  selected: string;
  initialQuery: string;
  searchPlaceholder: string;
  noMatch: string;
  onSelect: (value: string) => void;
  onTab: () => void;
};

/** The inside of the panel: the search box and the options it filters. Mounted when the panel opens. */
function SearchSelectList({ id, labelledBy, options, selected, initialQuery, searchPlaceholder, noMatch, onSelect, onTab }: SearchSelectListProps) {
  const [query, setQuery] = useState(initialQuery);
  // An option keeps its place in the whole list for its id, however the search narrows what is shown.
  const numbered = useMemo(() => options.map((option, index) => ({ ...option, index })), [options]);
  const shown = useMemo(() => matchOptions(numbered, query), [numbered, query]);
  // The marked option, by its place in the shown options. It starts on the chosen option; a list opened by a typed letter starts on its
  // best answer, the first one, so Enter chooses what the letter found.
  const [marked, setMarked] = useState(() => (initialQuery === "" ? Math.max(0, shown.findIndex((option) => option.value === selected)) : 0));
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const at = Math.min(marked, shown.length - 1);
  const optionId = (index: number) => `${id}-${index}`;

  // The list mounts when its panel opens: the search box takes the focus then.
  useEffect(() => {
    search.current?.focus();
  }, []);

  // The marked option stays in sight (the first time, the chosen option is scrolled to).
  useEffect(() => {
    list.current?.querySelector('[data-marked="true"]')?.scrollIntoView({ block: "nearest" });
  }, [at, shown]);

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // An input method's Enter confirms its text; it does not choose an option.
    if (event.nativeEvent.isComposing) return;
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        if (shown.length > 0) setMarked((at + 1) % shown.length);
        break;
      case "ArrowUp":
        event.preventDefault();
        if (shown.length > 0) setMarked((at - 1 + shown.length) % shown.length);
        break;
      case "Home":
        if (query !== "") break; // with text in the box, Home moves the caret
        event.preventDefault();
        setMarked(0);
        break;
      case "End":
        if (query !== "") break;
        event.preventDefault();
        setMarked(shown.length - 1);
        break;
      case "Enter":
        // Never the form's submit, with or without an option to choose.
        event.preventDefault();
        if (shown[at]) onSelect(shown[at].value);
        break;
      case "Tab":
        onTab();
        break;
    }
  }

  return (
    <div className="flex max-h-[inherit] flex-col">
      <div className="relative shrink-0 border-b border-line p-1.5">
        <Search aria-hidden="true" className="pointer-events-none absolute start-4.5 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" />
        <input
          ref={search}
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={id}
          aria-autocomplete="list"
          aria-activedescendant={shown[at] ? optionId(shown[at].index) : undefined}
          aria-label={searchPlaceholder}
          placeholder={searchPlaceholder}
          dir="auto"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="done"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setMarked(0);
          }}
          onKeyDown={onKeyDown}
          className="h-11 w-full rounded-control bg-transparent ps-10 pe-3 text-base text-ink placeholder:text-ink-subtle md:text-body"
        />
      </div>
      <ul ref={list} id={id} role="listbox" aria-labelledby={labelledBy} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5">
        {shown.map((option, position) => (
          <li
            key={option.value}
            id={optionId(option.index)}
            role="option"
            aria-selected={option.value === selected}
            data-marked={position === at}
            onPointerMove={() => {
              if (position !== at) setMarked(position);
            }}
            onClick={() => onSelect(option.value)}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-control px-3 text-body text-ink data-[marked=true]:bg-surface-muted"
          >
            <span className="min-w-0 flex-1 truncate">
              <bdi>{option.label}</bdi>
            </span>
            {option.hint ? (
              <span dir="ltr" className="shrink-0 text-small text-ink-subtle tabular-nums">
                {option.hint}
              </span>
            ) : null}
            <Check aria-hidden="true" className={cn("size-4 shrink-0", option.value === selected ? "opacity-100" : "opacity-0")} />
          </li>
        ))}
      </ul>
      <p role="status" className={cn("px-3 pb-6 pt-4 text-center text-small text-ink-muted", shown.length > 0 && "sr-only")}>
        {shown.length === 0 ? noMatch : null}
      </p>
    </div>
  );
}
