// The three shop settings staff switch in the console and the server sends in `GET /store/v1/config` (backend decision 088;
// shop decisions 014, 015 and 016): whether the Help Center is on, which service types are on show, and the contact details of
// the footer. One small pure module, read by every caller (the header, the footer, the catalog's type filter, the help pages,
// the sitemap and the links to help), so the three readings are written once.
// A server that does not send a field yet (a deploy can lag) is read as the shop of before: the Help Center is on, the four
// types of before `rent` are on show, and there is no contact block. A damaged value is read the same way, never as an error.
// Safe anywhere (no server access). The cached read of the config is `getShopSettings` (./read-shop-settings.ts).
import type { ServiceType, StoreConfig } from "@/lib/api/types";
import { sitePath } from "@/lib/site-path";

/** Every service type in the order the shop lists them (the owner's order, not the API's): the nav row, the drawer, the filters. */
export const SERVICE_TYPE_ORDER = ["imei", "server", "rent", "file", "remote"] as const satisfies readonly ServiceType[];

/** The four types of before `rent` existed: what a server that does not send `serviceTypes` is taken to show. */
export const DEFAULT_SERVICE_TYPES = ["imei", "server", "file", "remote"] as const satisfies readonly ServiceType[];

/** The contact details of the footer; a value staff left empty is `null`. */
export type ShopContact = {
  telegram: string | null;
  email: string | null;
  phone: string | null;
  facebook: string | null;
};

/** What the shop reads of the config. */
export type ShopSettings = {
  /** Off: no link to the Help Center anywhere, and its pages send the visitor to Support. */
  helpCenter: boolean;
  /** The types on show, in `SERVICE_TYPE_ORDER`; never empty. */
  serviceTypes: readonly ServiceType[];
  /** The footer's contact details, or null when there is none (the block is not drawn). */
  contact: ShopContact | null;
};

/** The shop of before the settings existed. Also what is used when the config cannot be read. */
export const DEFAULT_SHOP_SETTINGS: ShopSettings = {
  helpCenter: true,
  serviceTypes: DEFAULT_SERVICE_TYPES,
  contact: null,
};

/** What `readShopSettings` takes: the config, or anything that holds some of its fields (an older server sends none of the three). */
export type ShopSettingsSource = Partial<Pick<StoreConfig, "helpCenter" | "serviceTypes" | "contact">>;

const isKnownType = (value: unknown): value is ServiceType => (SERVICE_TYPE_ORDER as readonly unknown[]).includes(value);

/** The types on show: the known ones the server sent, in the shop's order; the default four when it sent none that is known. */
function readServiceTypes(value: unknown): readonly ServiceType[] {
  if (!Array.isArray(value)) return DEFAULT_SERVICE_TYPES;
  const sent = value.filter(isKnownType);
  if (sent.length === 0) return DEFAULT_SERVICE_TYPES;
  return SERVICE_TYPE_ORDER.filter((type) => sent.includes(type));
}

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() !== "" ? value.trim() : null);

/** The contact details: each value as text or null; null altogether when there is no detail (or no object). */
function readContact(value: unknown): ShopContact | null {
  if (typeof value !== "object" || value === null) return null;
  const sent = value as Record<string, unknown>;
  const contact: ShopContact = {
    telegram: text(sent.telegram),
    email: text(sent.email),
    phone: text(sent.phone),
    facebook: text(sent.facebook),
  };
  return Object.values(contact).some((detail) => detail !== null) ? contact : null;
}

/**
 * The shop settings of a config answer. A missing `helpCenter` (or one that is not a boolean) is on, a missing `serviceTypes`
 * is the default four, a missing `contact` is no contact block.
 */
export function readShopSettings(config: ShopSettingsSource | null | undefined): ShopSettings {
  return {
    helpCenter: typeof config?.helpCenter === "boolean" ? config.helpCenter : true,
    serviceTypes: readServiceTypes(config?.serviceTypes),
    contact: readContact(config?.contact),
  };
}

/** Whether a service type (a value of the URL or the API) is on show. A type this shop does not know is not. */
export function isTypeOnShow(settings: Pick<ShopSettings, "serviceTypes">, type: string): boolean {
  return (settings.serviceTypes as readonly string[]).includes(type);
}

/** Where a "help" link goes: the Help Center when it is on, else Support. The one place that decides it. */
export function helpHref(settings: Pick<ShopSettings, "helpCenter">): string {
  return sitePath(settings.helpCenter ? "/help" : "/support");
}

/** The words of a link that leads to help when it can, to Support when the Help Center is off. */
export type HelpLabels = { help: string; support: string };

/** A link to help: its address and its text, both following the Help Center switch. */
export function helpLink(settings: Pick<ShopSettings, "helpCenter">, labels: HelpLabels): { href: string; label: string } {
  return { href: helpHref(settings), label: settings.helpCenter ? labels.help : labels.support };
}

/** One contact link of the footer. */
export type ContactLink = {
  key: keyof ShopContact;
  /** The address: an `https` link, `mailto:` or `tel:`. */
  href: string;
  /** The detail as staff typed it: the link itself, the email address or the number. The footer says the name of a web link, and shows an address or a number as it is. */
  value: string;
  /** Opens in a new tab (the two web links). */
  external: boolean;
};

const EMAIL = /^[^\s@<>"']+@[^\s@<>"']+$/;
const TEL = /^\+?\d{4,}$/;

/** A web link as the footer may draw it: `https` only, and one that parses. */
function httpsLink(value: string): string | null {
  if (!/^https:\/\//i.test(value)) return null;
  try {
    return new URL(value).protocol === "https:" ? value : null;
  } catch {
    return null;
  }
}

/**
 * The footer's contact links in their order: Telegram, Facebook, email, phone. A detail the server did not send is left out;
 * a value that is not safe to link (a web link that is not `https`, an email or a number that does not look like one) too,
 * even though the server checks them (defence in depth). The phone's `tel:` has its spaces and hyphens removed; its `value` is
 * the number as typed.
 */
export function contactLinks(contact: ShopContact | null | undefined): ContactLink[] {
  if (!contact) return [];
  const links: ContactLink[] = [];
  const telegram = contact.telegram && httpsLink(contact.telegram);
  if (telegram) links.push({ key: "telegram", href: telegram, value: telegram, external: true });
  const facebook = contact.facebook && httpsLink(contact.facebook);
  if (facebook) links.push({ key: "facebook", href: facebook, value: facebook, external: true });
  if (contact.email && EMAIL.test(contact.email)) links.push({ key: "email", href: `mailto:${contact.email}`, value: contact.email, external: false });
  const dialed = contact.phone?.replace(/[\s-]/g, "") ?? "";
  if (contact.phone && TEL.test(dialed)) links.push({ key: "phone", href: `tel:${dialed}`, value: contact.phone, external: false });
  return links;
}
