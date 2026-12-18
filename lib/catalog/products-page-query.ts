import { BASE_CURRENCY, type CurrencyContext } from "@/lib/currency/config";
import { roundDecimalHalfUp } from "@/lib/currency/decimal";
import { priceFromBDT, priceToBDT } from "@/lib/currency/pricing.service";
import type { ProductQueryInput } from "@/lib/validations/product.validation";

export const PRODUCTS_PAGE_SIZE = 12;
export const MAX_PRODUCTS_PAGE = 10_000;
/** One cent above the largest Decimal(12,2) price in the catalog. */
export const MAX_FILTER_PRICE_BDT = 10_000_000_000;

const SORT_OPTIONS = new Set<ProductQueryInput["sort"]>([
  "popular",
  "price-low",
  "price-high",
  "rating",
  "latest",
]);

export type ProductsPageQuery = Omit<
  ProductQueryInput,
  | "search"
  | "categoryPath"
  | "brandSlug"
  | "manufacturerSlug"
  | "minPrice"
  | "maxPrice"
  | "stock"
  | "minRating"
> & {
  search: string;
  categoryPath: string;
  brandSlug: string;
  manufacturerSlug: string;
  minPrice: number | null;
  maxPrice: number | null;
  stock: "" | "in-stock" | "out-of-stock";
  minRating: number;
};

type SearchParamSource = URLSearchParams | Record<string, string | string[] | undefined>;

function value(source: SearchParamSource, key: string): string | null {
  if (source instanceof URLSearchParams) return source.get(key);
  const candidate = source[key];
  return Array.isArray(candidate) ? (candidate[0] ?? null) : (candidate ?? null);
}

function positiveInteger(
  input: string | null,
  fallback: number,
  max = Number.MAX_SAFE_INTEGER,
): number {
  if (!input || !/^[1-9]\d*$/.test(input)) return fallback;
  const parsed = Number(input);
  return Number.isSafeInteger(parsed) && parsed > 0 && parsed <= max
    ? parsed
    : fallback;
}

function optionalNonNegative(input: string | null): number | null {
  if (input == null || !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(input.trim())) return null;
  const parsed = Number(input);
  return parsed >= 0 && parsed <= Number.MAX_SAFE_INTEGER ? parsed : null;
}

function optionalPrice(input: string | null): number | null {
  const amount = optionalNonNegative(input);
  if (amount == null || amount > MAX_FILTER_PRICE_BDT) return null;
  return roundDecimalHalfUp(amount, 2);
}

/** Translate an inclusive display-price filter into a catalog price boundary. */
export function priceFilterBoundBDT(
  value: string,
  boundary: "min" | "max",
  previous: number | null,
  context: CurrencyContext,
): number | null {
  if (!value.trim()) return null;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return null;
  if (context.currency === BASE_CURRENCY) return optionalPrice(String(amount));

  const display = (baseAmount: number) => priceFromBDT({ baseAmount, context }).amount;
  if (previous != null && amount === display(previous)) return previous;

  // Several BDT prices can round to the same displayed cent. HALF_UP includes
  // the lower half-cent and excludes the upper one. Correct any rounding back
  // across that edge when converting to the nearest BDT cent.
  const lower = boundary === "min";
  const edge = Math.max(0, Math.round(amount * 100) * 10 + (lower ? -5 : 5)) / 1000;
  const rounded = priceToBDT({ amount: edge, context });
  let cents = Math.round(rounded * 100);
  if (lower && display(rounded) < amount) cents++;
  if (!lower && display(rounded) > amount) cents--;
  return Math.min(MAX_FILTER_PRICE_BDT, cents / 100);
}

function textParam(source: SearchParamSource, key: string, limit: number) {
  // PostgreSQL text parameters cannot contain NUL characters.
  return (value(source, key) ?? "").replaceAll("\0", "").trim().slice(0, limit);
}

