// ServiceRow: one service of the services page as a line of a list (decision 020), the page's counterpart of ServiceCard. It shows
// what the card shows and nothing else: the small service mark (picture or brand and service type), the title, under it one muted
// line (the delivery time and, when there is one, the carrier and the country), "In stock" as the card's badge (`in_stock` services
// only; never "Out of stock" or a count), the price and the order link, and the quick view eye. From `md` up everything sits on one
// line in fixed columns, so the badges, prices and buttons of the rows of a list line up; on a phone the row is two lines: the mark
// (a narrower column) beside the title and the muted line, then the badge, the price and the order control.
// The whole row opens the service page (the title link is stretched over it, as the card's is); the eye opens the quick view; the
// order link goes straight to checkout. In a list without group panels (`showGroup`) the group's name is a muted caption under the title.
// The first PREFETCH_CARDS rows of a list prefetch their page's and quick view's content like the first cards do (`cardPrefetch`).
// The price and the order link sit in slots of the personal price layer (./own-price.tsx, decision 003), exactly as ServiceCardMini wires
// them: a merchant rank sees its own price and an order link that is off for a service it may not buy.
// The row is a list item: put it inside a <ul>. ServiceRowSkeleton has the same columns.
import Link from "next/link";
import { CircleCheck, Clock, Eye, MapPin, ShoppingCart } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { IconButtonLink } from "@/components/ui/icon-button";
import { Money } from "@/components/ui/money";
import { Skeleton } from "@/components/ui/skeleton";
import { VisuallyHidden } from "@/components/ui/visually-hidden";
import { cn } from "@/lib/cn";
import { countryName } from "@/lib/countries";
import { fmt } from "@/lib/i18n/define";
import { sitePath } from "@/lib/site-path";
import { deliveryTime } from "@/lib/store/delivery";
import type { StoreServiceCard } from "@/lib/api/types";
import { BdiText } from "./bdi-text";
import { OwnBuy, OwnPrice } from "./own-price";
import { ServiceMark } from "./service-art";
import { cardPrefetch, type ServiceCardLabels } from "./service-card";

export type ServiceRowProps = {
  service: StoreServiceCard;
  /** Display decimals of the visitor's currency (`getCurrency().decimals`). */
  decimals: number;
  /** The words of the card (`serviceCardLabels`): the row says the same things. */
  labels: ServiceCardLabels;
  /** The row's place in its list (0 first): the first PREFETCH_CARDS prefetch their page's and quick view's content. */
  index?: number;
  /** Shows the service's group name under the title: for a list that has no group panels (an explicit sort, a search). */
  showGroup?: boolean;
};

/**
 * The box of a row and of its skeleton. A phone wraps it: the mark and the title block share the first line, the actions (badge, price,
 * buttons) take the next. From `md` up it is a grid of six columns, the actions' wrapper dissolving into it (`md:contents`): the mark,
 * the title block, the stock badge, the price, the order link, the eye.
 */
const ROW_BOX =
  "relative flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 " +
  "md:grid md:grid-cols-[11rem_minmax(0,1fr)_6.5rem_7rem_auto_2.5rem] md:gap-x-4 md:px-5";

/** The mark's column: a narrow one on a phone, the grid's first column from `md` up. */
const MARK_COLUMN = "flex w-28 min-w-0 shrink-0 md:w-auto";
/** The actions of a row (badge, price, order, eye): a line of their own on a phone, cells of the row's grid from `md` up. */
const ACTIONS = "flex basis-full items-center gap-3 md:contents";

/** The delivery time as the text of the muted line: screen readers hear the whole sentence ("Delivery: 2 days"). */
function Delivery({ time, labels }: { time: string; labels: ServiceCardLabels }) {
  return (
    <>
      <VisuallyHidden>
        <BdiText template={labels.delivery} value={time} />
      </VisuallyHidden>
      <bdi aria-hidden="true" className="min-w-0 truncate">
        {time}
      </bdi>
    </>
  );
}

