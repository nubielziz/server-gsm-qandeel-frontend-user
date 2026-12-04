// StoreFooter (dark, like the mockup): brand and description, link columns, the five payment marks the shop shows (a fixed
// list, components/layout/payment-marks.tsx), a "Contact us" row, copyright. No newsletter form (the API has none). The "Contact us"
// row (decision 016) draws the contact details staff typed in the console (Telegram, Facebook, email, phone: the server sends them in
// `GET /store/v1/config`, read through the cached `getShopSettings`); a detail the server does not send is not drawn, and with none
// the row is not drawn at all. With the Help Center switched off (decision 014) the Help column keeps only Support.
import Link from "next/link";
import { cacheLife } from "next/cache";
import { Mail, Phone, Send, Users, type LucideIcon } from "lucide-react";
import { sitePath } from "@/lib/site-path";
import { fmt } from "@/lib/i18n/define";
import { common } from "@/lib/i18n/messages/common";
import { getShopSettings } from "@/lib/store/read-shop-settings";
import { contactLinks, DEFAULT_SHOP_SETTINGS, type ContactLink, type ShopSettings } from "@/lib/store/shop-settings";
import { Container } from "./container";
import { Logo } from "./logo";
import { PaymentMarks } from "./payment-marks";

const linkClasses =
  "inline-flex min-h-11 items-center rounded-badge text-body text-on-inverse-muted transition-colors hover:text-on-inverse";

// `new Date()` is request-independent only inside a cache scope; the year changes once a year.
async function CopyrightYear(): Promise<string> {
  "use cache";
  cacheLife("days");
  return String(new Date().getFullYear());
}

export type FooterColumn = { title: string; links: { href: string; label: string }[] };

/**
 * The link columns of the footer. The merchants column leads to the page that explains how a merchant account is opened
 * (`/become-a-merchant`); there is no link to a separate merchant area, because every account signs in at the same page and
 * lands in the same account area.
 *
 * @param p wraps a path of this site into its public address (`sitePath`)
 * @param settings the shop settings; with the Help Center off the Help column has no Help link (Support stays). Default: the Help Center is on.
 */
export function footerColumns(p: (path: string) => string, settings: Pick<ShopSettings, "helpCenter"> = DEFAULT_SHOP_SETTINGS): FooterColumn[] {
  const t = common;
  return [
    {
      title: t.footer.shop,
      links: [
        { href: p("/services"), label: t.nav.allServices },
        { href: p("/account/orders"), label: t.nav.myOrders },
      ],
    },
    {
      title: t.footer.help,
      links: [
        ...(settings.helpCenter ? [{ href: p("/help"), label: t.nav.help }] : []),
        { href: p("/support"), label: t.nav.support },
      ],
    },
    {
      title: t.footer.legal,
      links: [
        { href: p("/pages/terms"), label: t.footer.terms },
        { href: p("/pages/privacy"), label: t.footer.privacy },
        { href: p("/pages/refund"), label: t.footer.refund },
        { href: p("/pages/cookies"), label: t.footer.cookies },
      ],
    },
    {
      title: t.footer.merchants,
      links: [{ href: p("/become-a-merchant"), label: t.footer.becomeMerchant }],
    },
  ];
}

const contactIcons: Record<ContactLink["key"], LucideIcon> = {
  telegram: Send,
  facebook: Users,
  email: Mail,
  phone: Phone,
};

const contactLinkClasses =
  "inline-flex min-h-11 items-center gap-2 rounded-control border border-inverse-raised px-3 text-small text-on-inverse transition-colors hover:bg-inverse-raised [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-on-inverse-muted";

/**
 * The "Contact us" row: one link per contact detail, in the order Telegram, Facebook, email, phone, each with an icon (the icons are
 * from lucide-react, which has no brand marks) and its name in text: the web links say their site's name, an email address and a
 * number show as typed (the number left to right, whatever the page), with the kind said to a screen reader before it. Nothing is
 * drawn when there is no link. Web links open in a new tab.
 */
export function ContactBlock({ links }: { links: readonly ContactLink[] }) {
  if (links.length === 0) return null;
  const t = common.footer.contact;
  return (
    <section aria-labelledby="footer-contact" className="mt-10 border-t border-inverse-raised pt-8">
      <h2 id="footer-contact" className="text-body font-bold text-on-inverse">
        {t.title}
      </h2>
      <ul className="mt-4 flex flex-wrap gap-2">
        {links.map((link) => {
          const Icon = contactIcons[link.key];
          return (
            <li key={link.key}>
              <a
                href={link.href}
                className={contactLinkClasses}
                {...(link.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              >
                <Icon aria-hidden="true" />
                {link.key === "email" ? (
                  <>
                    <span className="sr-only">{t.email} </span>
                    <span className="break-all">{link.value}</span>
                  </>
                ) : link.key === "phone" ? (
                  <>
                    <span className="sr-only">{t.phone} </span>
                    <span dir="ltr">{link.value}</span>
                  </>
                ) : (
                  t[link.key]
                )}
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The dark site footer. */
export async function StoreFooter() {
  const [year, shop] = await Promise.all([CopyrightYear(), getShopSettings()]);
  const t = common;
  const columns = footerColumns(sitePath, shop);

  return (
    // vt-site-footer: held still while a page change animates the content above it (globals.css, page transitions).
    <footer aria-label={t.footer.label} className="vt-site-footer surface-inverse glow-inverse mt-16">
      <Container width="wide" className="py-12 lg:py-14">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_repeat(4,1fr)]">
          <div className="max-w-sm">
            <Logo tone="inverse" />
            <p className="mt-4 text-body text-on-inverse-muted">{t.brand.description}</p>
          </div>
          {columns.map((column, i) => (
            <nav key={i} aria-labelledby={`footer-col-${i}`}>
              <h2 id={`footer-col-${i}`} className="text-body font-bold text-on-inverse">
                {column.title}
              </h2>
              <ul className="mt-2 grid">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className={linkClasses}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <PaymentMarks t={{ title: t.footer.payments }} />
        <ContactBlock links={contactLinks(shop.contact)} />
        <div className="mt-10 border-t border-inverse-raised pt-6">
          <p className="text-small text-on-inverse-muted">{fmt(t.footer.rights, { year })}</p>
        </div>
      </Container>
    </footer>
  );
}
