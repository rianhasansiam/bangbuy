import assert from "node:assert/strict";
import test from "node:test";

import {
  countProductFilters,
  parseProductsPageQuery,
  priceFilterBoundBDT,
  productsPageIndexingPolicy,
  productsPagePath,
  productsPagePathForActualPage,
  toProductQueryInput,
} from "../lib/catalog/products-page-query";
import { createPricingContext } from "../lib/currency/pricing.service";

test("legacy category links work and canonical paths take precedence", () => {
  const params = new URLSearchParams("category=Hardware");
  assert.equal(parseProductsPageQuery(params).categoryPath, "hardware");
  params.set("categoryPath", "/Tools//Kits/");
  assert.equal(parseProductsPageQuery(params).categoryPath, "tools/kits");
  assert.equal(productsPagePath(params, { categoryPath: null }), "/products");
});

test("pagination keeps filters, view and repeated tracking parameters", () => {
  const params = new URLSearchParams("stock=in-stock&view=list&ref=a&ref=b");
  const next = productsPagePath(params, { page: 2 });
  const pageTwo = new URL(next, "https://example.test").searchParams;
  assert.equal(parseProductsPageQuery(pageTwo).page, 2);
  assert.equal(productsPagePath(pageTwo, { page: 1 }), `/products?${params}`);
  assert.equal(productsPagePathForActualPage({
    stock: "in-stock", view: "list", ref: ["a", "b"], page: "999",
  }, 2), next);
  assert.equal(productsPageIndexingPolicy({ page: "2", view: "list" }).canonicalPath, "/products?page=2");
});

test("changing filters can reset page and rating without dropping a zero budget", () => {
  const params = new URLSearchParams("page=4&minRating=3&category=old");
  const href = productsPagePath(params, { page: 1, minRating: 0, categoryPath: null, maxPrice: 0 });
  assert.equal(href, "/products?maxPrice=0");
  const query = parseProductsPageQuery({ maxPrice: "0" });
  assert.equal(countProductFilters(query), 1);
  assert.equal(toProductQueryInput(query).maxPrice, 0);
});

test("malformed URL input cannot reach the catalog or currency renderer", () => {
  const query = parseProductsPageQuery({
    search: [" Test\0 ", "ignored"],
    page: "1e2",
    minPrice: "1e-320",
    maxPrice: "Infinity",
  });
  assert.equal(query.search, "Test");
  assert.equal(query.page, 1);
  assert.equal(query.minPrice, null);
  assert.equal(query.maxPrice, null);
});

test("price bounds include every price that rounds to the selected display cent", () => {
  const context = createPricingContext({ currency: "USD", exchangeRate: "0.01" });
  assert.equal(priceFilterBoundBDT("1.00", "min", null, context), 99.5);
  assert.equal(priceFilterBoundBDT("1.00", "max", null, context), 100.49);
  assert.equal(priceFilterBoundBDT("1.00", "max", 100, context), 100);
});
