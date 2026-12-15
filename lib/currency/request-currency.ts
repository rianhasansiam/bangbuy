import "server-only";

import { cookies } from "next/headers";

import {
  BASE_CURRENCY,
  parseCurrencyCode,
  type CurrencyContext,
} from "@/lib/currency/config";
import { loadExchangeRateQuote } from "@/lib/currency/exchange-rate.service";
import { createPricingContext } from "@/lib/currency/pricing.service";

export const CURRENCY_COOKIE_NAME = "currency";

function readCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader || cookieHeader.length > 8_192) return null;

  for (const segment of cookieHeader.split(";")) {
    const separator = segment.indexOf("=");
    if (separator < 0) continue;
    const key = segment.slice(0, separator).trim();
    if (key !== name) continue;
    const rawValue = segment.slice(separator + 1).trim();
    try {
      return decodeURIComponent(rawValue);
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * Use the saved currency preference when it has a usable quote. Requests
 * without a valid preference or quote use the BDT base currency.
 */
async function resolveRequestCurrencyContext(
  currencyCookie: string | null | undefined,
): Promise<CurrencyContext> {
  const requestedCurrency = parseCurrencyCode(currencyCookie);
  if (!requestedCurrency) return getBaseCurrencyContext();

  const quote = await loadExchangeRateQuote(requestedCurrency);

  return createPricingContext({
    currency: quote.currency,
    exchangeRate: quote.rate,
    exchangeRateTimestamp: quote.fetchedAt,
    source: quote.currency === requestedCurrency ? "cookie" : "fallback",
  });
}

/** Resolve currency in Server Components/layouts using Next 16 async APIs. */
export async function getRequestCurrencyContext(): Promise<CurrencyContext> {
  const cookieStore = await cookies();
  return resolveRequestCurrencyContext(
    cookieStore.get(CURRENCY_COOKIE_NAME)?.value,
  );
}

/** Resolve currency from the preference cookie in Route Handlers. */
export function getCurrencyContextFromRequest(
  request: Request,
): Promise<CurrencyContext> {
  return resolveRequestCurrencyContext(
    readCookieValue(request.headers.get("cookie"), CURRENCY_COOKIE_NAME),
  );
}

/** Explicit canonical context for admin/accounting workflows. */
export function getBaseCurrencyContext(): CurrencyContext {
  return createPricingContext({
    currency: BASE_CURRENCY,
    exchangeRate: "1",
    source: "fallback",
  });
}
