"use client";

// A table row that opens a page when it is clicked anywhere (shop decision 017): the merchant orders list, where on a computer
// only the small order number was a link and a click on the rest of the row did nothing.
//
// The row's real link stays in its first cell (keyboard, screen readers, "open in a new tab", the prefetch); this adds the
// mouse click on the rest of the row. Which clicks count is decided in lib/account/row-open.ts.
import { useRouter } from "next/navigation";
import type { MouseEvent } from "react";
import { TableRow, type TableRowProps } from "@/components/ui/table";
import { rowClickOpens } from "@/lib/account/row-open";
import { cn } from "@/lib/cn";

// A click on one of these belongs to it, never to the row. A dialog is listed because the confirm dialog of a row's button may be
// drawn inside the row's cell.
const CONTROLS = "a, button, input, select, textarea, label, summary, dialog, [role='button'], [role='link'], [role='dialog']";

export type OpenRowProps = TableRowProps & {
  /** The page the row opens (the same address as the row's link). */
  href: string;
};

/** A table row whose whole surface opens `href`; from 768px up it shows a pointer and a tint under the mouse. */
export function OpenRow({ href, className, onClick, ...props }: OpenRowProps) {
  const router = useRouter();
  const open = (event: MouseEvent<HTMLTableRowElement>) => {
    onClick?.(event);
    const row = event.currentTarget;
    const target = event.target instanceof Element ? event.target : null;
    // React sends the clicks of a portal (a dialog drawn elsewhere in the page) to the row too: they are not the row's.
    const inRow = target !== null && row.contains(target);
    const control = inRow ? target.closest(CONTROLS) : null;
    const click = {
      button: event.button,
      modified: event.metaKey || event.ctrlKey || event.shiftKey || event.altKey,
      onControl: !inRow || (control !== null && row.contains(control)),
      selecting: (window.getSelection()?.toString() ?? "") !== "",
      handled: event.defaultPrevented,
    };
    if (rowClickOpens(click)) router.push(href);
  };
  return <TableRow className={cn("md:cursor-pointer md:hover:bg-surface-muted", className)} onClick={open} {...props} />;
}
