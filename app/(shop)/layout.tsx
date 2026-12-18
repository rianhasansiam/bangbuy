import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import Providers from "@/app/providers";
import DocumentFrame from "@/components/layout/DocumentFrame";
import PublicProviders, { PublicCatalogState } from "@/components/layout/PublicProviders";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import TopBanner from "@/components/layout/TopBanner";
import JsonLd from "@/components/seo/JsonLd";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo/json-ld";
import { auth } from "@/lib/auth/auth";
import { toAppSession } from "@/lib/auth/session";
import { getPublicCategoryTree } from "@/lib/services/public-catalog-cache.service";
import { parsePublicCategoryNode } from "@/features/categories/api";
import { getRequestCurrencyContext } from "@/lib/currency/request-currency";
import { getRequestLocale } from "@/lib/i18n/server";
import { rootMetadata, rootViewport } from "@/lib/seo/root-metadata";
import { getSurfaceOrigins, SURFACE_HEADER } from "@/lib/security/surfaces";

export const metadata = rootMetadata;
export const viewport = rootViewport;
export const dynamic = "force-dynamic";

export default async function PublicRoot({ children }: { children: React.ReactNode }) {
  const isCommerce = !getSurfaceOrigins().separated || (await headers()).get(SURFACE_HEADER) === "private";
  const [categories, currencyContext, session, locale, seo] = await Promise.all([
    getPublicCategoryTree().then(tree => tree.map(parsePublicCategoryNode)).catch(() => []),
    getRequestCurrencyContext(),
    isCommerce ? auth().then(toAppSession) : null,
    getRequestLocale(),
    getTranslations("Seo"),
  ]);

  const description = seo("siteDescription");
  const document = (
    <>
      <JsonLd data={[organizationJsonLd(description), websiteJsonLd(locale, description)]} />
      <div>
        <TopBanner />
        <Navbar categories={categories} />
        {/* Catalog actions keep their existing handoff even when the header has commerce state. */}
        {isCommerce ? <PublicCatalogState>{children}</PublicCatalogState> : children}
        <Footer />
      </div>
    </>
  );

  return (
    <DocumentFrame>
      {isCommerce ? (
        <Providers initialCurrencyContext={currencyContext} initialSession={session}>
          {document}
        </Providers>
      ) : (
        <PublicProviders currencyContext={currencyContext}>{document}</PublicProviders>
      )}
    </DocumentFrame>
  );
}
