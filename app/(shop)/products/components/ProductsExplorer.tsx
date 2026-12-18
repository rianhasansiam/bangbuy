"use client";

import { X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import CurrencyAmount from "@/components/currency/CurrencyAmount";
import { useInterfaceTranslations } from "@/components/i18n/translate";
import type { ApiMeta, CatalogFacets, Product } from "@/features/products/api";
import {
  MAX_PRODUCTS_PAGE,
  PRODUCTS_PAGE_SIZE,
  countProductFilters,
  parseProductsPageQuery,
  productsPagePath,
} from "@/lib/catalog/products-page-query";
import Link, { useRouter } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";

import FilterSidebar, { type CatalogFilterState } from "./FilterSidebar";
import MobileFilterDrawer from "./MobileFilterDrawer";
import ProductsGrid from "./ProductsGrid";
import ProductToolbar from "./ProductToolbar";

type ProductsExplorerProps = {
  products: Product[];
  meta: ApiMeta;
  facets: CatalogFacets | null;
};

export default function ProductsExplorer({
  products,
  meta,
  facets,
}: ProductsExplorerProps) {
  const i18n = useInterfaceTranslations("InterfaceProductsComponentsProductsExplorer");
  const router = useRouter();
  const searchParams = useSearchParams();
  const query = parseProductsPageQuery(searchParams);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const viewMode = searchParams.get("view") === "list" ? "list" : "grid";
  const sidebarOpen = searchParams.get("sidebar") !== "hidden";

  const filters: CatalogFilterState = {
    categoryPath: query.categoryPath,
    brandSlug: query.brandSlug,
    manufacturerSlug: query.manufacturerSlug,
    minPrice: query.minPrice,
    maxPrice: query.maxPrice,
    minRating: query.minRating,
    stock: query.stock,
  };
  const activeFilterCount = countProductFilters(query);

  // Only presentation changes can stay in this document. New catalog content
  // must go through the storefront's full-document navigation policy.
  const changeDisplay = (updates: Record<string, string | null>) => {
    window.history.replaceState(null, "", productsPagePath(searchParams, updates));
  };

  const changeResults = (updates: Record<string, string | number | null>) => {
    setMobileFilterOpen(false);
    router.push(productsPagePath(searchParams, { ...updates, page: 1 }));
  };

  const resetFilters = () => {
    changeResults({
      search: null,
      categoryPath: null,
      brandSlug: null,
      manufacturerSlug: null,
      minPrice: null,
      maxPrice: null,
      stock: null,
      minRating: null,
    });
  };

  return (
    <main className="min-h-screen bg-brand-light-bg">
      <div className="mx-auto max-w-7xl px-3 py-4 sm:px-4 sm:py-6 lg:px-6">
        <div className="mb-4 min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-gray-950 [overflow-wrap:anywhere] sm:text-3xl">
            {query.search ? i18n("Results for “{query}”", { query: query.search }) : i18n("All products")}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {i18n("Filter products by category, price, rating, and availability.")}
          </p>
          {!facets && (
            <p role="alert" className="mt-2 text-sm text-gray-700">
              {i18n("Failed to load catalog filters.")}{" "}
              <Link className="font-semibold text-brand-red underline" href={productsPagePath(searchParams, {})}>
                {i18n("Try again")}
              </Link>
            </p>
          )}
          <ActiveFilterChips
            query={query.search}
            filters={filters}
            facets={facets}
            onRemove={(key) => changeResults({ [key]: null })}
          />
        </div>

        <div className="flex gap-5">
          <div
            className={cn(
              "sticky top-24 hidden shrink-0 self-start overflow-hidden transition-[width,opacity,margin] duration-300 ease-in-out lg:block",
              sidebarOpen ? "w-64 opacity-100" : "-ms-5 w-0 opacity-0",
            )}
            inert={!sidebarOpen}
          >
            <div className="w-64">
              <FilterSidebar
                filters={filters}
                onChange={changeResults}
                onReset={resetFilters}
                facets={facets}
              />
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <ProductToolbar
              resultsCount={products.length}
              totalCount={meta.total}
              pageSize={meta.pageSize}
              activeFilterCount={activeFilterCount}
              sort={query.sort}
              onSortChange={(sort) =>
                changeResults({ sort: sort === "popular" ? null : sort })
              }
              onPageSizeChange={(pageSize) =>
                changeResults({ pageSize: pageSize === PRODUCTS_PAGE_SIZE ? null : pageSize })
              }
              viewMode={viewMode}
              onViewModeChange={(view) => changeDisplay({ view: view === "grid" ? null : view })}
              onOpenMobileFilter={() => setMobileFilterOpen(true)}
              sidebarOpen={sidebarOpen}
              onToggleSidebar={() => changeDisplay({ sidebar: sidebarOpen ? "hidden" : null })}
            />

            <ProductsGrid
              products={products}
              viewMode={viewMode}
              onClearFilters={activeFilterCount ? resetFilters : undefined}
              wide={!sidebarOpen}
            />
            <ProductPagination meta={meta} />
          </div>
        </div>
      </div>

      <MobileFilterDrawer
        open={mobileFilterOpen}
        onClose={() => setMobileFilterOpen(false)}
        filters={filters}
        onChange={changeResults}
        onReset={resetFilters}
        facets={facets}
      />
    </main>
  );
}

function ProductPagination({ meta }: { meta: ApiMeta }) {
  const i18n = useInterfaceTranslations("InterfaceProductsComponentsProductsExplorer");
  const searchParams = useSearchParams();
  const totalPages = Math.min(meta.totalPages, MAX_PRODUCTS_PAGE);
  if (totalPages <= 1) return null;

  const linkClassName = "rounded-lg border border-brand-border bg-white px-3 py-2 font-semibold text-brand-red hover:border-brand-red";

  return (
    <nav aria-label={i18n("All products")} className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm">
      {meta.page > 1 && (
        <Link
          rel="prev"
          href={productsPagePath(searchParams, { page: meta.page - 1 })}
          className={linkClassName}
        >
          {i18n("Previous")}
        </Link>
      )}
      <span aria-current="page" className="text-gray-600">
        {i18n("Page {current, number} of {total, number}", { current: meta.page, total: totalPages })}
      </span>
      {meta.page < totalPages && (
        <Link
          rel="next"
          href={productsPagePath(searchParams, { page: meta.page + 1 })}
          className={linkClassName}
        >
          {i18n("Next")}
        </Link>
      )}
    </nav>
  );
}

function ActiveFilterChips({
  query,
  filters,
  facets,
  onRemove,
}: {
  query: string;
  filters: CatalogFilterState;
  facets: CatalogFacets | null;
  onRemove: (key: string) => void;
}) {
  const i18n = useInterfaceTranslations("InterfaceProductsComponentsProductsExplorer");
  const categoryName = (() => {
    if (!filters.categoryPath || !facets) return filters.categoryPath;
    const stack = [...facets.categories];
    while (stack.length > 0) {
      const category = stack.pop();
      if (!category) continue;
      if (category.path === filters.categoryPath) return category.name;
      stack.push(...category.children);
    }
    return filters.categoryPath;
  })();
  const chips = [
    query ? { key: "search", label: i18n("Results for “{query}”", { query }) } : null,
    filters.categoryPath
      ? { key: "categoryPath", label: `${i18n("Category")}: ${categoryName}` }
      : null,
    filters.brandSlug
      ? {
          key: "brandSlug",
          label: `${i18n("Brand")}: ${facets?.brands.find((brand) => brand.slug === filters.brandSlug)?.name ?? filters.brandSlug}`,
        }
      : null,
    filters.manufacturerSlug
      ? {
          key: "manufacturerSlug",
          label: `${i18n("Manufacturer")}: ${facets?.manufacturers.find((item) => item.slug === filters.manufacturerSlug)?.name ?? filters.manufacturerSlug}`,
        }
      : null,
    filters.minPrice != null
      ? {
          key: "minPrice",
          label: <>{i18n("From")} <CurrencyAmount amountBDT={filters.minPrice} /></>,
          ariaLabel: i18n("Remove minimum price filter"),
        }
      : null,
    filters.maxPrice != null
      ? {
          key: "maxPrice",
          label: <>{i18n("Up to")} <CurrencyAmount amountBDT={filters.maxPrice} /></>,
          ariaLabel: i18n("Remove maximum price filter"),
        }
      : null,
    filters.stock
      ? { key: "stock", label: filters.stock === "in-stock" ? i18n("In stock") : i18n("Out of stock") }
      : null,
    filters.minRating
      ? { key: "minRating", label: i18n("{value0} stars and up", { value0: filters.minRating }) }
      : null,
  ].filter((chip): chip is NonNullable<typeof chip> => Boolean(chip));

  if (chips.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={i18n("Active product filters")}>
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={() => onRemove(chip.key)}
          className="inline-flex max-w-full min-w-0 items-center gap-1 rounded-full border border-brand-red/20 bg-white px-2.5 py-1 text-start text-xs font-medium text-gray-700 transition-colors hover:border-brand-red hover:text-brand-red"
          aria-label={chip.ariaLabel ?? `${i18n("Remove filter")} ${chip.label}`}
        >
          <span className="min-w-0 truncate">{chip.label}</span>
          <X className="h-3 w-3 shrink-0" aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
