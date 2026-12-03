// LogoStrip: the thin row above the shop header that shows only logos (the tools the shop rents, then the telecom carriers:
// lib/store/logo-strip.ts). It glides to the side without end: the list is drawn twice and the pair moves by half its width
// (`.logo-strip-*`, globals.css). No script: it holds while the pointer is over it; there is no
// pause button (owner, 2026-12-01). With reduced motion it stands still and scrolls by hand, without the second copy.
// The logos are not links: fifty tab stops before the page would help nobody.
import Image from "next/image";
import { logoSize, siteImage } from "@/lib/site-images";
import { STRIP_LOGOS, type StripLogo } from "@/lib/store/logo-strip";
import { cn } from "@/lib/cn";

/** Every logo gets about the same area: a wide word mark is drawn lower than a round badge. */
function drawnHeight(width: number, height: number): number {
  const ratio = width / height;
  if (ratio >= 3.5) return 18;
  if (ratio >= 2) return 22;
  return 30;
}

function Mark({ logo, hidden }: { logo: StripLogo; hidden: boolean }) {
  const src = siteImage(logo.file);
  const size = logoSize(logo.file);
  if (!src || !size) return null;
  const height = drawnHeight(size.width, size.height);
  return (
    <li className="flex h-full shrink-0 items-center px-4">
      {/* Small ready-made files: the optimizer would add markup and save nothing. */}
      <Image
        src={src}
        alt={hidden ? "" : logo.name}
        title={logo.name}
        width={Math.round((size.width / size.height) * height)}
        height={height}
        unoptimized
        className="logo-plate max-w-none"
      />
    </li>
  );
}

export function LogoStrip({ label }: { label: string }) {
  return (
    <div className="logo-strip h-11 border-b border-line bg-surface">
      <div className="logo-strip-view h-full">
        <div className="logo-strip-track flex h-full w-max">
          {[false, true].map((copy) => (
            <ul
              key={String(copy)}
              aria-label={copy ? undefined : label}
              aria-hidden={copy || undefined}
              className={cn("flex h-full shrink-0 items-center", copy && "logo-strip-copy")}
            >
              {STRIP_LOGOS.map((logo) => (
                <Mark key={logo.file} logo={logo} hidden={copy} />
              ))}
            </ul>
          ))}
        </div>
      </div>
    </div>
  );
}
