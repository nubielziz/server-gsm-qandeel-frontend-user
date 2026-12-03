// The shop settings of `GET /store/v1/config` (decisions 014, 015 and 016): the three readings, their defaults for a server that
// does not send them yet, the help link, and the contact links the footer draws.
import { describe, expect, it } from "vitest";
import {
  DEFAULT_SERVICE_TYPES,
  DEFAULT_SHOP_SETTINGS,
  SERVICE_TYPE_ORDER,
  contactLinks,
  helpHref,
  helpLink,
  isTypeOnShow,
  readShopSettings,
  type ShopContact,
} from "./shop-settings";

const contact = (over: Partial<ShopContact> = {}): ShopContact => ({ telegram: null, email: null, phone: null, facebook: null, ...over });

describe("readShopSettings: a server that sends none of the three (a deploy can lag)", () => {
  it("reads the shop of before: Help Center on, the four types of before rent, no contact block", () => {
    for (const config of [{}, null, undefined]) {
      expect(readShopSettings(config)).toEqual({ helpCenter: true, serviceTypes: ["imei", "server", "file", "remote"], contact: null });
    }
    expect(DEFAULT_SHOP_SETTINGS.serviceTypes).toBe(DEFAULT_SERVICE_TYPES);
  });

  it("reads a damaged value as the default, never as an error", () => {
    const damaged = { helpCenter: "no", serviceTypes: "imei", contact: "x" } as never;
    expect(readShopSettings(damaged)).toEqual(DEFAULT_SHOP_SETTINGS);
  });
});

describe("readShopSettings: the Help Center switch", () => {
  it("is what the server sends", () => {
    expect(readShopSettings({ helpCenter: false }).helpCenter).toBe(false);
    expect(readShopSettings({ helpCenter: true }).helpCenter).toBe(true);
  });
});

describe("readShopSettings: the service types on show", () => {
  it("keeps the types the server sends, in the shop's order (not the server's)", () => {
    expect(SERVICE_TYPE_ORDER).toEqual(["imei", "server", "rent", "file", "remote"]);
    expect(readShopSettings({ serviceTypes: ["imei", "server", "remote", "file", "rent"] }).serviceTypes).toEqual(["imei", "server", "rent", "file", "remote"]);
  });

  it("leaves out a type staff hid", () => {
    expect(readShopSettings({ serviceTypes: ["imei", "remote", "file"] }).serviceTypes).toEqual(["imei", "file", "remote"]);
    expect(readShopSettings({ serviceTypes: ["rent"] }).serviceTypes).toEqual(["rent"]);
  });

  it("drops repeats and types this shop does not know; a list with no known type is the default four", () => {
    expect(readShopSettings({ serviceTypes: ["imei", "imei", "unknown"] } as never).serviceTypes).toEqual(["imei"]);
    expect(readShopSettings({ serviceTypes: [] }).serviceTypes).toEqual(DEFAULT_SERVICE_TYPES);
    expect(readShopSettings({ serviceTypes: ["unknown"] } as never).serviceTypes).toEqual(DEFAULT_SERVICE_TYPES);
  });

  it("says whether a type from a link or a filter is on show", () => {
    const settings = readShopSettings({ serviceTypes: ["imei", "file"] });
    expect(isTypeOnShow(settings, "imei")).toBe(true);
    expect(isTypeOnShow(settings, "rent")).toBe(false);
    expect(isTypeOnShow(settings, "nonsense")).toBe(false);
  });
});

describe("readShopSettings: the contact details", () => {
  it("keeps the details the server sends, trimmed, and null for the others", () => {
    const sent = { telegram: " https://t.me/imeihub ", email: "help@example.test", phone: null, facebook: "" };
    expect(readShopSettings({ contact: sent }).contact).toEqual({ telegram: "https://t.me/imeihub", email: "help@example.test", phone: null, facebook: null });
  });

  it("is null when every detail is empty, so the block is not drawn at all", () => {
    expect(readShopSettings({ contact: contact() }).contact).toBeNull();
    expect(readShopSettings({ contact: { telegram: "  ", email: "", phone: null, facebook: null } }).contact).toBeNull();
  });
});

describe("the help link", () => {
  it("is the Help Center while it is on, Support while it is off", () => {
    expect(helpHref({ helpCenter: true })).toBe("/en/help");
    expect(helpHref({ helpCenter: false })).toBe("/en/support");
  });

  it("says the Help Center's words, or Support's, with its address", () => {
    const labels = { help: "Open help center", support: "Contact support" };
    expect(helpLink({ helpCenter: true }, labels)).toEqual({ href: "/en/help", label: "Open help center" });
    expect(helpLink({ helpCenter: false }, labels)).toEqual({ href: "/en/support", label: "Contact support" });
  });
});

describe("contactLinks", () => {
  const all = contact({
    telegram: "https://t.me/imeihub",
    facebook: "https://www.facebook.com/imeihub",
    email: "help@example.test",
    phone: "+962 7 9000-0000",
  });

  it("lists Telegram, Facebook, email and phone, in that order", () => {
    expect(contactLinks(all).map((link) => link.key)).toEqual(["telegram", "facebook", "email", "phone"]);
  });

  it("opens the two web links in a new tab and the other two in place", () => {
    expect(contactLinks(all).map((link) => link.external)).toEqual([true, true, false, false]);
  });

  it("writes the addresses: the https links as they are, mailto, and tel without spaces and hyphens", () => {
    expect(contactLinks(all).map((link) => link.href)).toEqual([
      "https://t.me/imeihub",
      "https://www.facebook.com/imeihub",
      "mailto:help@example.test",
      "tel:+962790000000",
    ]);
  });

  it("keeps the number as typed for the text", () => {
    expect(contactLinks(all).find((link) => link.key === "phone")?.value).toBe("+962 7 9000-0000");
  });

  it("leaves out a detail the server did not send, and draws nothing for none", () => {
    expect(contactLinks(contact({ email: "help@example.test" })).map((link) => link.key)).toEqual(["email"]);
    expect(contactLinks(contact({ phone: "+44 20 7946 0000", telegram: "https://t.me/x" })).map((link) => link.key)).toEqual(["telegram", "phone"]);
    expect(contactLinks(contact())).toEqual([]);
    expect(contactLinks(null)).toEqual([]);
    expect(contactLinks(undefined)).toEqual([]);
  });

  it("links a web address only when it starts with https:// (defence in depth)", () => {
    for (const bad of ["http://t.me/x", "javascript:alert(1)", "//t.me/x", "t.me/x", "data:text/html,x", "ftp://t.me/x", "https://"]) {
      expect(contactLinks(contact({ telegram: bad, facebook: bad })), bad).toEqual([]);
    }
  });

  it("links an email or a number only when it looks like one", () => {
    expect(contactLinks(contact({ email: "not an email", phone: "call me" }))).toEqual([]);
    expect(contactLinks(contact({ email: "a@b.test<script>" }))).toEqual([]);
    expect(contactLinks(contact({ phone: "+" }))).toEqual([]);
  });
});
