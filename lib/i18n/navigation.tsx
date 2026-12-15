"use client";

import NextLink from "next/link";
import { usePathname as useNextPathname, useRouter as useNextRouter } from "next/navigation";
import { forwardRef, useMemo, type ComponentProps } from "react";
import { unprefixPageHref } from "./paths";
import { getBrowserSurfaceOrigins, needsDocumentNavigation, surfaceHref } from "@/lib/security/surfaces";
import { useSurface } from "@/components/layout/SurfaceContext";

type LinkProps = ComponentProps<typeof NextLink>;
export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function SurfaceLink({ href, ...props }, ref) {
  const surface = useSurface();
  const origins = getBrowserSurfaceOrigins();
  const text = typeof href === "string" ? href : `${href.pathname ?? "/"}${href.search ?? (href.query ? `?${new URLSearchParams(Object.entries(href.query).flatMap(([key, value]) => Array.isArray(value) ? value.map(entry => [key, String(entry)]) : value == null ? [] : [[key, String(value)]]))}` : "")}${href.hash ?? ""}`;
  const pageHref = unprefixPageHref(text);
  const target = surfaceHref(pageHref, origins);
  const targetPath = pageHref.split(/[?#]/, 1)[0];
  const hard = surface === "public" || !pageHref.startsWith("/") || targetPath === "/" || /^\/(?:products|categories|brands|about|privacy-policy|return-policy|terms-and-conditions)(?:\/|$)/.test(targetPath);
  if (hard || (origins.separated && target.startsWith("http"))) {
    const { prefetch: _prefetch, replace: _replace, scroll: _scroll, shallow: _shallow, locale: _locale, onNavigate: _onNavigate, ...anchorProps } = props;
    void _prefetch; void _replace; void _scroll; void _shallow; void _locale; void _onNavigate;
    return <a ref={ref} href={target} {...anchorProps} />;
  }
  return <NextLink ref={ref} href={target} {...props} />;
});
export default Link;

export function usePathname(): string {
  return useNextPathname() ?? "/";
}

export function useRouter() {
  const router = useNextRouter();
  return useMemo(() => {
    const resolve = (href: string) => surfaceHref(unprefixPageHref(href), getBrowserSurfaceOrigins());
    return {
      ...router,
      push: (href: string, options?: Parameters<typeof router.push>[1]) => { const target = resolve(href); if (typeof window !== "undefined" && needsDocumentNavigation(window.location.href, target, getBrowserSurfaceOrigins())) window.location.assign(target); else router.push(target, options); },
      replace: (href: string, options?: Parameters<typeof router.replace>[1]) => { const target = resolve(href); if (typeof window !== "undefined" && needsDocumentNavigation(window.location.href, target, getBrowserSurfaceOrigins())) window.location.replace(target); else router.replace(target, options); },
      prefetch: (href: string, options?: Parameters<typeof router.prefetch>[1]) => { const target = resolve(href); if (typeof window === "undefined" || !needsDocumentNavigation(window.location.href, target, getBrowserSurfaceOrigins())) router.prefetch(target, options); },
    };
  }, [router]);
}
