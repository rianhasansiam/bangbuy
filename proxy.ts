import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { getCatalogRedirectByPath } from "@/lib/services/catalog-redirect.service";
import { DEFAULT_LOCALE, PATH_HEADER } from "@/lib/i18n/registry";
import { isLocaleExcludedPath, replaceLocaleHref, stripLocalePrefix } from "@/lib/i18n/paths";
import { classifySurfacePath, getSurfaceOrigins, isPublicApiAllowed, requestSurface, resolveSurfaceRequestUrl } from "@/lib/security/surfaces";
import { documentSecurityHeaders } from "@/lib/security/content-security-policy";

const MAX_CATALOG_PATH_LENGTH = 8_192;
const CATALOG_PATH_PATTERN =
  /^\/(?:products\/[a-z0-9]+(?:-[a-z0-9]+)*|brands\/[a-z0-9]+(?:-[a-z0-9]+)*|categories\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*)$/;

function isCatalogPath(pathname: string): boolean {
  return (
    pathname.length <= MAX_CATALOG_PATH_LENGTH &&
    CATALOG_PATH_PATTERN.test(pathname)
  );
}

/**
 * Normalize catalog URLs and resolve persisted slug history before React can
 * start streaming. This guarantees a real permanent HTTP redirect rather
 * than a 200 response containing a client-side meta refresh.
 */
export async function proxy(request: NextRequest) {
  const incomingPath = request.nextUrl.pathname;
  const origins = getSurfaceOrigins();
  const externalUrl = resolveSurfaceRequestUrl(request);
  const surface = externalUrl ? requestSurface(externalUrl) : "unknown";
  const secure = (response: NextResponse) => {
    for (const [key, value] of Object.entries(documentSecurityHeaders(surface === "public" ? "public" : "private"))) response.headers.set(key, value);
    return response;
  };
  if (surface === "unknown") return secure(new NextResponse("Unrecognized host", { status: 421 }));
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-bangbuy-surface", surface);
  if (surface === "public") {
    // Even deliberately supplied legacy credentials cannot authenticate a public
    // read handler. Do not trust request-supplied surface or forwarding headers.
    const publicCookies = (request.headers.get("cookie") ?? "").split(";").map(value => value.trim()).filter(value => value.startsWith("currency="));
    if (publicCookies.length) requestHeaders.set("cookie", publicCookies.join("; ")); else requestHeaders.delete("cookie");
    requestHeaders.delete("authorization");
    if (incomingPath.startsWith("/api/") && !isPublicApiAllowed(incomingPath, request.method)) return secure(new NextResponse("Private commerce endpoint", { status: 404 }));
    if (!isLocaleExcludedPath(incomingPath) && classifySurfacePath(incomingPath) === "private") {
      const destination = new URL(externalUrl!); const commerce = new URL(origins.commerce!); destination.protocol = commerce.protocol; destination.hostname = commerce.hostname; destination.port = commerce.port;
      return secure(NextResponse.redirect(destination, 307));
    }
  }
  if (surface === "private" && incomingPath.startsWith("/api/") && origins.separated) {
    const origin = request.headers.get("origin");
    const providerCallback = /^\/api\/payments\/(?:sslcommerz\/(?:success|fail|cancel|ipn)|airwallex\/webhook)$/.test(incomingPath);
    if (!providerCallback && origin && origin !== origins.commerce) return secure(new NextResponse("Cross-origin private API access is not allowed", { status: 403 }));
  }
  if (isLocaleExcludedPath(incomingPath)) return secure(NextResponse.next({ request: { headers: requestHeaders } }));
  const pathname = stripLocalePrefix(incomingPath);
  // A locale must never turn an API, upload, callback or static asset into a page.
  if (isLocaleExcludedPath(pathname)) return secure(NextResponse.next({ request: { headers: requestHeaders } }));
  const canonicalPath = replaceLocaleHref(incomingPath, DEFAULT_LOCALE);
  if (incomingPath !== canonicalPath) {
    const destination = new URL(externalUrl!);
    destination.pathname = canonicalPath;
    const response = NextResponse.redirect(destination, 308);
    // Commerce URLs may carry private query parameters.
    response.headers.set("Cache-Control", "private, no-store");
    return secure(response);
  }

  const renderPage = () => {
    // Overwrite any client-supplied page path with the routed path.
    requestHeaders.set(PATH_HEADER, pathname);
    const destination = new URL(request.url);
    destination.pathname = pathname;
    return secure(NextResponse.rewrite(destination, { request: { headers: requestHeaders } }));
  };
  const normalizedPathname = pathname.toLowerCase();

  // Slugs written by catalog mutations are lowercase ASCII with single
  // hyphens. Skip malformed paths before consulting the shared redirect map.
  if (!isCatalogPath(normalizedPathname)) return renderPage();

  const entityType = normalizedPathname.startsWith("/products/")
    ? "PRODUCT"
    : normalizedPathname.startsWith("/brands/")
      ? "BRAND"
      : "CATEGORY";

  try {
    const redirect = await getCatalogRedirectByPath(
      normalizedPathname,
      entityType,
    );
    if (redirect) {
      const destination = new URL(externalUrl!);
      destination.pathname = replaceLocaleHref(redirect.destinationPath, DEFAULT_LOCALE);
      return secure(NextResponse.redirect(destination, 308));
    }
  } catch (error) {
    // Redirect history is an enhancement around otherwise functional pages.
    // Fail open so cached canonical catalog pages remain available during a
    // transient database or cache failure.
    console.error("Catalog redirect lookup failed.", error);
  }

  if (pathname === normalizedPathname) return renderPage();

  const destination = new URL(externalUrl!);
  destination.pathname = replaceLocaleHref(normalizedPathname, DEFAULT_LOCALE);
  return secure(NextResponse.redirect(destination, 308));
}

export const config = {
  matcher: ["/:path*"],
};
