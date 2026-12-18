import assert from "node:assert/strict";
import test from "node:test";

import { mapApiProduct } from "../features/products/api";
import { bannerHref } from "../lib/catalog/banner-link";
import { resolveSiteUrl } from "../lib/seo/site";
import { catalogSearchQuerySchema } from "../lib/validations/catalog-discovery.validation";
import { productQuerySchema } from "../lib/validations/product.validation";

test("server and API catalog rows agree on dates, options and free offers", () => {
  const createdAt = new Date("2026-01-15T00:00:00Z");
  const row = {
    createdAt,
    stock: 1,
    price: 40,
    discountPrice: 0,
    variantCount: 1,
    variants: [{ isActive: true }, { isActive: false }],
  };
  const product = mapApiProduct(row);
  assert.deepEqual(product, mapApiProduct(JSON.parse(JSON.stringify(row))));
  assert.equal(product.createdAt, createdAt.toISOString());
  assert.equal(product.variantCount, 1);
  assert.equal(product.inStock, true);
  assert.equal(product.discountPrice, 0);
  assert.equal(mapApiProduct({ ...row, discountPrice: 50 }).discountPrice, null);
});

test("inactive and absent variants cannot make a card purchasable", () => {
  const row = { stock: 3, variants: [{ isActive: false }] };
  assert.equal(mapApiProduct(row).variantCount, 0);
  assert.equal(mapApiProduct(row).inStock, false);
  assert.equal(mapApiProduct({ stock: 1, variants: [] }).inStock, false);
  assert.equal(mapApiProduct({ stock: 0, variantCount: 2 }).inStock, false);
});

test("catalog query schemas reject text PostgreSQL cannot store", () => {
  assert.equal(catalogSearchQuerySchema.safeParse({ q: "term\0" }).success, false);
  for (const key of ["search", "categoryId", "categoryPath", "manufacturerSlug", "brandSlug"]) {
    assert.equal(productQuerySchema.safeParse({ [key]: "a\0b" }).success, false);
  }
  assert.equal(productQuerySchema.safeParse({ search: "100%_cotton" }).success, true);
});

test("banner links retain valid destinations and fall back for malformed ones", () => {
  const fallback = "/categories/tools";
  for (const value of [null, "  ", "javascript:void(0)", "//example.test", "/\\example.test"]) {
    assert.equal(bannerHref(value, fallback), fallback);
  }
  const target = "/products?categoryPath=tools%2Fpower";
  assert.equal(bannerHref(` ${target} `, fallback), target);
  assert.equal(bannerHref("https://example.test/shop", fallback), "https://example.test/shop");
});

test("canonical URLs respect configured origins and never ship loopback in production", () => {
  assert.equal(resolveSiteUrl({ NODE_ENV: "development" }), "http://localhost:3000");
  assert.equal(resolveSiteUrl({ NODE_ENV: "production", SITE_URL: "http://localhost:3000" }), "https://bangbuy.net");
  assert.equal(resolveSiteUrl({ NODE_ENV: "production", SITE_URL: "https://shop.example" }), "https://shop.example");
});
