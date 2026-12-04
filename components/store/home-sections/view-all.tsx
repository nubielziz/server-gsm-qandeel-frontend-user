// "View all" at the end of a services section's heading: the catalog page that shows the same services (an address of
// lib/store/home-sections.ts `readHomeSections`). A manual pick has none, so the heading then has no link.
import { ArrowRight } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { common } from "@/lib/i18n/messages/common";

export function ViewAll({ href }: { href: string }) {
  return (
    // prefetch: the catalog's first page in this sort or group comes with the prefetch, so it shows at once on the click (plan P3.1).
    <ButtonLink
      href={href}
      prefetch
      variant="ghost"
      size="sm"
      className="-me-3.5 -mb-1.5"
      endIcon={<ArrowRight aria-hidden="true" />}
    >
      {common.actions.viewAll}
    </ButtonLink>
  );
}
