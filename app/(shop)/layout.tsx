import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import DocumentFrame from "@/components/layout/DocumentFrame";
import PublicProviders from "@/components/layout/PublicProviders";
import PublicNavbar from "@/components/layout/PublicNavbar";
import Footer from "@/components/layout/Footer";
import TopBanner from "@/components/layout/TopBanner";
import JsonLd from "@/components/seo/JsonLd";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo/json-ld";
import { auth } from "@/lib/auth/auth";
import { toAppSession } from "@/lib/auth/session";
import { getActiveCategoryTree } from "@/lib/services/category.service";
import { parsePublicCategoryNode } from "@/features/categories/api";
import { getRequestCurrencyContext } from "@/lib/currency/request-currency";
import { getRequestLocale } from "@/lib/i18n/server";
import { rootMetadata, rootViewport } from "@/lib/seo/root-metadata";
import { getSurfaceOrigins, SURFACE_HEADER } from "@/lib/security/surfaces";

export const metadata = rootMetadata;
export const viewport = rootViewport;
export const dynamic = "force-dynamic";

export default async function PublicRoot({ children }: { children: React.ReactNode }) {
  // The proxy sets the surface for each configured host. Only commerce reads the session.
  const canReadSession = !getSurfaceOrigins().separated || (await headers()).get(SURFACE_HEADER) === "private";
  const [categories, currencyContext, session] = await Promise.all([
    getActiveCategoryTree().then(tree => tree.map(parsePublicCategoryNode)).catch(() => []),
    getRequestCurrencyContext(),
    canReadSession ? auth().then(toAppSession) : null,
  ]);
  const [locale, seo] = await Promise.all([getRequestLocale(), getTranslations("Seo")]);
  return <DocumentFrame><PublicProviders currencyContext={currencyContext}>
    <JsonLd data={[organizationJsonLd(seo("siteDescription")), websiteJsonLd(locale, seo("siteDescription"))]} />
    <div><TopBanner /><PublicNavbar categories={categories} isSignedIn={Boolean(session)} isAdmin={session?.user.role === "ADMIN"} />{children}<Footer /></div>
  </PublicProviders></DocumentFrame>;
}
