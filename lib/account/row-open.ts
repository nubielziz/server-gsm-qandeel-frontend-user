// When a click on a row of a list opens the row's page (shop decision 017). Pure: components/account/open-row.tsx asks here.
//
// Why a rule and not a link stretched over the row: on a computer people copy an IMEI or a code straight from the list, and a
// link over the row would take the text selection away; and the Cancel and Verify buttons of a row must keep their own click.

/** What the row component knows about one click. */
export type RowClick = {
  /** The mouse button: 0 is the main one. */
  button: number;
  /** Ctrl, Cmd, Shift or Alt was held (the visitor wants a new tab or a selection, which only a real link gives). */
  modified: boolean;
  /** The click landed on a link, a button, a form control or a dialog, or outside the row's own elements (a portal). */
  onControl: boolean;
  /** Text is selected: the visitor dragged over a value to copy it. */
  selecting: boolean;
  /** Something inside the row already handled the click. */
  handled: boolean;
};

/**
 * Whether a click on a row opens the row's page.
 *
 * @param click the facts of the click
 * @returns true only for a plain main-button click on the row itself, with no text selected
 */
export function rowClickOpens(click: RowClick): boolean {
  return click.button === 0 && !click.modified && !click.onControl && !click.selecting && !click.handled;
}
