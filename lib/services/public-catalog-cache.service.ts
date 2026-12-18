import "server-only";

import { unstable_cache } from "next/cache";
import { cache } from "react";

import { mapApiProduct } from "@/features/products/api";
import { catalogCacheTags } from "@/lib/cache/catalog-tags";
import { getRequestLocale } from "@/lib/i18n/server";
import { getCatalogFacets } from "@/lib/services/catalog-discovery.service";
import { getActiveCategoryTree } from "@/lib/services/category.service";
import { listProducts, serializeProduct } from "@/lib/services/product.service";
import {
  localizeCategorySnapshots,
  localizeProductSnapshots,
} from "@/lib/translations/public";
import type { ProductQueryInput } from "@/lib/validations/product.validation";

// The header and the current page should agree on translated department names.
export const getPublicCategoryTree = cache(async () => {
  const [tree, locale] = await Promise.all([getActiveCategoryTree(), getRequestLocale()]);
  return localizeCategorySnapshots(tree, locale);
});

async function loadPublicCatalogPage(query: ProductQueryInput) {
  const { items, meta } = await listProducts(query, { publicOnly: true });
  return {
    items: items.map((product) => mapApiProduct(serializeProduct(product))),
    meta,
  };
}

const getCachedPublicCatalogPage = unstable_cache(
  loadPublicCatalogPage,
  ["public-catalog-page-v2"],
  {
    revalidate: 900,
    tags: [catalogCacheTags.catalog, catalogCacheTags.listings, catalogCacheTags.categoryTree],
  },
);

const getCachedCatalogFacets = unstable_cache(
  getCatalogFacets,
  ["public-catalog-facets-v2"],
  {
    revalidate: 1800,
    tags: [
      catalogCacheTags.catalog,
      catalogCacheTags.facets,
      catalogCacheTags.categoryTree,
    ],
  },
);

export function isCacheablePublicCatalogQuery(query: ProductQueryInput): boolean {
  return (
    query.page <= 20 &&
    query.pageSize === 12 &&
    query.sort === "popular" &&
    !query.search &&
    !query.categoryId &&
    !query.categoryPath &&
    !query.brandId &&
    !query.brandSlug &&
    !query.manufacturerId &&
    !query.manufacturerSlug &&
    query.minPrice == null &&
    query.maxPrice == null &&
    !query.stock &&
    !query.minRating
  );
}

export async function getPublicCatalogPage(query: ProductQueryInput) {
  const load = isCacheablePublicCatalogQuery(query)
    ? getCachedPublicCatalogPage
    : loadPublicCatalogPage;
  const [{ items, meta }, locale] = await Promise.all([load(query), getRequestLocale()]);
  return { items: await localizeProductSnapshots(items, locale), meta };
}

export async function getPublicCatalogFacets() {
  const [facets, locale] = await Promise.all([getCachedCatalogFacets(), getRequestLocale()]);
  return { ...facets, categories: await localizeCategorySnapshots(facets.categories, locale) };
}
