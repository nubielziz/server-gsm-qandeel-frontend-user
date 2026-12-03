// One address, two orders (./page.tsx, shop decision 013): the rank's family decides what the `[id]` segment holds. A retail rank
// gets the order page of its tracking token and is never sent away; a merchant rank keeps its own order page by id, and an
// address that is not a number is read as a tracking token for it too.
import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const request = vi.hoisted(() => ({ account: vi.fn(), get: vi.fn() }));

vi.mock("next/headers", () => ({ cookies: async () => ({ has: () => false }) }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect to ${to}`);
  },
  notFound: () => {
    throw new Error("not found");
  },
  useRouter: () => ({ refresh: () => {}, push: () => {}, replace: () => {} }),
}));
vi.mock("@/lib/api/session", () => ({
  requireAccount: request.account,
  signInPath: (next?: string) => `/en/sign-in?next=${next ?? ""}`,
}));
vi.mock("@/lib/api/server", () => ({ apiSessionGet: request.get, apiSessionList: vi.fn() }));

import { ApiError } from "@/lib/api/errors";
import OrderPage, { generateMetadata } from "./page";
import { RetailOrder } from "./retail-order";

/** The inner `Order` element of the page: the page wraps it in a transition and a Suspense boundary. */
function findOrder(node: ReactNode): ReactElement<{ params: Promise<{ id: string }> }> | null {
  if (!isValidElement(node)) return null;
  if (typeof node.type === "function" && (node.type as { name?: string }).name === "Order") {
    return node as ReactElement<{ params: Promise<{ id: string }> }>;
  }
  const children = (node.props as { children?: ReactNode }).children;
  for (const child of Children.toArray(children)) {
    const found = findOrder(child);
    if (found) return found;
  }
  return null;
}

/** Runs the page's async `Order` for an address segment and returns what it answers. */
async function open(id: string): Promise<ReactElement> {
  const order = findOrder(OrderPage({ params: Promise.resolve({ id }) }));
  if (!order) throw new Error("the page holds no Order");
  return (await (order.type as (props: unknown) => Promise<ReactElement>)(order.props)) as ReactElement;
}

const rank = (kind: string) => ({ rank: { kind } });

beforeEach(() => {
  request.account.mockReset();
  request.get.mockReset();
});

describe("the order page of the account", () => {
  it("is never indexed", () => {
    expect(generateMetadata().robots).toEqual({ index: false, follow: false });
  });

  it("gives a retail rank the order page of the token in the address, and reads nothing itself", async () => {
    request.account.mockResolvedValue(rank("retail"));
    const answer = await open("t_abc123");
    expect(answer.type).toBe(RetailOrder);
    expect((answer.props as { token: string }).token).toBe("t_abc123");
    expect(request.get).not.toHaveBeenCalled();
  });

  it("gives every rank that is not a merchant the same page (fails closed), and does not redirect it away", async () => {
    for (const kind of ["partner", "retail", ""]) {
      request.account.mockResolvedValue(rank(kind));
      const answer = await open("t_abc123");
      expect(answer.type, kind).toBe(RetailOrder);
    }
  });

  it("hands its own address, the token encoded, to the sign-in check, so a visitor comes back to this page", async () => {
    request.account.mockResolvedValue(rank("retail"));
    await open("a/b");
    expect(request.account).toHaveBeenCalledWith("/en/account/orders/a%2Fb");
  });

  it("keeps a merchant rank on its own order page, read from the portal route by the order's id", async () => {
    request.account.mockResolvedValue(rank("merchant"));
    request.get.mockRejectedValue(new ApiError({ status: 404, code: "NOT_FOUND" }));
    const answer = await open("42");
    expect(answer.type).not.toBe(RetailOrder);
    expect(request.get).toHaveBeenCalledTimes(1);
    expect(request.get).toHaveBeenCalledWith("/client/orders/42");
  });

  it("gives a merchant rank whose address is not an order number the page of that tracking token, and reads nothing itself", async () => {
    // A tracking link of a mail, or of an order placed before the account became a merchant: the token is the credential.
    request.account.mockResolvedValue(rank("merchant"));
    for (const id of ["t_abc123", "0", "01", "4 2", "-1"]) {
      const answer = await open(id);
      expect(answer.type, id).toBe(RetailOrder);
      expect((answer.props as { token: string }).token, id).toBe(id);
    }
    expect(request.get).not.toHaveBeenCalled();
  });
});
