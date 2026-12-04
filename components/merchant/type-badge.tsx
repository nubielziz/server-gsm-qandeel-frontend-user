// The service type as a small tag in its own hue (IMEI check, Server credits …; the hues are `--color-type-*`, decision 018).
import { Badge, type TypeTone } from "@/components/ui/badge";
import type { CommonMessages } from "@/lib/i18n/messages/common";

const TYPES = new Set<string>(["imei", "server", "remote", "file", "rent"] satisfies TypeTone[]);

/** The tone of a service type: its own hue, or the plain outline for a type this site does not know. */
export function typeTone(type: string): TypeTone | "outline" {
  return TYPES.has(type) ? (type as TypeTone) : "outline";
}

export function TypeBadge({ type, t }: { type: string; t: CommonMessages }) {
  const labels = t.serviceType as Record<string, string>;
  return (
    <Badge tone={typeTone(type)} shape="tag">
      {labels[type] ?? type}
    </Badge>
  );
}
