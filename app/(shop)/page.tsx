import type { Metadata } from "next";

import { getInterfaceTranslations } from "@/components/i18n/server";
import { buildLocalizedMetadata } from "@/lib/seo/localized-metadata";
import { siteConfig } from "@/lib/seo/site";
import { getActiveCarouselBanners } from "@/lib/services/banner.service";
import { getHomeCategories } from "@/lib/services/home-categories.service";
import { getPublicCategoryTree } from "@/lib/services/public-catalog-cache.service";

import CarouselBanner, { type CarouselSlide } from "./components/CarouselBanner";
import Categories from "./components/Categories";
import CategoryScroller from "./components/CategoryScroller";

export const revalidate = 600;

const HOME_TITLE = "Shop Industrial Automation, Electronics & More Online";

export async function generateMetadata(): Promise<Metadata> {
  return buildLocalizedMetadata({
    title: HOME_TITLE,
    description: siteConfig.description,
    path: "/",
    keywords: [
      "online shopping",
      "ecommerce store",
      "shop electronics",
      "fashion online",
      ...siteConfig.keywords,
    ],
  }, "InterfacePage");
}

export default async function Home() {
  const [categories, carouselBanners, categoryTree, i18n] = await Promise.all([
    getHomeCategories().catch((error: unknown) => {
      console.error("Home page failed to load products", error);
      return null;
    }),
    getActiveCarouselBanners().catch((error: unknown) => {
      console.error("Home page failed to load the carousel", error);
      return [];
    }),
    getPublicCategoryTree().catch((error: unknown) => {
      console.error("Home page failed to load the category tree", error);
      return [];
    }),
    getInterfaceTranslations("InterfacePage"),
  ]);

  const slides: CarouselSlide[] = carouselBanners.map((banner) => ({
    id: banner.id,
    image: banner.image,
    title: banner.title,
    subtitle: banner.subtitle,
    description: banner.description,
    badge: banner.badge,
    bgType: banner.bgType,
    bgFrom: banner.bgFrom,
    bgVia: banner.bgVia,
    bgTo: banner.bgTo,
    bgColor: banner.bgColor,
    link: banner.link,
  }));

  return (
    <main className="pt-4">
      <h1 className="sr-only">{i18n(HOME_TITLE)}</h1>
      {slides.length > 0 && (
        <div className="mx-auto max-w-7xl px-3 pb-4 sm:px-4 lg:px-6">
          <CarouselBanner slides={slides} />
        </div>
      )}
      {categoryTree.length > 0 && (
        <div className="mx-auto max-w-7xl px-3 pb-8 sm:px-4 lg:px-6">
          <CategoryScroller categories={categoryTree} />
        </div>
      )}
      <div className="mx-auto max-w-7xl px-3 pb-10 sm:px-4 lg:px-6">
        <Categories initialCategories={categories} />
      </div>
    </main>
  );
}
