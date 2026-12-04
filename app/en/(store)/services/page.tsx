// The catalog (decisions 020 to 022): the whole width of the page holds the services. A search box with a Categories menu to its
// right (components/store/service-list.tsx), chips for the filters and the sort a link carries, and the services as cards inside a
// bordered section per group (an explicit sort or a text search shows one flat grid). The list is a feed: 24 services arrive with the
// page and the next 24 each time the visitor scrolls near the end (the page links stay in the server's HTML, for a crawler). No
// filter sidebar, no sort control. The API filters, sorts and pages the rows. A light blue wave of light lies behind the top of the
// page (`glow-page`), with a field of small stars the visitor can touch (decision 023, `StarField`).
// The page shell is static; everything that depends on the URL (`searchParams`) or on the visitor's currency cookie
// streams in behind one <Suspense>. A search (`?q=`) is not for search engines (backend plan 29 §7, owner question 16):
// its metadata says `noindex` (robots.txt disallows it too); the catalog and its filter pages stay indexable. The
// metadata reads `searchParams`, so it is resolved at request time with the list (Next docs, generateMetadata, "With
// Cache Components": the page already defers its list to request time).
import { Suspense } from "react";
import type { Metadata } from "next";
import { PackageSearch } from "lucide-react";
import { firstParam, type SearchParams } from "@/components/store/search-params";
import { Container, PageHeader } from "@/components/layout/container";
import { PageTransition } from "@/components/layout/page-transition";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ServiceList, ServiceListSkeleton, loadServiceList } from "@/components/store/service-list";
import { StarField } from "@/components/store/star-field";
import { store } from "@/lib/i18n/messages/store";
import { sitePath } from "@/lib/site-path";

export async function generateMetadata(props: PageProps<"/en/services">): Promise<Metadata> {
  const params = await props.searchParams;
  const t = store;
  const searched = firstParam(params.q) !== "";
  return {
    title: t.catalog.title,
    description: t.catalog.metaDescription,
    alternates: { canonical: sitePath("/services") },
    // A search result page: not indexed, its links still followed.
    robots: searched ? { index: false, follow: true } : undefined,
  };
}

export default function ServicesPage(props: PageProps<"/en/services">) {
  const t = store;
  return (
    <PageTransition>
      {/* The light blue wave of light behind the top of the page (decision 022, globals.css `glow-page`) and the star field (decision 023). */}
      <div className="glow-page">
        <StarField />
        <Container width="wide" className="py-8 lg:py-10">
          <PageHeader
            eyebrow={
              <Breadcrumbs
                label={t.catalog.breadcrumbLabel}
                items={[{ label: t.catalog.breadcrumbHome, href: sitePath() }, { label: t.catalog.title }]}
              />
            }
            title={t.catalog.title}
            description={t.catalog.description}
          />
          <div className="mt-6">
            <Suspense fallback={<ServiceListSkeleton />}>
              <Catalog searchParams={props.searchParams} />
            </Suspense>
          </div>
        </Container>
      </div>
    </PageTransition>
  );
}

async function Catalog({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const data = await loadServiceList(searchParams);
  const { t } = data;
  if (data.list.catalogSize > 0) return <ServiceList data={data} />;
  // Nothing is listed yet.
  return (
    <Card>
      <EmptyState icon={<PackageSearch aria-hidden="true" />} title={t.catalog.noneTitle} description={t.catalog.noneText} />
    </Card>
  );
}
