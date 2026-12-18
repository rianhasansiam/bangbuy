import { getInterfaceTranslations } from "@/components/i18n/server";
import type { Metadata } from "next";
import { ArrowRight, Boxes } from "lucide-react";
import CatalogImage from "@/components/ui/CatalogImage";
import Link from "@/lib/i18n/navigation";
import { notFound, permanentRedirect } from "next/navigation";

import { cache } from "react";
import { getRequestLocale } from "@/lib/i18n/server";
import { localizeCategorySnapshots } from "@/lib/translations/public";

import ProductCard from "@/components/product/ProductCard";
import JsonLd from "@/components/seo/JsonLd";
import { breadcrumbJsonLd, collectionPageJsonLd } from "@/lib/seo/json-ld";
import {
  categoryFallbackDescription,
  categoryFallbackTitle,
} from "@/lib/seo/catalog-metadata";
import { noIndexMetadata } from "@/lib/seo/metadata";
import { buildLocalizedMetadata } from "@/lib/seo/localized-metadata";
import { getTranslations } from "next-intl/server";
import {
  getActiveCategoryByPath,
  getActiveCategoryTree,
  getCategoryRedirectByPath,
  type CategoryDto,
} from "@/lib/services/category.service";

export const revalidate = 1800;
export const dynamicParams = true;

type Props = {
  params: Promise<{ segments: string[] }>;
};

const CATEGORY_STATIC_PARAM_LIMIT = 100;

const getCategoryPageData = cache(async (path: string) => {
  const category = await getActiveCategoryByPath(path);
  if (!category) {
    // Pass the full URL path so a root slug named "categories" stays intact.
    const redirectRecord = await getCategoryRedirectByPath(`/categories/${path}`);
    if (redirectRecord) permanentRedirect(redirectRecord.destinationPath);
    return null;
  }
  if (path !== category.path) permanentRedirect(`/categories/${category.path}`);
  const [localized] = await localizeCategorySnapshots(
    [category],
    await getRequestLocale(),
  );
  return localized;
});

function collectCategoryParams(
  categories: CategoryDto[],
): { segments: string[]; productCount: number }[] {
  return categories.flatMap((category) => [
    {
      segments: category.path.split("/").filter(Boolean),
      productCount: category.totalProductCount,
    },
    ...collectCategoryParams(category.children ?? []),
  ]);
}

