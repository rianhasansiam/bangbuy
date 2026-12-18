"use client";

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, useSyncExternalStore } from "react";

import { useInterfaceTranslations } from "@/components/i18n/translate";
import CatalogImage from "@/components/ui/CatalogImage";
import { resolveBannerBackground } from "@/components/ui/tailwind-palette";
import { bannerHref } from "@/lib/catalog/banner-link";
import Link from "@/lib/i18n/navigation";

const AUTO_ROTATE_INTERVAL_MS = 3_000;
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeToMotionPreference(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/**
 * Home page hero carousel.
 *
 * Slides are managed from the admin "Banners" page (CAROUSEL type in the
 * unified `Banner` model) and passed in from the server component. Each
 * slide paints its background either as a gradient (bgFrom/bgVia/bgTo)
 * or a single solid color (bgColor), selected by `bgType`.
 *
 * Colors are stored as hex values (chosen with the admin color picker) and
 * applied via inline `style`. Older rows that still hold Tailwind class
 * strings are resolved to hex by `resolveBannerBackground`, so existing
 * slides keep rendering.
 */
export type CarouselSlide = {
  id: string;
  image: string;
  title: string;
  subtitle: string;
  description: string;
  badge: string;
  bgType: "gradient" | "solid";
  bgFrom: string | null;
  bgVia: string | null;
  bgTo: string | null;
  bgColor: string | null;
  link: string | null;
};

/** Build the hero panel background as a CSS value (hex gradient or solid). */
function heroBackground(slide: CarouselSlide): string {
  return resolveBannerBackground({
    bgType: slide.bgType,
    bgColor: slide.bgColor,
    bgFrom: slide.bgFrom,
    bgVia: slide.bgVia,
    bgTo: slide.bgTo,
  });
}

export default function CarouselBanner({ slides }: { slides: CarouselSlide[] }) {
  const i18n = useInterfaceTranslations("InterfaceComponentsCarouselBanner");
  const navigation = useTranslations("Navigation");
  const [activeIndex, setActiveIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [play, setPlay] = useState<boolean | null>(null);
  const reducedMotion = useSyncExternalStore(
    subscribeToMotionPreference,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => true,
  );
  const playing = play ?? !reducedMotion;

  useEffect(() => {
    if (slides.length <= 1 || !playing || hovered) return;

    const intervalId = window.setInterval(() => {
      setActiveIndex((index) => index >= slides.length - 1 ? 0 : index + 1);
    }, AUTO_ROTATE_INTERVAL_MS);

    return () => window.clearInterval(intervalId);
  }, [slides.length, playing, hovered]);

  if (slides.length === 0) return null;

  // Slides can change between renders (admin edits + revalidation), so
  // clamp at render time to stay in range without an extra state sync.
  const safeIndex = Math.min(activeIndex, slides.length - 1);
  const activeDeal = slides[safeIndex];
  const shopHref = bannerHref(activeDeal.link, "/products");

  function step(direction: -1 | 1) {
    setPlay(false);
    setActiveIndex((safeIndex + direction + slides.length) % slides.length);
  }

  return (
    <div className="space-y-5">
      {/* Hero Banner */}
      <div
        className="relative overflow-hidden rounded-2xl motion-safe:transition-all motion-safe:duration-700"
        style={{ background: heroBackground(activeDeal) }}
      >
        {/* Background Effects */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 start-0 w-72 h-72 bg-white rounded-full -translate-x-1/2 -translate-y-1/2" />
          <div className="absolute bottom-0 end-0 w-96 h-96 bg-white rounded-full translate-x-1/3 translate-y-1/3" />
          <div className="absolute top-1/2 left-1/2 w-48 h-48 bg-white rounded-full -translate-x-1/2 -translate-y-1/2" />
        </div>

        <div
          className={`relative z-10 flex min-h-[30vh] flex-row items-center justify-between gap-3 px-4 pt-4 sm:gap-6 sm:px-8 sm:pt-6 md:min-h-0 md:px-10 md:py-12 ${slides.length > 1 ? "pb-12" : "pb-4 sm:pb-6"}`}
          onPointerEnter={(event) => setHovered(event.pointerType === "mouse")}
          onPointerLeave={() => setHovered(false)}
          onFocus={() => setPlay(false)}
          aria-live={playing ? "off" : "polite"}
        >
          {/* Text Content */}
          <div
            key={activeDeal.id}
            className="min-w-0 flex-1 max-w-lg text-start text-white motion-safe:animate-in fade-in slide-in-from-start-5 duration-700"
          >
            {activeDeal.badge && (
              <span className="mb-2 inline-block max-w-full truncate rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-medium backdrop-blur-sm sm:px-3 sm:py-1 sm:text-xs md:mb-3">
                🎉 {activeDeal.badge}
              </span>
            )}

            <h2 className="mb-2 text-xl font-black leading-tight [overflow-wrap:anywhere] sm:text-3xl md:mb-3 md:text-4xl lg:text-5xl">
              {activeDeal.title}
              <br />
              <span className="text-brand-gold">{activeDeal.subtitle}</span>
            </h2>

            <p className="mb-3 line-clamp-2 max-w-md text-[11px] leading-snug text-white/80 [overflow-wrap:anywhere] sm:line-clamp-3 sm:text-sm md:mb-5 md:line-clamp-none md:text-base">
              {activeDeal.description}
            </p>

            <div className="flex flex-wrap justify-start gap-2 md:gap-3">
              <Link
                href={shopHref}
                className="rounded-full bg-brand-red px-3 py-1.5 text-[11px] font-bold text-brand-white shadow-lg transition-all duration-300 hover:-translate-y-0.5 hover:bg-brand-red-hover hover:shadow-xl sm:px-4 sm:py-2 sm:text-xs md:px-6 md:py-2.5 md:text-sm"
              >
                {i18n("Shop Now")}
              </Link>

              {shopHref !== "/products" && (
                <Link
                  href="/products"
                  className="rounded-full border border-white/50 px-3 py-1.5 text-[11px] font-semibold text-white transition-all duration-300 hover:bg-white/10 sm:px-4 sm:py-2 sm:text-xs md:border-2 md:px-6 md:py-2.5 md:text-sm"
                >
                  {navigation("allProducts")}
                </Link>
              )}
            </div>
          </div>

          {/* Hero Image */}
          <div
            key={`${activeDeal.id}-image`}
            className="relative size-20 shrink-0 motion-safe:animate-in fade-in zoom-in-95 duration-700 min-[360px]:size-24 sm:size-36 md:size-64 lg:size-72"
          >
            <CatalogImage
              src={activeDeal.image}
              alt=""
              fill
              className="rounded-full border-2 border-white/30 object-cover shadow-2xl md:border-4"
              sizes="(max-width: 359px) 80px, (max-width: 640px) 96px, (max-width: 768px) 144px, (max-width: 1024px) 256px, 288px"
              preload={safeIndex === 0}
            />

            <div aria-hidden="true" className="absolute -end-1 -top-1 max-w-full truncate rounded-full bg-brand-red px-2 py-1 text-[9px] font-black text-brand-white shadow-lg sm:text-[10px] md:-end-2 md:-top-2 md:px-3 md:py-1.5 md:text-sm">
              {activeDeal.title}
            </div>
          </div>
        </div>
        {slides.length > 1 && (
          <div className="absolute bottom-2 end-3 z-20 flex items-center rounded-full bg-black/45 px-1 text-white sm:end-6">
            <button
              type="button"
              className="grid size-9 place-items-center rounded-full hover:bg-white/20"
              aria-label={i18n("Previous")}
              onClick={() => step(-1)}
            >
              <ChevronLeft className="size-4 rtl:rotate-180" />
            </button>
            <span className="min-w-9 text-center text-xs tabular-nums">
              {safeIndex + 1} / {slides.length}
            </span>
            <button
              type="button"
              className="grid size-9 place-items-center rounded-full hover:bg-white/20"
              aria-label={i18n("Next")}
              onClick={() => step(1)}
            >
              <ChevronRight className="size-4 rtl:rotate-180" />
            </button>
            <button
              type="button"
              className="grid size-9 place-items-center rounded-full hover:bg-white/20"
              aria-label={playing ? i18n("Pause slideshow") : i18n("Play slideshow")}
              onClick={() => setPlay(!playing)}
            >
              {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
