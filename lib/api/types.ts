// Friendly names for the generated API types (lib/api/schema.gen.ts). Import types from here in app code.
// Safe to import anywhere (types only).
import type * as S from "./schema.gen";

/**
 * A response whose custom fields (`fields`) may name a `fieldType` the generated union does not list yet: the API gains field
 * types (backend decision 076 added ten) before this site is regenerated, and a form draws a type it does not know as a plain text
 * field (decision 008). `string & {}` keeps the known values for completion and for checks like `fieldType === "imei"`.
 */
type WithOpenFieldTypes<T extends { fields: Array<{ fieldType: string }> }> = Omit<T, "fields"> & {
  fields: Array<Omit<T["fields"][number], "fieldType"> & { fieldType: T["fields"][number]["fieldType"] | (string & {}) }>;
};

export type { Id, Money, Decimal, IsoDateTime, ApiRoutes } from "./schema.gen";

// ── Store (customers, /store/v1)
export type StoreConfig = S.GetStoreV1ConfigResponse;
export type StoreCurrency = StoreConfig["currencies"][number];
export type StorePaymentMethod = StoreConfig["paymentMethods"][number];
export type StoreServiceCard = S.GetStoreV1ServicesResponse[number];
export type StoreServiceDetail = WithOpenFieldTypes<S.GetStoreV1ServicesBySlugResponse>;
export type StoreServicesQuery = S.GetStoreV1ServicesQuery;
/** One category of `GET /store/v1/categories` (`serviceCount` is not narrowed by any other filter). */
export type StoreCategory = S.GetStoreV1CategoriesResponse["categories"][number];
export type StorePage = S.GetStoreV1PagesBySlugResponse;
/** One row of `GET /store/v1/pages` (no body): what the sitemap and page lists need. */
export type StorePageListItem = S.GetStoreV1PagesResponse[number];
/** `in_stock` (the smallest order is delivered at once) or `on_request`. Never a count. */
export type ServiceAvailability = StoreServiceCard["availability"];
/** `quantity` of a service page: `{ min, max, options }`; `options` are fixed packs, empty = any number from min to max. */
export type StoreQuantityRule = StoreServiceDetail["quantity"];
/** One banner of `GET /store/v1/home-banners` (active ones only, in order); `imageUrl` is a `/store/v1/media/` path. */
export type HomeBanner = S.GetStoreV1HomeBannersResponse["banners"][number];
export type HomeSectionsQuery = S.GetStoreV1HomeSectionsQuery;
/** One section row of `GET /store/v1/home-sections` as the generated schema writes it. Use `HomeSection`, which types the cards. */
type HomeSectionRow = S.GetStoreV1HomeSectionsResponse["sections"][number];
/**
 * One section of the home page below the hero (active ones only, in the staff's order). A `services` section holds the cards
 * of `GET /store/v1/services`, exactly (`StoreServiceCard`, the type the service cards draw), priced in the asked currency;
 * an `images` section holds promotion pictures. `kind` says which of `services` and `images` is filled.
 */
export type HomeSection = Omit<HomeSectionRow, "services"> & { services: StoreServiceCard[] };
/** One picture of an `images` section: `imageUrl` is a `/store/v1/media/` path, `width` and `height` are its pixels. */
export type HomeSectionImage = HomeSectionRow["images"][number];
export type HelpArticle = S.GetStoreV1HelpResponse[number];
export type HelpArticleDetail = S.GetStoreV1HelpBySlugResponse;
/** What kind of old address `GET /store/v1/legacy-slugs/:kind/:slug` looks up: a service, a content page or a help article. */
export type LegacySlugKind = S.GetStoreV1LegacySlugsByKindBySlugParams["kind"];
/**
 * An address retired by English only (decision 039): `path` is where the reader goes now (no language prefix:
 * `/services/<slug>`, `/services`, `/` or `/help`); `slug` is the service's page on sale now, else null.
 */
