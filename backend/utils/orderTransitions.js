export const ALLOWED_ADMIN_TRANSITIONS = {
  AWAITING_PAYMENT: [],
  "Order Placed": ["Packing", "Cancelled"],
  Packing: ["Shipped", "Cancelled"],
  "Partially Cancelled": ["Packing", "Shipped", "Cancelled"],
  Shipped: ["Out for delivery"],
  "Out for delivery": ["Delivered"],
  Delivered: [],
  Cancelled: [],
  PAYMENT_EXPIRED: [],
  "Return Requested": ["Return Approved", "Delivered"],
  "Return Approved": ["Returned"],
  Returned: [],
  "Stock review": ["Order Placed", "Cancelled"],
};

export function getAllowedNextStatuses(order) {
  if (!order) return [];
  if (
    order.paymentMethod === "Razorpay" &&
    !order.payment &&
    order.paymentStatus !== "PAID" &&
    order.status !== "Stock review"
  ) {
    return [];
  }
  return ALLOWED_ADMIN_TRANSITIONS[order.status] || [];
}

export function isValidTransition(order, nextStatus) {
  if (!order || !nextStatus) return false;
  if (order.status === nextStatus) return true;
  return getAllowedNextStatuses(order).includes(nextStatus);
}
