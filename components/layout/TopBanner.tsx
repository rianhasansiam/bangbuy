import { bannerHref } from "@/lib/catalog/banner-link";
import { getActiveTopBanners } from "@/lib/services/banner.service";

import TopBannerClient, {
  type TopBannerSlide,
} from "./TopBannerClient";

/**
 * Site-wide promotional strip. Server component: it reads the active
 * TOP banners (managed from the admin "Banners" page, stored in the
 * unified `Banner` model) and hands them to the client renderer that
 * owns the rotation / dismiss interactions.
 *
 * When no active TOP banner exists the client renders nothing, so the
 * strip simply disappears instead of showing placeholder copy.
 */
const TopBanner = async () => {
  const banners = await getActiveTopBanners().catch((error: unknown) => {
    console.error("Failed to load the promotional strip", error);
    return [];
  });

  const slides: TopBannerSlide[] = banners.map((banner) => ({
    id: banner.id,
    icon: banner.icon,
    badge: banner.badge,
    discount: banner.discount,
    description: banner.description,
    tag: banner.tag,
    tagIcon: banner.tagIcon,
    link: bannerHref(banner.link, "/products"),
  }));

  if (slides.length === 0) return null;

  return <TopBannerClient slides={slides} />;
};

export default TopBanner;
