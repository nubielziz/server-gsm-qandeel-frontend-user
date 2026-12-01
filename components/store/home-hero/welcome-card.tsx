// The "Welcome to IMEI-HUB" card of the home hero, as a picture of one state (hero-data.tsx reads the state): a visitor who is
// not signed in gets the ways to sign in or register; an account gets its available wallet balance with the ways on. No hooks
// and no reads, so a test can draw every state. Amounts are USD, like the wallets. Every account has the same addresses: the
// wallet, its Add funds page and the account home are pages of the one account area, whatever the rank.
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Money } from "@/components/ui/money";
import { Skeleton } from "@/components/ui/skeleton";
import { store, type StoreMessages } from "@/lib/i18n/messages/store";
import { sitePath } from "@/lib/site-path";
import type { HomeBalance } from "@/lib/wallet/home-balance";

type WelcomeMessages = StoreMessages["home"]["welcome"];

const TITLE_ID = "home-welcome";

/** The card's shell: the same heading, text line and button row in every state, so the column keeps its shape. */
function WelcomeFrame({ title, text, children }: { title: string; text: ReactNode; children: ReactNode }) {
  return (
    <Card as="section" aria-labelledby={TITLE_ID} className="p-4">
      <h2 id={TITLE_ID} className="text-subheading text-ink">
        {title}
      </h2>
      <div className="mt-1 text-small lg:min-h-[2lh] text-ink-muted">{text}</div>
      <div className="mt-3 grid grid-cols-2 gap-2">{children}</div>
    </Card>
  );
}

/** One state of the card. */
export function WelcomeCardView({ state, t }: { state: HomeBalance; t: WelcomeMessages }) {
  if (state.kind === "signedOut") {
    return (
      <WelcomeFrame title={t.title} text={t.signedOutText}>
        <ButtonLink href={sitePath("/sign-in")} size="sm">
          {t.signIn}
        </ButtonLink>
        <ButtonLink href={sitePath("/sign-up")} variant="secondary" size="sm">
          {t.register}
        </ButtonLink>
      </WelcomeFrame>
    );
  }
  if (state.kind === "noWallet") {
    return (
      <WelcomeFrame title={t.backTitle} text={t.noWalletText}>
        <ButtonLink href={sitePath("/account")} variant="secondary" size="sm" className="col-span-2">
          {t.myAccount}
        </ButtonLink>
      </WelcomeFrame>
    );
  }
  const wallet = sitePath("/account/wallet");
  return (
    <WelcomeFrame
      title={t.backTitle}
      text={
        <>
          {t.text}
          <p className="num mt-0.5 text-stat text-ink">
            <Money amount={state.available} currency="USD" />
          </p>
        </>
      }
    >
      {state.canAddFunds ? (
        <ButtonLink href={sitePath("/account/wallet/add-funds")} size="sm">
          {t.addFunds}
        </ButtonLink>
      ) : null}
      <ButtonLink href={wallet} variant="secondary" size="sm" className={state.canAddFunds ? undefined : "col-span-2"}>
        {t.openWallet}
      </ButtonLink>
    </WelcomeFrame>
  );
}

/** The card while the session is read: the shell with its heading, the space of two lines of text and two buttons. */
export function WelcomeCardSkeleton() {
  const t = store.home.welcome;
  return (
    <WelcomeFrame title={t.title} text={<Skeleton className="mt-1 h-[2lh] w-full" />}>
      <div aria-busy="true" className="col-span-2">
        <Skeleton className="h-10 w-full rounded-control" />
      </div>
    </WelcomeFrame>
  );
}
