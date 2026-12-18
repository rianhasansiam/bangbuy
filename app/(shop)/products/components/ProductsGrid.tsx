"use client";

import { Heart, ListFilter, PackageX, ShoppingCart, Star } from "lucide-react";

import CurrencyAmount from "@/components/currency/CurrencyAmount";
import { useInterfaceTranslations } from "@/components/i18n/translate";
import ProductCard from "@/components/product/ProductCard";
import CatalogImage from "@/components/ui/CatalogImage";
import type { Product } from "@/features/products/api";
import Link from "@/lib/i18n/navigation";
import { navigateShoppingHandoff } from "@/lib/security/shopping-handoff";

type ViewMode = "grid" | "list";

type Props = {
  products: Product[];
  viewMode: ViewMode;
  onClearFilters?: () => void;
  wide?: boolean;
};

export default function ProductsGrid({
  products,
  viewMode,
  onClearFilters,
  wide,
}: Props) {
  const i18n = useInterfaceTranslations("InterfaceProductsComponentsProductsGrid");
  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-brand-border bg-white px-6 py-16 text-center shadow-sm">
        <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-brand-light-bg">
          <PackageX className="h-10 w-10 text-brand-text-muted" />
        </div>
        <h2 className="mb-1 text-lg font-bold text-gray-900">
          {i18n("No products found")}
        </h2>
        {onClearFilters && (
          <>
            <p className="mb-5 max-w-md text-sm text-gray-500">
              {i18n("Try adjusting your filters to find what you're looking for.")}
            </p>
            <button
              type="button"
              onClick={onClearFilters}
              className="rounded-full bg-brand-red px-5 py-2 text-sm font-semibold text-brand-white transition hover:-translate-y-0.5 hover:bg-brand-red-hover hover:shadow-lg"
            >
              {i18n("Clear all filters")}
            </button>
          </>
        )}
      </div>
    );
  }

  const list = viewMode === "list";
  const gridColumns = wide ? "lg:grid-cols-4 xl:grid-cols-5" : "lg:grid-cols-3 xl:grid-cols-4";
  return (
    <div className={list ? "space-y-3" : `grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-4 ${gridColumns}`}>
      {products.map((product, index) => (
        <div
          key={product.id}
          className="min-w-0 motion-safe:animate-in fade-in slide-in-from-bottom-2 duration-500"
          style={{
            animationDelay: `${Math.min(index * 40, 400)}ms`,
            animationFillMode: "backwards",
          }}
        >
          {list ? (
            <ListItem product={product} eagerImage={index < 2} />
          ) : (
            <ProductCard
              id={product.id}
              productCode={product.productCode}
              slug={product.slug}
              name={product.name}
              nameLocale={product.fieldLocales?.name}
              price={product.discountPrice ?? product.price}
              originalPrice={product.discountPrice != null ? product.price : undefined}
              image={product.image}
              eagerImage={index < 4}
              rating={product.rating}
              reviewCount={product.reviewCount}
              badge={product.badge ?? undefined}
              variantCount={product.variantCount}
              inStock={product.inStock}
            />
          )}
        </div>
      ))}
    </div>
  );
}

function ListItem({ product, eagerImage }: { product: Product; eagerImage: boolean }) {
  const i18n = useInterfaceTranslations("InterfaceProductsComponentsProductsGrid");
  const productHref = `/products/${product.slug || product.id}`;
  const finalPrice = product.discountPrice ?? product.price;
  const hasDiscount = finalPrice < product.price;
  const discount = hasDiscount
    ? Math.round(((product.price - finalPrice) / product.price) * 100)
    : 0;
  const actionClassName = "inline-flex items-center gap-1.5 rounded-full bg-brand-red px-3 py-2 text-xs font-semibold text-brand-white shadow-sm transition hover:bg-brand-red-hover hover:shadow-md";

  return (
    <div className="group flex gap-3 overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm transition-all duration-300 hover:border-brand-red hover:shadow-md sm:gap-4">
      <Link
        href={productHref}
        className="relative aspect-square w-28 shrink-0 self-center overflow-hidden bg-gray-50 sm:w-40 md:w-48"
      >
        <CatalogImage
          src={product.image}
          alt={product.name}
          loading={eagerImage ? "eager" : "lazy"}
          fill
          sizes="(max-width: 640px) 112px, (max-width: 768px) 160px, 192px"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {product.badge ? (
          <span className="absolute start-2 top-2 max-w-[calc(100%-1rem)] truncate rounded-full bg-brand-red px-2 py-0.5 text-[10px] font-semibold text-brand-white">
            {product.badge}
          </span>
        ) : (
          discount > 0 && (
            <span className="absolute start-2 top-2 max-w-[calc(100%-1rem)] truncate rounded-full bg-brand-red px-2 py-0.5 text-[10px] font-semibold text-brand-white">
              -{discount}%
            </span>
          )
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col py-2 pe-3 sm:py-3 sm:pe-4">
        <div className="mb-1 flex items-start justify-between gap-2">
          <Link href={productHref} className="min-w-0">
            <h2 lang={product.fieldLocales?.name} className="line-clamp-2 text-sm font-semibold leading-snug text-gray-900 transition [overflow-wrap:anywhere] hover:text-brand-red sm:text-base">
              {product.name}
            </h2>
          </Link>
          <button
            type="button"
            aria-label={i18n("Add to wishlist")}
            onClick={() => navigateShoppingHandoff({ action: "wishlist", productId: product.id, quantity: 1 })}
            className="shrink-0 rounded-full p-1.5 transition hover:bg-brand-light-bg"
          >
            <Heart className="h-4 w-4 text-gray-500 transition-colors hover:text-brand-red" />
          </button>
        </div>

        <div className="mb-1 flex items-center gap-1">
          {Array.from({ length: 5 }).map((_, i) => (
            <Star
              key={i}
              className={`h-3 w-3 ${
                i < Math.round(product.rating)
                  ? "fill-brand-gold text-brand-gold"
                  : "text-gray-200"
              }`}
            />
          ))}
          <span className="ms-0.5 text-[11px] text-gray-500">
            ({product.reviewCount})
          </span>
        </div>

        {product.description && (
          <p lang={product.fieldLocales?.description} className="mb-2 hidden text-xs text-gray-600 [overflow-wrap:anywhere] md:line-clamp-2">
            {product.description}
          </p>
        )}

        <div className="mt-auto flex flex-wrap items-end justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-1.5">
            <CurrencyAmount
              amountBDT={finalPrice}
              className="max-w-full text-base font-bold text-brand-red [overflow-wrap:anywhere] sm:text-lg"
            />
            {hasDiscount && (
              <>
                <CurrencyAmount
                  amountBDT={product.price}
                  className="max-w-full text-xs text-gray-400 line-through [overflow-wrap:anywhere]"
                />
                {discount > 0 && (
                  <span className="text-[10px] font-bold text-brand-red sm:text-xs">
                    {discount}{i18n("% off")}
                  </span>
                )}
              </>
            )}
          </div>
          {!product.inStock ? (
            <span className="rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-600">
              {i18n("Out of Stock")}
            </span>
          ) : product.variantCount > 1 ? (
            <Link href={productHref} className={actionClassName} aria-label={i18n("Select product options")}>
              <ListFilter className="h-3.5 w-3.5" />
              {i18n("Options")}
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => navigateShoppingHandoff({ action: "cart", productId: product.id, quantity: 1 })}
              className={actionClassName}
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              {i18n("Add to Cart")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
