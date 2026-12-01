// The slider's place while the banners load: the same box (the banner ratio, and from xl the height of the row), so nothing moves.
import { Skeleton } from "@/components/ui/skeleton";
import { BANNER_RATIO } from "./slider-view";

export function HeroSliderSkeleton() {
  return (
    <div aria-hidden="true" className="relative overflow-hidden rounded-card xl:flex-1">
      <div className={BANNER_RATIO} />
      <Skeleton className="absolute inset-0 rounded-none" />
    </div>
  );
}
