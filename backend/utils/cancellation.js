export const CANCELLABLE_STATUSES = [
  "AWAITING_PAYMENT",
  "Order Placed",
  "Packing",
  "Partially Cancelled",
];

const keyOf = (id, size) => `${String(id)}::${String(size || "")}`;

export function wasStockDeducted(order) {
  if (typeof order?.stockReserved === "boolean" && order.stockReserved) return true;
  if (typeof order?.stockDeducted === "boolean") return order.stockDeducted;
  if (order?.paymentMethod === "COD") return true;
  return Boolean(order?.payment && order?.status !== "Stock review");
}

export function computeCancellationPlan(order, requestedItems) {
  if (!order) {
    throw Object.assign(new Error("Order not found"), { statusCode: 404 });
  }
  if (!CANCELLABLE_STATUSES.includes(order.status)) {
    throw Object.assign(
      new Error(`Order cannot be cancelled once it is ${order.status}`),
      { statusCode: 400 },
    );
  }

  const items = Array.isArray(order.items) ? order.items : [];
  const activeByKey = new Map();

  for (const item of items) {
    const remaining =
      Number(item.quantity || 0) - Number(item.cancelledQuantity || 0);
    if (remaining > 0) {
      activeByKey.set(keyOf(item._id, item.size), { item, remaining });
    }
  }

  if (activeByKey.size === 0) {
    throw Object.assign(new Error("No active items left to cancel"), {
      statusCode: 400,
    });
  }

  const cancelMap = new Map();

  if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
    for (const [k, entry] of activeByKey.entries()) {
      cancelMap.set(k, entry.remaining);
    }
  } else {
    for (const reqLine of requestedItems) {
      const qty = Number(reqLine?.quantity);
      const k = keyOf(reqLine?._id, reqLine?.size);
      if (!Number.isSafeInteger(qty) || qty < 1) {
        throw Object.assign(new Error("Invalid cancellation quantity"), {
          statusCode: 400,
        });
      }
      if (cancelMap.has(k)) {
        throw Object.assign(new Error("Duplicate item in cancellation request"), {
          statusCode: 400,
        });
      }
      const entry = activeByKey.get(k);
      if (!entry || qty > entry.remaining) {
        throw Object.assign(
          new Error("Requested quantity exceeds remaining active items"),
          { statusCode: 400 },
        );
      }
      cancelMap.set(k, qty);
    }
  }

  let cancelledSubtotalPaise = 0;
  let totalRemainingAfter = 0;
  const cancelledLines = [];

  const nextItems = items.map((item) => {
    const k = keyOf(item._id, item.size);
    const cancelQty = cancelMap.get(k) || 0;
    const prevCancelled = Number(item.cancelledQuantity || 0);
    const nextCancelled = prevCancelled + cancelQty;
    const remainingAfter = Number(item.quantity || 0) - nextCancelled;
    totalRemainingAfter += Math.max(0, remainingAfter);

    if (cancelQty > 0) {
      cancelledSubtotalPaise += Math.round(Number(item.price || 0) * 100) * cancelQty;
      cancelledLines.push({
        _id: String(item._id),
        name: item.name,
        size: item.size,
        quantity: cancelQty,
        price: Number(item.price || 0),
      });
    }

    return {
      ...item,
      cancelledQuantity: nextCancelled,
    };
  });

  const isFull = totalRemainingAfter === 0;
  const nextStatus = isFull ? "Cancelled" : "Partially Cancelled";

  let refundAmount = 0;
  if (order.payment) {
    const remainingRefundablePaise = Math.max(
      0,
      Math.round(Number(order.amount || 0) * 100) -
        Math.round(Number(order.refundedAmount || 0) * 100),
    );
    const refundPaise = isFull
      ? remainingRefundablePaise
      : Math.min(remainingRefundablePaise, cancelledSubtotalPaise);
    refundAmount = refundPaise / 100;
  }

  return {
    isFull,
    nextStatus,
    nextItems,
    cancelledLines,
    refundAmount,
    shouldRestoreStock: wasStockDeducted(order),
  };
}