export type LegacySlug = S.GetStoreV1LegacySlugsByKindBySlugResponse;
export type CheckoutSession = S.GetStoreV1CheckoutSessionsByTokenResponse;
export type CheckoutSessionInput = S.PostStoreV1CheckoutSessionsBody;
export type ConsentsInput = S.PostStoreV1CheckoutSessionsByTokenConsentsBody;
export type ConsentsResult = S.PostStoreV1CheckoutSessionsByTokenConsentsResponse;
export type PayInput = S.PostStoreV1CheckoutSessionsByTokenPayBody;
export type PayResult = S.PostStoreV1CheckoutSessionsByTokenPayResponse;
export type TrackedOrder = S.GetStoreV1OrdersByTokenResponse;
export type StoreLoginResult = S.PostStoreV1AuthLoginResponse;
export type CustomerOrder = S.GetStoreV1MeOrdersResponse[number];
export type DataRequest = S.PostStoreV1MeDataExportResponse;
export type TicketInput = S.PostStoreV1TicketsBody;
export type TicketCreated = S.PostStoreV1TicketsResponse;
export type StoreMeInput = S.PatchStoreV1MeBody;
/**
 * The body of `POST /store/v1/auth/sign-up` (backend decision 079; shop decision 011): every key is required. HAND-TYPED until
 * `schema.gen.ts` carries the route, so the code compiles before and after `npm run gen:api`; the generated body then replaces this.
 * `firstName` and `lastName` are 1 to 60 characters, `country` is a two-letter code of a country the shop sells to, `phone` is an
 * optional leading + and 7 to 15 digits. The route answers 204 for every valid body, whether or not the address has an account.
 */
export type SignUpInput = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  country: string;
  phone: string;
};
/**
 * The details of a sign-up form as the server kept them, handed back by `POST /store/v1/auth/verify` as `pendingDetails` when the
 * sign-up link was opened in another browser than the one that filled the form (backend decision 079): the account exists and is
 * signed in, but NOTHING of the form was applied, so the person who proved the mailbox confirms or corrects them on the "finish your
 * account" form. It never carries the password. HAND-TYPED until `schema.gen.ts` carries the key.
 */
export type PendingDetails = {
  firstName: string;
  lastName: string;
  country: string;
  phone: string;
};
/**
 * The body of `POST /store/v1/auth/sign-up/finish` (signed-in session, CSRF like the other session routes): the four details and
 * the password, with exactly the rules of sign-up. It is allowed only for an account that has no password yet; the answer is the
 * account's own view (`AccountMe`). A refused call is a 422 naming the field, or a 409 for an account that already has a password.
 * HAND-TYPED until `schema.gen.ts` carries the route.
 */
export type SignUpFinishInput = PendingDetails & { password: string };
export type StoreUploadedFile = S.PostStoreV1FilesResponse;

// ── Support live chat (feature 28). HAND-TYPED from the backend plan `docs/briefs/28-support-live-chat.md` §3.2: the
// generated `schema.gen.ts` does not carry these routes and keys until the backend is merged and `npm run gen:api` runs.
// The new keys of the existing answers are optional here, as in the plan ("always sent; optional in the schema until the
// console merge"): the code reads them with a default, so it works against both. After `gen:api`, the generated types
// carry the same keys and the intersections below become redundant; replace them by plain aliases then.
/** A file on a message: PDF, JPEG or PNG, at most 5 MiB. Download only through the ticket's file route, never inline. */
export type Attachment = { id: S.Id; filename: string; mime: string; size: number };
type StoreTicketBase = S.GetStoreV1TicketsByTokenResponse;
/** A public message of a ticket: `from` is `you` (the requester) or `support`; never an internal note. */
export type TicketMessage = StoreTicketBase["messages"][number] & { attachments?: Attachment[] };
/**
 * `GET /store/v1/tickets/:token`. `seenByYou` / `seenBySupport` are the highest message id each side has seen. The retired
 * rating keys (`canRate`, `csatScore`) are left out on purpose: an older backend may still send them, and nothing reads them.
 */
