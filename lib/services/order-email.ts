import "server-only";

import { Buffer } from "node:buffer";
import type { Order, OrderItem } from "@/app/generated/prisma/client";
import { PAYMENT_STATUS_META, paymentMethodLabel } from "@/features/orders/payment";
import { formatVariantAttributes } from "@/lib/catalog/variant-options";
import { BASE_CURRENCY, parseCurrencyCode } from "@/lib/currency/config";
import { formatMoney } from "@/lib/currency/format-money";
import { ORDER_STATUS_META } from "@/lib/orders/status";
import { sendEmailJs } from "@/lib/services/emailjs";

const placedAt = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

// EmailJS caps dynamic variables at 50 KB. Leave room for serialization overhead.
const MAX_TEMPLATE_BYTES = 48_000;

type OrderAmount = Order["totalAmount"] | number;
type OrderEmailItem = Pick<OrderItem, "productName" | "variantName" | "variantAttributes" | "color" | "size" | "quantity"> & {
  unitPrice: OrderAmount;
  totalPrice: OrderAmount;
};
type OrderEmailSnapshot = Pick<Order,
  "orderNumber" | "createdAt" | "currency" | "status" | "paymentMethod" | "paymentStatus" |
  "customerName" | "customerEmail" | "customerPhone" | "customerAddress" | "customerArea" |
  "customerCity" | "customerPostalCode"
> & Record<"subtotal" | "deliveryCharge" | "discountAmount" | "taxAmount" | "totalAmount", OrderAmount> & {
  items: OrderEmailItem[];
};

type ItemParams = {
  item_name: string;
  item_variant: string;
  item_quantity: number;
  item_unit_price: string;
  item_total: string;
};

/** Build the store notification from the committed order and its settlement amounts. */
export function sendOrderPlacedEmail(order: OrderEmailSnapshot): Promise<void> {
  return sendEmailJs("order", () => {
    const currency = parseCurrencyCode(order.currency) ?? BASE_CURRENCY;
    const money = (amount: OrderAmount) => formatMoney(amount, currency, { currencyDisplay: "code" });
    const items: ItemParams[] = [];
    const params = {
      order_number: order.orderNumber,
      placed_at: `${placedAt.format(order.createdAt)} Dhaka time`,
      order_status: ORDER_STATUS_META[order.status].label,
      customer_name: order.customerName,
      customer_email: order.customerEmail ?? "",
      customer_phone: order.customerPhone,
      shipping_summary: [order.customerAddress, order.customerArea, order.customerCity, order.customerPostalCode]
        .filter(Boolean)
        .join(", "),
      payment_method: paymentMethodLabel(order.paymentMethod),
      payment_status: PAYMENT_STATUS_META[order.paymentStatus].label,
      subtotal: money(order.subtotal),
      shipping_cost: money(order.deliveryCharge),
      discount: money(order.discountAmount),
      tax: Number(order.taxAmount) > 0 ? money(order.taxAmount) : "",
      total: money(order.totalAmount),
      items,
      omitted_item_count: order.items.length,
    };

    let remainingBytes = MAX_TEMPLATE_BYTES - Buffer.byteLength(JSON.stringify(params));
    for (const item of order.items) {
      const row = {
        item_name: item.productName,
        item_variant: formatVariantAttributes(item.variantAttributes) ??
          (item.variantName || [item.color, item.size].filter(Boolean).join(" · ")),
        item_quantity: item.quantity,
        item_unit_price: money(item.unitPrice),
        item_total: money(item.totalPrice),
      };
      remainingBytes -= Buffer.byteLength(JSON.stringify(row)) + 1;
      if (remainingBytes < 0) break;
      items.push(row);
    }
    params.omitted_item_count -= items.length;
    return params;
  });
}
