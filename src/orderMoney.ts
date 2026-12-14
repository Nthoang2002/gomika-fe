import type { OrderStatus, PaymentStatus } from "./types";

type MoneyOrder = { status: OrderStatus; paymentStatus: PaymentStatus; total: number; paidAmount: number };

/**
 * Orders the customer no longer has to pay for: cancelled, or the goods are coming back /
 * came back (chuyển hoàn, đã hoàn). Money already collected on them is a refund to make,
 * not a receivable (BUG-FIN-01). Same rule as the backend's public order lookup.
 */
export const closedWithoutSale = (order: { status: OrderStatus }) =>
  order.status === "CANCELLED" || order.status === "RETURNING" || order.status === "RETURNED";

/** Whether the customer still owes money on this order. */
export const expectsPayment = (order: MoneyOrder) => !closedWithoutSale(order) && order.paymentStatus !== "REFUNDED";

/** What the customer still owes (phải thu): 0 on orders closed without a sale. */
export const amountOwed = (order: MoneyOrder) => (expectsPayment(order) ? Math.max(0, order.total - order.paidAmount) : 0);

/** Not fully paid yet, on an order that still expects payment (chờ thanh toán). */
export const awaitingPayment = (order: MoneyOrder) => expectsPayment(order) && order.paymentStatus !== "PAID" && amountOwed(order) > 0;
