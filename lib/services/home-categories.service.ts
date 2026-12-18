import "server-only";

import { unstable_cache } from "next/cache";

import { catalogCacheTags } from "@/lib/cache/catalog-tags";
import { prisma } from "@/lib/db/prisma";
import { getRequestLocale } from "@/lib/i18n/server";
import { getActiveCategoryTree, type CategoryDto } from "@/lib/services/category.service";
import {
  localizeBannerSnapshots,
  localizeCategorySnapshots,
} from "@/lib/translations/public";

export type HomeCategoryProduct = {
  id: string;
  productCode: string;
  slug: string;
  name: string;
  fieldLocales?: Record<string, string>;
  price: number;
  discountPrice: number | null;
  image: string;
  rating: number;
  reviewCount: number;
  variantCount: number;
  inStock: boolean;
};

export type HomeCategoryBanner = {
  id: string;
  categoryId: string;
  image: string;
  label: string;
  heading: string;
  discount: string;
  description: string;
  link: string | null;
};

type Department = Pick<CategoryDto, "id" | "name" | "path" | "totalProductCount">;

export type HomeCategory = Department & {
  products: HomeCategoryProduct[];
  categoryBanner: HomeCategoryBanner | null;
};

const DEFAULT_CATEGORY_LIMIT = 6;
const DEFAULT_PRODUCTS_PER_CATEGORY = 8;
const homeCacheOptions = {
  revalidate: 600,
  tags: [catalogCacheTags.homepage, catalogCacheTags.categoryTree],
};

function subtreeIds(category: CategoryDto): string[] {
  return [category.id, ...(category.children ?? []).flatMap(subtreeIds)];
}

function bannerMeta(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

// Keep optional promotions independent of the catalog query. A failed banner
// lookup should neither suppress products nor cache the failure as empty data.
const getCachedHomeBanners = unstable_cache(
  async (categoryIds: string[]): Promise<HomeCategoryBanner[]> => {
    const banners = await prisma.banner.findMany({
      where: { type: "CATEGORY", status: "ACTIVE", categoryId: { in: categoryIds } },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      select: {
        id: true,
        categoryId: true,
        image: true,
        description: true,
        link: true,
        metadata: true,
      },
    });
    const firstByRoot = new Map<string, HomeCategoryBanner>();
    for (const banner of banners) {
      if (!banner.categoryId || firstByRoot.has(banner.categoryId)) continue;
      const meta = bannerMeta(banner.metadata);
      const readMeta = (key: string) => typeof meta[key] === "string" ? meta[key] : "";
      firstByRoot.set(banner.categoryId, {
        id: banner.id,
        categoryId: banner.categoryId,
        image: banner.image ?? "",
        label: readMeta("label"),
        heading: readMeta("heading"),
        discount: readMeta("discount"),
        description: banner.description ?? "",
        link: banner.link,
      });
    }
    return [...firstByRoot.values()];
  },
  ["home-category-banners-v1"],
  homeCacheOptions,
);

const getCachedHomeProducts = unstable_cache(
  async (
    roots: (Department & { categoryIds: string[] })[],
    productsPerCategory: number,
  ): Promise<Omit<HomeCategory, "categoryBanner">[]> => {
    const productsByRoot = await Promise.all(
      roots.map(async ({ categoryIds, ...root }) => ({
        root,
        rows: await prisma.product.findMany({
          where: { status: "ACTIVE", categoryId: { in: categoryIds } },
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          take: productsPerCategory,
          select: {
            id: true,
            productCode: true,
            slug: true,
            name: true,
            salePrice: true,
            discountPrice: true,
            images: {
              orderBy: [{ position: "asc" }, { id: "asc" }],
              take: 1,
              select: { url: true },
            },
            variants: { where: { isActive: true }, select: { stock: true } },
          },
        }),
      })),
    );

    // A product may have disappeared since the category tree was cached.
    const populated = productsByRoot.filter(({ rows }) => rows.length > 0);
    if (!populated.length) return [];

    const productIds = populated.flatMap(({ rows }) => rows.map(({ id }) => id));
    const reviews = await prisma.review.groupBy({
      by: ["productId"],
      where: { productId: { in: productIds } },
      _count: { _all: true },
      _avg: { rating: true },
    });
    const reviewsByProduct = new Map(reviews.map((row) => [row.productId, row]));

    return populated.map(({ root, rows }) => ({
      ...root,
      products: rows.map((product) => {
        const price = product.salePrice.toNumber();
        const sale = product.discountPrice?.toNumber() ?? null;
        const review = reviewsByProduct.get(product.id);
        return {
          id: product.id,
          productCode: product.productCode,
          slug: product.slug,
          name: product.name,
          price,
          discountPrice: sale !== null && sale < price ? sale : null,
          image: product.images[0]?.url ?? "",
          rating: review?._avg.rating ?? 0,
          reviewCount: review?._count._all ?? 0,
          variantCount: product.variants.length,
          inStock: product.variants.some((variant) => variant.stock > 0),
        };
      }),
    }));
  },
  ["home-category-products-v3"],
  homeCacheOptions,
);

export async function getHomeCategories(options?: {
  categoryLimit?: number;
  productsPerCategory?: number;
}): Promise<HomeCategory[]> {
  // Use the directory's ordered, active tree for both the scroller and strips.
  // Empty roots remain navigable but must not displace populated departments.
  const tree = await getActiveCategoryTree();
  const roots = tree
    .filter((category) => category.totalProductCount > 0)
    .slice(0, options?.categoryLimit ?? DEFAULT_CATEGORY_LIMIT)
    .map((category) => ({
      id: category.id,
      name: category.name,
      path: category.path,
      totalProductCount: category.totalProductCount,
      categoryIds: subtreeIds(category),
    }));
  if (!roots.length) return [];

  const [original, promotions, locale] = await Promise.all([
    getCachedHomeProducts(roots, options?.productsPerCategory ?? DEFAULT_PRODUCTS_PER_CATEGORY),
    getCachedHomeBanners(roots.map(({ id }) => id)).catch((error: unknown) => {
      console.error("Home page failed to load category banners", error);
      return [];
    }),
    getRequestLocale(),
  ]);
  const [categories, banners] = await Promise.all([
    localizeCategorySnapshots(original, locale),
    localizeBannerSnapshots(promotions, locale),
  ]);
  const byCategory = new Map(banners.map((banner) => [banner.categoryId, banner]));
  return categories.map((category) => ({
    ...category,
    categoryBanner: byCategory.get(category.id) ?? null,
  }));
}
