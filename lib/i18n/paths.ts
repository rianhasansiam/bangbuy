import { isRegisteredLocale, normalizeLocale } from "./registry";

const EXCLUDED = /^\/(?:api|_next|uploads?|files|images|logo|fonts|\.well-known)(?:\/|$)|\.[^/]+$/i;

export function isLocaleExcludedPath(pathname: string): boolean {
  return EXCLUDED.test(pathname);
}

/** Match historical page prefixes without creating aliases for APIs or assets. */
export function stripLocalePrefix(pathname: string): string {
  const segment = pathname.split("/", 2)[1];
  const locale = normalizeLocale(segment);
  if (!pathname.startsWith("/") || !locale || !isRegisteredLocale(locale) || isLocaleExcludedPath(pathname)) {
    return pathname;
  }

  const barePath = pathname.slice(segment.length + 1) || "/";
  // Keep ambiguous paths intact so removing a prefix cannot change the URL's meaning.
  if (barePath.startsWith("//") || /[\t\r\n\\]|\/(?:\.|%2e){1,2}(?:\/|$)/i.test(barePath) || isLocaleExcludedPath(barePath)) {
    return pathname;
  }
  return barePath;
}

/** Redirect old first-party page links without altering the query or fragment. */
export function unprefixPageHref(href: string): string {
  if (!href.startsWith("/") || href.startsWith("//")) return href;
  const separator = href.search(/[?#]/);
  if (separator < 0) return stripLocalePrefix(href);
  return stripLocalePrefix(href.slice(0, separator)) + href.slice(separator);
}