/** The service as a line of a list. A list item: draw it inside a `<ul>`. */
export function ServiceRow({ service, decimals, labels, index, showGroup }: ServiceRowProps) {
  const href = sitePath(`/services/${encodeURIComponent(service.slug)}`);
  const orderHref = `${sitePath("/checkout")}?service=${encodeURIComponent(service.slug)}`;
  const place = [service.network, service.country ? countryName(service.country) : ""].filter(Boolean).join(" · ");
  const time = deliveryTime(service).text;
  const stocked = service.availability === "in_stock";
  return (
    <li>
      <article
        className={cn(
          ROW_BOX,
          "transition-colors duration-(--duration-fast) ease-standard hover:bg-surface-muted",
          "has-[.row-link:focus-visible]:outline-2 has-[.row-link:focus-visible]:-outline-offset-2 has-[.row-link:focus-visible]:outline-focus",
        )}
      >
        <div className={MARK_COLUMN}>
          <ServiceMark type={service.type} imageUrl={service.imageUrl} brand={service.brand} caption={labels.types[service.type]} size="sm" />
        </div>

        <div className="grid min-w-0 flex-1 gap-0.5">
          <h3 className="text-body font-semibold text-ink">
            <Link
              href={href}
              prefetch={cardPrefetch(index)}
              className="row-link line-clamp-2 rounded-badge after:absolute after:inset-0 focus-visible:outline-none"
            >
              {service.title}
            </Link>
          </h3>
          {showGroup ? (
            <p className="min-w-0 truncate text-caption text-ink-subtle">
              <bdi>{service.category.name}</bdi>
            </p>
          ) : null}
          {time || place ? (
            <p className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 text-small text-ink-muted">
              {time ? (
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <Clock aria-hidden="true" className="size-3.5 shrink-0" />
                  <Delivery time={time} labels={labels} />
                </span>
              ) : null}
              {place ? (
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
                  <span className="min-w-0 truncate">{place}</span>
                </span>
              ) : null}
            </p>
          ) : null}
        </div>

        <div className={ACTIONS}>
          {/* The badge's column stays (empty) on a wide row without stock, so the prices line up; on a phone it is left out. */}
          <div className={cn("min-w-0 md:flex md:justify-end", !stocked && "max-md:hidden")}>
            {stocked ? (
              <Badge tone="success" icon={<CircleCheck aria-hidden="true" />}>
                {labels.inStock}
              </Badge>
            ) : null}
          </div>

          <div className="min-w-0 max-md:ms-auto md:text-end">
            <OwnPrice serviceId={service.id} className="min-w-0 text-body font-bold text-ink md:text-end" placeholderClassName="w-14">
              <Money
                amount={service.price.gross}
                currency={service.price.currency}
                decimals={decimals}
                className="min-w-0 text-body font-bold text-ink"
              />
            </OwnPrice>
          </div>

          <OwnBuy serviceId={service.id}>
            <ButtonLink
              href={orderHref}
              size="sm"
              className="relative z-10"
              startIcon={<ShoppingCart aria-hidden="true" />}
              aria-label={fmt(labels.orderService, { title: service.title })}
            >
              <span className="hidden sm:inline">{labels.orderNow}</span>
            </ButtonLink>
          </OwnBuy>

          <IconButtonLink
            href={sitePath(`/quick-view/${encodeURIComponent(service.slug)}`)}
            label={fmt(labels.quickView, { title: service.title })}
            variant="quiet"
            size="sm"
            scroll={false}
            prefetch={cardPrefetch(index)}
            className="z-10 justify-self-end"
          >
            <Eye aria-hidden="true" />
          </IconButtonLink>
        </div>
      </article>
    </li>
  );
}

/** The same box and columns as ServiceRow while the list loads. A list item: draw it inside a `<ul>`. */
export function ServiceRowSkeleton() {
  return (
    <li aria-hidden="true" className={ROW_BOX}>
      <div className={cn(MARK_COLUMN, "items-center gap-2.5")}>
        <Skeleton className="size-10 shrink-0" />
        <div className="grid gap-1.5">
          <Skeleton className="h-3 w-12" />
          <Skeleton className="h-3 w-8" />
        </div>
      </div>
      <div className="grid min-w-0 flex-1 gap-1">
        <div className="text-body">
          <Skeleton className="h-[1lh] w-3/5" />
        </div>
        <div className="text-small">
          <Skeleton className="h-[1lh] w-2/5" />
        </div>
      </div>
      <div className={ACTIONS}>
        <div className="flex md:justify-end">
          <Skeleton className="h-[1.375rem] w-20 rounded-full" />
        </div>
        <div className="text-body max-md:ms-auto md:flex md:justify-end">
          <Skeleton className="h-[1lh] w-14" />
        </div>
        <Skeleton className="h-10 w-10 sm:w-28" />
        <Skeleton className="size-10" />
      </div>
    </li>
  );
}
