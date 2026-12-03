// TrackedOrderView: the order of a retail account as one view (shop decision 013): the status card with the details, the
// rejected alert, the result card with its codes, the progress timeline, the receipt and the "need help" card. It is drawn
// inside the account area by app/en/account/orders/[id]/retail-order.tsx, which reads the order and adds the way back to the
// list. A server component with no breadcrumb and no link of its own to another page than the support form and the receipt.
// The tracking token is the credential of the order read (`GET /store/v1/orders/<token>`): it only goes into the receipt
// address and the support link, never into text.
import { Download, Headset } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { ButtonLink, buttonClasses } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { DescriptionItem, DescriptionList } from "@/components/ui/description-list";
import { StatusBadge } from "@/components/ui/status-badge";
import { OrderTimeline } from "@/components/store/order-timeline";
import { ResultCodes } from "@/components/store/result-codes";
import type { TrackedOrder } from "@/lib/api/types";
import { formatDateTime, formatNumber } from "@/lib/format";
import { common, statusLabel } from "@/lib/i18n/messages/common";
import { store } from "@/lib/i18n/messages/store";
import { sitePath } from "@/lib/site-path";

export type TrackedOrderViewProps = {
  /** The order as `GET /store/v1/orders/<token>` answers it. */
  order: TrackedOrder;
  /** The tracking token the order was read with. */
  token: string;
};

export function TrackedOrderView({ order, token }: TrackedOrderViewProps) {
  const t = store;
  const c = common;
  const statusText: Record<TrackedOrder["status"], string> = {
    pending: t.track.pendingText,
    processing: t.track.processingText,
    completed: t.track.completedText,
    rejected: t.track.rejectedText,
  };
  const receiptHref = `/store/v1/orders/${encodeURIComponent(token)}/receipt`;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="grid min-w-0 content-start gap-6">
        <Card>
          <CardHeader
            title={order.service.name}
            description={statusText[order.status]}
            actions={<StatusBadge kind="order" status={order.status} label={statusLabel(c, "order", order.status)} />}
          />
          <CardBody>
            <DescriptionList>
              {order.input ? (
                <DescriptionItem label={t.track.input}>
                  <span dir="ltr" className="num">
                    {order.input}
                  </span>
                </DescriptionItem>
              ) : null}
              <DescriptionItem label={t.track.quantity}>
                <span className="num">{formatNumber(order.quantity)}</span>
              </DescriptionItem>
              <DescriptionItem label={t.track.delivery}>
                <bdi>{order.service.deliveryTime}</bdi>
              </DescriptionItem>
              <DescriptionItem label={t.track.placed}>{formatDateTime(order.placedAt)}</DescriptionItem>
              {order.completedAt ? <DescriptionItem label={t.track.completed}>{formatDateTime(order.completedAt)}</DescriptionItem> : null}
            </DescriptionList>
          </CardBody>
        </Card>

        {order.status === "rejected" ? (
          <Alert tone="warning" title={statusLabel(c, "order", order.status)}>
            {t.track.rejectedText}
          </Alert>
        ) : null}

        {order.result ? (
          <Card>
            <CardHeader title={t.track.resultTitle} description={t.track.resultNote} />
            <CardBody className="grid gap-4">
              {order.result.code ? (
                // A stocked service answers with its codes one per line: a list with a Copy button each (BH §14.5).
                <ResultCodes
                  code={order.result.code}
                  labels={{
                    title: t.track.codesTitle,
                    copyAll: t.track.copyAll,
                    copyCode: t.track.copyCode,
                    copy: c.actions.copy,
                    copied: c.actions.copied,
                  }}
                />
              ) : null}
              {order.result.comment ? (
                <div>
                  <p className="text-small font-semibold text-ink-muted">{t.track.commentLabel}</p>
                  <p className="mt-1 whitespace-pre-wrap text-body text-ink">{order.result.comment}</p>
                </div>
              ) : null}
            </CardBody>
          </Card>
        ) : null}

        <Card>
          <CardHeader title={t.track.timelineTitle} />
          <CardBody>
            <OrderTimeline events={order.timeline} labels={t.track.timeline} />
          </CardBody>
        </Card>
      </div>

      <aside className="grid content-start gap-4">
        <Card>
          <CardBody className="grid gap-3">
            <a href={receiptHref} target="_blank" rel="noopener" className={buttonClasses({ variant: "secondary", block: true })}>
              <Download aria-hidden="true" />
              {t.track.receipt}
            </a>
            <p className="text-small text-ink-subtle">{t.track.receiptNote}</p>
          </CardBody>
        </Card>
        <Card tone="muted">
          <CardBody className="grid gap-3">
            <h2 className="text-subheading text-ink">{t.track.help}</h2>
            <div>
              <ButtonLink
                href={`${sitePath("/support")}?order=${encodeURIComponent(token)}`}
                variant="secondary"
                startIcon={<Headset aria-hidden="true" />}
              >
                {t.track.helpCta}
              </ButtonLink>
            </div>
          </CardBody>
        </Card>
      </aside>
    </div>
  );
}