export async function generateStaticParams() {
  return collectCategoryParams(await getActiveCategoryTree())
    .sort((left, right) => right.productCount - left.productCount)
    .slice(0, CATEGORY_STATIC_PARAM_LIMIT)
    .map(({ segments }) => ({ segments }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await getRequestLocale();
  const translate = await getTranslations("Seo");
  const { segments } = await params;
  const category = await getCategoryPageData(segments.map(encodeURIComponent).join("/"));

  if (!category) {
    return noIndexMetadata(
      "Category unavailable",
      "This category is unavailable or no longer published.",
    );
  }

  const description =
    category.metaDescription?.trim() ||
    categoryFallbackDescription({
      name: category.name,
      path: category.path,
      breadcrumb: category.breadcrumb,
      description: category.description,
      totalProductCount: category.totalProductCount,
    }, locale, translate);

  return buildLocalizedMetadata({
    title:
      category.seoTitle?.trim() ||
      categoryFallbackTitle({
        name: category.name,
        path: category.path,
        breadcrumb: category.breadcrumb,
      }, locale, translate),
    description,
    path: `/categories/${category.path}`,
    image: category.ogImage?.trim() || category.image,
    keywords: [category.name, ...category.breadcrumb.map((item) => item.name)],
    index: category.translationAvailable,
  }, "InterfaceCategoriesSegmentsPage");
}

export default async function CategoryPage({ params }: Props) {
  const locale = await getRequestLocale();
  const i18n = await getInterfaceTranslations("InterfaceCategoriesSegmentsPage");
  const { segments } = await params;
  const category = await getCategoryPageData(segments.map(encodeURIComponent).join("/"));
  if (!category) notFound();

  const categoryPath = `/categories/${category.path}`;
  const productsPath = `/products?categoryPath=${encodeURIComponent(category.path)}&sort=latest`;
  const hasMoreProducts = category.totalProductCount > category.products.length;
  const crumbs = [
    { name: i18n("Home"), path: "/" },
    { name: i18n("Categories"), path: "/categories" },
    ...category.breadcrumb.map((item) => ({
      name: item.name,
      path: `/categories/${item.path}`,
    })),
    { name: category.name, path: categoryPath },
  ];

  return (
    <main className="min-h-screen bg-brand-light-bg">
      <JsonLd
        data={[
          collectionPageJsonLd({
            name: category.name,
            description: category.description,
            path: categoryPath,
            locale,
          }),
          breadcrumbJsonLd(crumbs),
        ]}
      />

      <div className="mx-auto max-w-7xl px-3 py-6 sm:px-4 sm:py-8 lg:px-6">
        <nav aria-label={i18n("Breadcrumb")} className="mb-5 text-sm text-gray-500">
          <ol className="flex min-w-0 flex-wrap items-center gap-1.5">
            {crumbs.map((crumb, index) => {
              const current = index === crumbs.length - 1;
              return (
                <li
                  key={crumb.path}
                  className="flex min-w-0 max-w-full items-center gap-1.5"
                >
                  {index > 0 && <span aria-hidden className="shrink-0">/</span>}
                  {current ? (
                    <span
                      aria-current="page"
                      className="min-w-0 font-medium text-gray-800 [overflow-wrap:anywhere]"
                    >
                      {crumb.name}
                    </span>
                  ) : (
                    <Link
                      href={crumb.path}
                      className="min-w-0 [overflow-wrap:anywhere] hover:text-brand-red"
                    >
                      {crumb.name}
                    </Link>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>

        <header className="mb-5">
          <h1 className="text-2xl font-black tracking-tight text-gray-950 [overflow-wrap:anywhere] sm:text-3xl">
            {category.children.length > 0 && <>{i18n("Explore")} </>}
            <bdi lang={category.fieldLocales.name}>{category.name}</bdi>
          </h1>
          {category.description && (
            <p
              lang={category.fieldLocales.description}
              dir="auto"
              className="mt-2 max-w-3xl text-sm leading-6 text-gray-600 [overflow-wrap:anywhere]"
            >
              {category.description}
            </p>
          )}
        </header>

        {category.children.length > 0 && (
          <nav aria-label={i18n("Categories")} className="mb-9">
            <div className="-mx-3 flex snap-x snap-proximity gap-4 overflow-x-auto px-3 pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-3 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3 xl:grid-cols-4">
              {category.children.map((child) => (
                <Link
                  key={child.id}
                  href={`/categories/${child.path}`}
                  className="group flex w-24 shrink-0 snap-start flex-col items-center text-center transition hover:-translate-y-0.5 sm:w-auto sm:min-w-0 sm:flex-row sm:gap-3 sm:rounded-xl sm:border sm:border-brand-border sm:bg-white sm:p-4 sm:text-start sm:shadow-sm sm:hover:border-brand-red/30 sm:hover:shadow-md"
                >
                  <span className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-brand-border bg-brand-light-bg shadow-sm transition-colors group-hover:border-brand-red/40 sm:size-16 sm:shadow-none">
                    {child.image ? (
                      <CatalogImage
                        src={child.image}
                        alt=""
                        fill
                        sizes="(min-width: 640px) 64px, 80px"
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <Boxes className="h-8 w-8 text-brand-red/60 sm:h-7 sm:w-7" />
                    )}
                  </span>

                  <div className="mt-2 w-full min-w-0 sm:mt-0 sm:flex-1">
                    <h2 dir="auto" className="line-clamp-2 min-h-8 text-xs font-bold leading-4 text-gray-900 group-hover:text-brand-red sm:line-clamp-1 sm:min-h-0 sm:text-base">
                      {child.name}
                    </h2>
                    <p className="mt-2 text-[11px] text-gray-500 sm:mt-1 sm:text-xs">
                      {child.totalProductCount}{" "}
                      {child.totalProductCount === 1 ? i18n("product") : i18n("products")}
                    </p>
                  </div>
                  <ArrowRight className="hidden h-4 w-4 shrink-0 text-brand-red transition group-hover:translate-x-1 sm:block rtl:rotate-180" />
                </Link>
              ))}
            </div>
          </nav>
        )}

        {category.products.length === 0 ? (
          <div className="rounded-2xl border border-brand-border bg-white p-10 text-center shadow-sm">
            <h2 className="text-lg font-bold text-gray-900">{i18n("No products yet")}</h2>
            <p className="mt-2 text-sm text-gray-600">
              {i18n("There are no visible products in this category or its subcategories right now.")}</p>
            <Link
              href="/products"
              className="mt-5 inline-flex rounded-full bg-brand-red px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-red-hover"
            >
              {i18n("Browse all products")}</Link>
          </div>
        ) : (
          <section aria-labelledby="category-products-heading">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2
                  id="category-products-heading"
                  className="text-xl font-extrabold text-gray-950 [overflow-wrap:anywhere]"
                >
                  {i18n("Products in")}{" "}
                  <bdi lang={category.fieldLocales.name}>{category.name}</bdi>
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  {hasMoreProducts
                    ? i18n("Showing {shown, number} of {total, number}", {
                        shown: category.products.length,
                        total: category.totalProductCount,
                      })
                    : `${category.totalProductCount} ${category.totalProductCount === 1 ? i18n("product") : i18n("products")}`}
                  {category.children.length > 0 && (
                    <> · {i18n("Includes active descendant categories.")}</>
                  )}
                </p>
              </div>
              <Link
                href={productsPath}
                className="text-sm font-semibold text-brand-red hover:text-brand-red-hover"
              >
                {i18n("View with filters")}
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
              {category.products.map((product, index) => (
                <div key={product.id} className="min-w-0">
                  <ProductCard
                    id={product.id}
                    productCode={product.productCode}
                    slug={product.slug}
                    name={product.name}
                    nameLocale={product.fieldLocales?.name}
                    price={product.discountPrice ?? product.price}
                    originalPrice={
                      product.discountPrice !== null ? product.price : undefined
                    }
                    image={product.image ?? ""}
                    eagerImage={index < 4}
                    variantCount={product.variantCount}
                    inStock={product.inStock}
                    rating={product.rating}
                    reviewCount={product.reviewCount}
                  />
                </div>
              ))}
            </div>
            {hasMoreProducts && (
              <div className="mt-6 text-center">
                <Link
                  href={productsPath}
                  className="inline-flex items-center gap-2 rounded-full bg-brand-red px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-red-hover"
                >
                  {i18n("View all {count, plural, one {# product} other {# products}}", {
                    count: category.totalProductCount,
                  })}
                  <ArrowRight className="size-4 rtl:rotate-180" />
                </Link>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