export type Ticket = Omit<StoreTicketBase, "messages" | "canRate" | "csatScore"> & {
  messages: TicketMessage[];
  seenByYou?: S.Id | null;
  seenBySupport?: S.Id | null;
  seenBySupportAt?: S.IsoDateTime | null;
};
/** One row of `GET /store/v1/me/tickets`: the token opens the existing ticket page. */
export type MyTicketRow = {
  number: string;
  subject: string;
  category: Ticket["category"];
  status: Ticket["status"];
  orderId: S.Id | null;
  createdAt: S.IsoDateTime;
  updatedAt: S.IsoDateTime;
  lastMessageAt: S.IsoDateTime | null;
  lastMessageFrom: "you" | "support" | null;
  hasUnread: boolean;
  token: string;
};
/** `POST /store/v1/me/tickets`: the opened ticket with its token. */
export type MyTicketCreated = Ticket & { token: string };
/** One row of `GET /client/tickets` (a merchant's ticket has no token: the id is the address). */
export type ClientTicketRow = Omit<MyTicketRow, "token"> & { id: S.Id };
/** `GET /client/tickets/:id`, `POST /client/tickets`: a merchant's ticket has an id and no token. */
export type ClientTicket = Ticket & { id: S.Id };
/** The answer of a ticket file upload (`POST /store/v1/tickets/:token/files`, `POST /client/files`). */
export type TicketFile = { id: S.Id; filename: string; size: number; mime: string };
/** `POST /store/v1/me/tickets` and `POST /client/tickets`. */
export type SignedInTicketInput = {
  subject: string;
  message: string;
  category?: Ticket["category"];
  orderId?: S.Id;
  fileIds?: S.Id[];
};

// ── Store search (feature 29, decision 038): `/store/v1/search/suggest` and `/store/v1/search`. English only; no price is ever
// read from the search engine (the API joins the card price itself). `engine: 'fallback'` = the database answered (degraded: no
// facets, no completions).
/** `GET /store/v1/search/suggest?q=&currency=`: completions, the nearest services, ready filters. Empty `q`: only `popular`. */
export type SuggestBody = S.GetStoreV1SearchSuggestResponse;
/** Which side answered a search: the search engine, or the database fallback. */
export type SearchEngineName = SuggestBody["engine"];
/** A phrase that completes or corrects the typed text (normalised: lower case, single spaces). */
export type SuggestCompletion = SuggestBody["completions"][number];
/** Where a completion phrase comes from. */
export type SuggestCompletionKind = SuggestCompletion["kind"];
/** A service of the suggestion list: its card's display part and the card price without tax, in the asked currency. */
export type SuggestService = SuggestBody["services"][number];
/** A ready filter: `value` is what the list filters by (brand or carrier name, ISO country code, category id). */
export type SuggestFilter = SuggestBody["filters"][number];
/** `GET /store/v1/search`: the results page. `hits` are the exact cards of `GET /store/v1/services`. */
export type SearchBody = S.GetStoreV1SearchResponse;
/** Facet counts of a results page (each group ignores its own selection); null on fallback. */
export type SearchFacets = NonNullable<SearchBody["facets"]>;
/** One facet value with how many matches it would leave. Brand and carrier values are display labels. */
export type SearchFacetCount = SearchFacets["brand"][number];

// ── Store: customer wallet (`/store/v1/me/wallet*`, always USD)
export type CustomerWallet = S.GetStoreV1MeWalletResponse;
export type CustomerStatementLine = S.GetStoreV1MeWalletStatementResponse[number];
export type TopUpMethod = S.GetStoreV1MeWalletTopUpMethodsResponse[number];
export type TopUp = S.GetStoreV1MeWalletTopUpsResponse[number];
/** A top-up with `instructions` (manual) or `paymentUrl` (automatic) while it awaits payment. */
export type TopUpDetail = S.GetStoreV1MeWalletTopUpsByIdResponse;
export type TopUpStatus = TopUp["status"];
export type BalancePaymentResult = S.PostStoreV1CheckoutSessionsByTokenBalancePaymentResponse;

// ── Store: notification center (`/store/v1/me/notifications*`)
export type NotificationItem = S.GetStoreV1MeNotificationsResponse[number];
export type NotificationCategory = NotificationItem["category"];
/** `{ unread }`, capped at 100: show "99+" when it is 100. */
export type UnreadCount = S.GetStoreV1MeNotificationsUnreadCountResponse;