export function parseProductsPageQuery(source: SearchParamSource): ProductsPageQuery {
  const rawSort = value(source, "sort") as ProductQueryInput["sort"] | null;
  const rawStock = value(source, "stock");
  const requestedPageSize = positiveInteger(
    value(source, "pageSize"),
    PRODUCTS_PAGE_SIZE,
  );
  const pageSize = [12, 24, 48].includes(requestedPageSize)
    ? requestedPageSize
    : PRODUCTS_PAGE_SIZE;
  const parsedMinPrice = optionalPrice(value(source, "minPrice"));
  const parsedMaxPrice = optionalPrice(value(source, "maxPrice"));
  const hasContradictoryPriceRange =
    parsedMinPrice != null &&
    parsedMaxPrice != null &&
    parsedMinPrice > parsedMaxPrice;

  return {
    search: textParam(source, "search", 150),
    categoryPath: (textParam(source, "categoryPath", 8192) || textParam(source, "category", 8192))
      .toLowerCase()
      .split("/")
      .filter(Boolean)
      .join("/"),
    brandSlug: textParam(source, "brandSlug", 160).toLowerCase(),
    manufacturerSlug: textParam(source, "manufacturerSlug", 160).toLowerCase(),
    minPrice: hasContradictoryPriceRange ? null : parsedMinPrice,
    maxPrice: hasContradictoryPriceRange ? null : parsedMaxPrice,
    stock:
      rawStock === "in-stock" || rawStock === "out-of-stock"
        ? rawStock
        : "",
    minRating: Math.min(5, optionalNonNegative(value(source, "minRating")) ?? 0),
    sort: rawSort && SORT_OPTIONS.has(rawSort) ? rawSort : "popular",
    page: positiveInteger(value(source, "page"), 1, MAX_PRODUCTS_PAGE),
    pageSize,
  };
}

export function countProductFilters(query: ProductsPageQuery) {
  return [
    query.search,
    query.categoryPath,
    query.brandSlug,
    query.manufacturerSlug,
    query.minPrice,
    query.maxPrice,
    query.stock,
    query.minRating || null,
  ].filter((filter) => filter !== "" && filter != null).length;
}

export function toProductQueryInput(query: ProductsPageQuery): ProductQueryInput {
  return {
    page: query.page,
    pageSize: query.pageSize,
    sort: query.sort,
    search: query.search || undefined,
    categoryPath: query.categoryPath || undefined,
    brandSlug: query.brandSlug || undefined,
    manufacturerSlug: query.manufacturerSlug || undefined,
    minPrice: query.minPrice ?? undefined,
    maxPrice: query.maxPrice ?? undefined,
    stock: query.stock || undefined,
    minRating: query.minRating || undefined,
  };
}

const FILTER_KEYS = new Set([
  "pageSize",
  "search",
  "category",
  "categoryPath",
  "brandSlug",
  "manufacturerSlug",
  "minPrice",
  "maxPrice",
  "stock",
  "minRating",
  "sort",
]);

export function productsPageIndexingPolicy(
  source: Record<string, string | string[] | undefined>,
): { index: boolean; canonicalPath: string; hasUncontrolledParams: boolean } {
  const keys = Object.keys(source).filter((key) => value(source, key) != null);
  const hasUnknown = keys.some((key) => key !== "page" && !FILTER_KEYS.has(key));
  const hasFilter = keys.some((key) => FILTER_KEYS.has(key));
  const pageValue = value(source, "page");
  const page = positiveInteger(pageValue, 1, MAX_PRODUCTS_PAGE);
  const rawPage = source.page;
  const hasRepeatedPage = Array.isArray(rawPage) && rawPage.length !== 1;
  const hasInvalidPage =
    pageValue !== null &&
    (!/^[1-9]\d*$/.test(pageValue) ||
      page > MAX_PRODUCTS_PAGE ||
      String(page) !== pageValue);
  const hasNoisyParams =
    hasUnknown || hasFilter || hasRepeatedPage || hasInvalidPage;
  const paginatedPath = page > 1 ? `/products?page=${page}` : "/products";
  const canonicalPath =
    hasFilter || hasRepeatedPage || hasInvalidPage ? "/products" : paginatedPath;

  return {
    index: !hasNoisyParams,
    // Unknown parameters (including tracking parameters) make the URL
    // non-indexable, but they must not erase a valid pagination signal.
    canonicalPath,
    hasUncontrolledParams: hasNoisyParams,
  };
}

/** Keep tracking parameters and display preferences when changing catalog controls. */
export function productsPagePath(
  source: URLSearchParams,
  updates: Record<string, string | number | null>,
): string {
  const params = new URLSearchParams(source);
  if ("categoryPath" in updates) params.delete("category");
  for (const [key, value] of Object.entries(updates)) {
    if (
      value == null ||
      value === "" ||
      (key === "minRating" && value === 0) ||
      (key === "page" && value === 1)
    ) {
      params.delete(key);
    } else {
      params.set(key, String(value));
    }
  }
  const query = params.toString();
  return query ? `/products?${query}` : "/products";
}

/** Preserve active controls while replacing an out-of-range page value. */
export function productsPagePathForActualPage(
  source: Record<string, string | string[] | undefined>,
  page: number,
): string {
  const params = new URLSearchParams();
  for (const [key, raw] of Object.entries(source)) {
    if (key === "page" || raw == null) continue;
    for (const item of Array.isArray(raw) ? raw : [raw]) params.append(key, item);
  }
  return productsPagePath(params, { page });
}
