import { after, type NextRequest } from "next/server";
import { z } from "zod";

import { requireUser } from "@/lib/api/guards";
import {
  created,
  jsonError,
  tooManyRequests,
} from "@/lib/api/response";
import { rateLimitPersistent } from "@/lib/auth/rate-limit";
import { invalidateProductsById } from "@/lib/cache/catalog-invalidation";
import { revalidateCacheTags } from "@/lib/cache/revalidation";
import { placeOrder } from "@/lib/services/checkout.service";
import { sendOrderPlacedEmail } from "@/lib/services/order-email";
import { handleServiceError } from "@/lib/services/service-error";
import { checkoutSchema } from "@/lib/validations/checkout.validation";
import { getCurrencyContextFromRequest } from "@/lib/currency/request-currency";
import { publicCheckoutOrder } from "@/lib/orders/checkout-customer";

/**
 * POST /api/orders
 *
 * Logged-in users only. Thin alias over the checkout flow so there is a
 * single, safe order-creation path. All money (subtotal, discount,
 * delivery, tax, totals, promo) is recomputed server-side from the DB by
 * `checkout.service.placeOrder`; nothing in the body can shift the price.
 * Stock decrement, order-item snapshots, inventory logging, promo
 * handling, and optional cart clearing all happen inside one transaction.
 *
 * NOTE: This used to call `order.service.createOrder`, which trusted
 * client-supplied `discountAmount`/`deliveryCharge`. That price-
 * manipulation path has been removed from the HTTP surface.
 */
export async function POST(request: NextRequest) {
  const guard = await requireUser();
  if (!guard.ok) return guard.response;

  try {
    const limit = await rateLimitPersistent(
      `checkout-submit:${guard.session.user.id}`,
      6,
      5 * 60_000,
    );
    if (!limit.allowed) return tooManyRequests(limit.resetMs);
  } catch (error) {
    return handleServiceError("orders.POST.rateLimit", error);
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return jsonError(415, "Content-Type must be application/json.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "Invalid JSON payload.");
  }

  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, "Please review the highlighted fields and try again.", {
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    });
  }

  if (parsed.data.paymentMethod !== "CASH_ON_DELIVERY") {
    return jsonError(
      400,
      "Online payment must be initiated through /api/checkout.",
    );
  }

  try {
    const currencyContext = await getCurrencyContextFromRequest(request);
    const result = await placeOrder(
      guard.session.user.id,
      parsed.data,
      currencyContext,
    );
    if (!result.idempotentReplay) after(() => sendOrderPlacedEmail(result.order));
    // Order creation changes stock and (optionally) empties the cart.
    await invalidateProductsById(
      result.order.items.flatMap((item) =>
        item.productId ? [item.productId] : [],
      ),
      { reason: `order stock decrement: ${result.order.id}` },
    );
    revalidateCacheTags(["admin-orders", "promo-codes"]);
    return created(publicCheckoutOrder(result.order));
  } catch (error) {
    return handleServiceError("orders.POST", error);
  }
}