// ── The account (one type for every rank)
/**
 * The signed-in account, as both "me" routes answer it: `GET /client/auth/me` for a merchant rank and `GET /store/v1/me` for
 * the retail rank carry the same keys. `rank.kind` says which family of routes the account uses; `username` and `company` are
 * empty text when the account has none. Read it through `getAccount()` (lib/api/session.ts).
 */
export type AccountMe = S.GetClientAuthMeResponse;
/** The rank of an account: its id, name, kind (`retail` or `merchant`) and the discount it carries. */
export type AccountRank = AccountMe["rank"];
/**
 * The part of the sign-in answer the site reads: the step still to do (`next`) and the rank. The answer still carries a `kind`
 * word for older readers; nothing here reads it.
 */
export type SignInResult = Pick<SmartSignInResult, "next"> & Partial<Pick<SmartSignInResult, "rank">>;

// ── Merchant (/client)
export type MerchantLoginResult = S.PostClientAuthLoginResponse;
/** `POST /client/auth/sign-in`: the one sign-in form. `next` names the step still to do and `rank` the account's rank. */
export type SmartSignInInput = S.PostClientAuthSignInBody;
export type SmartSignInResult = S.PostClientAuthSignInResponse;
export type MerchantPasswordChangeResult = S.PostClientAuthPasswordChangeResponse;
export type MerchantProfileInput = S.PatchClientProfileBody;
export type MerchantDashboard = S.GetClientDashboardResponse;
/**
 * The four keys backend decision 075 added to every merchant order (list rows and detail), so the order's buttons can say
 * why one is missing and until when one is there. They are OPTIONAL here on purpose: an API that does not send them yet
 * leaves them out, and the site then reads each as "unknown" and shows what it showed before (lib/merchant/order-actions.ts).
 * Once `schema.gen.ts` carries them, the Omit below can go.
 */
export type OrderActionHints = {
  /** ISO time: the end of the 2-minute cancel window, set only while the order can be cancelled and waits in it. */
  cancelUntil?: string | null;
  /** Why Cancel is missing; null exactly when `canCancel`. */
  cancelBlocked?: "closed" | "not_allowed" | "already_sent" | "in_progress" | null;
  /** ISO time: the end of the time to ask for verification, set only while it can be asked. */
  verifyUntil?: string | null;
  /** Why Verify is missing; null exactly when `canVerify`. */
  verifyBlocked?: "already_requested" | "not_allowed" | "not_completed" | "window_passed" | null;
};
export type MerchantOrder = Omit<S.GetClientOrdersResponse[number], keyof OrderActionHints> & OrderActionHints;
export type MerchantOrderDetail = Omit<S.GetClientOrdersByIdResponse, keyof OrderActionHints> & OrderActionHints;
export type MerchantOrderInput = S.PostClientOrdersBody;
export type MerchantService = S.GetClientServicesResponse[number];
export type MerchantServiceDetail = WithOpenFieldTypes<S.GetClientServicesByIdResponse>;
export type MerchantWallet = S.GetClientWalletResponse;
export type StatementLine = S.GetClientWalletStatementResponse[number];
export type PaymentMethod = S.GetClientPaymentMethodsResponse[number];
export type Invoice = S.GetClientInvoicesResponse[number];
export type InvoiceDetail = S.GetClientInvoicesByIdResponse;
export type InvoiceCreated = S.PostClientInvoicesResponse;
export type ApiKey = S.GetClientApiKeysResponse[number];
/**
 * The preferences as the site reads them. An older API also sends a `telegram` flag on each event (and one on the page): the
 * page's is never read, an event's is only sent back as shown (components/merchant-settings/notifications-form.tsx).
 */
export type NotificationPreferences = Omit<S.GetClientNotificationPreferencesResponse, "telegram" | "events"> & {
  events: Array<Omit<S.GetClientNotificationPreferencesResponse["events"][number], "telegram"> & { telegram?: boolean }>;
};
export type TwoFactorSetup = S.PostClientSecurity2faSetupResponse;
export type UploadedFile = S.PostClientFilesResponse;

/** Order states shared by merchant and customer orders. */
export type OrderStatus = MerchantOrder["status"];
/** Service delivery types. */
export type ServiceType = StoreServiceCard["type"];
