export const RETURN_STATUSES = [
  "Requested",
  "Approved",
  "Pickup Scheduled",
  "Picked Up",
  "Received",
  "Quality Check",
  "Completed",
];

export const ALL_RETURN_STATUSES = [...RETURN_STATUSES, "Rejected"];

export const EXCHANGE_STATUSES = [
  "Requested",
  "Approved",
  "Pickup Scheduled",
  "Received",
  "Quality Check",
  "Replacement Shipped",
  "Delivered",
];

export const ALL_EXCHANGE_STATUSES = [
  ...EXCHANGE_STATUSES,
  "Rejected",
  "Cancelled",
];

const keyOf = (id, size) => `${String(id)}::${String(size || "")}`;

export function getDeliveryTimestamp(order) {
  if (order?.deliveredAt) return Number(order.deliveredAt);
  if (order?.updatedAt) return new Date(order.updatedAt).getTime();
  return Number(order?.date || 0);
}

export function isWithinWindow(order, windowDays, now = Date.now()) {
  const days = Number(windowDays);
  if (!Number.isFinite(days) || days <= 0) return false;
  const deliveredAt = getDeliveryTimestamp(order);
  if (!deliveredAt) return false;
  return now - deliveredAt <= days * 24 * 60 * 60 * 1000;
}

export function getCommittedAfterSalesMap(order) {
  const map = new Map();
  const add = (id, size, qty) => {
    const k = keyOf(id, size);
    map.set(k, (map.get(k) || 0) + Number(qty || 0));
  };

  for (const item of order?.items || []) {
    if (item.cancelledQuantity > 0) add(item._id, item.size, item.cancelledQuantity);
  }
  for (const ret of order?.returns || []) {
    if (ret.status === "Rejected") continue;
    for (const item of ret.items || []) add(item._id, item.size, item.quantity);
  }
  for (const ex of order?.exchanges || []) {
    if (["Rejected", "Cancelled"].includes(ex.status)) continue;
    if (ex.originalItem) {
      add(ex.originalItem._id, ex.originalItem.size, ex.originalItem.quantity);
    }
  }
  return map;
}

export function validateReturnRequest(
  order,
  requestedItems,
  windowDays = 7,
  now = Date.now(),
) {
  if (!order) {
    throw Object.assign(new Error("Order not found"), { statusCode: 404 });
  }
  if (!["Delivered", "Return Requested"].includes(order.status)) {
    throw Object.assign(
      new Error("Only delivered orders are eligible for return"),
      { statusCode: 400 },
    );
  }
  if (!isWithinWindow(order, windowDays, now)) {
    throw Object.assign(
      new Error(`Return window of ${windowDays} days has expired`),
      { statusCode: 400 },
    );
  }
  if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
    throw Object.assign(new Error("Select at least one item to return"), {
      statusCode: 400,
    });
  }

  const committed = getCommittedAfterSalesMap(order);
  const itemMap = new Map(
    (order.items || []).map((i) => [keyOf(i._id, i.size), i]),
  );
  const seen = new Set();
  const validated = [];
  let totalAmountPaise = 0;

  for (const req of requestedItems) {
    const k = keyOf(req?._id, req?.size);
    if (seen.has(k)) {
      throw Object.assign(new Error("Duplicate item in return request"), {
        statusCode: 400,
      });
    }
    seen.add(k);

    const orig = itemMap.get(k);
    const qty = Number(req?.quantity);
    if (!orig || !Number.isSafeInteger(qty) || qty < 1) {
      throw Object.assign(new Error("Invalid return item or quantity"), {
        statusCode: 400,
      });
    }
    const available = Number(orig.quantity || 0) - (committed.get(k) || 0);
    if (qty > available) {
      throw Object.assign(
        new Error(
          `Return quantity for ${orig.name} (${orig.size}) exceeds eligible quantity (${available})`,
        ),
        { statusCode: 400 },
      );
    }

    totalAmountPaise += Math.round(Number(orig.price || 0) * 100) * qty;
    validated.push({
      _id: String(orig._id),
      name: orig.name,
      size: orig.size,
      quantity: qty,
      price: Number(orig.price || 0),
    });
  }

  return {
    items: validated,
    refundEstimate: totalAmountPaise / 100,
  };
}

export function validateExchangeRequest(
  order,
  origReq,
  replacementProduct,
  replacementSize,
  windowDays = 14,
  now = Date.now(),
) {
  if (!order) {
    throw Object.assign(new Error("Order not found"), { statusCode: 404 });
  }
  if (!["Delivered", "Return Requested"].includes(order.status)) {
    throw Object.assign(
      new Error("Only delivered orders are eligible for exchange"),
      { statusCode: 400 },
    );
  }
  if (!isWithinWindow(order, windowDays, now)) {
    throw Object.assign(
      new Error(`Exchange window of ${windowDays} days has expired`),
      { statusCode: 400 },
    );
  }

  const origKey = keyOf(origReq?._id, origReq?.size);
  const orig = (order.items || []).find(
    (i) => keyOf(i._id, i.size) === origKey,
  );
  const qty = Number(origReq?.quantity);
  if (!orig || !Number.isSafeInteger(qty) || qty < 1) {
    throw Object.assign(new Error("Invalid original item or quantity"), {
      statusCode: 400,
    });
  }

  const committed = getCommittedAfterSalesMap(order);
  const available = Number(orig.quantity || 0) - (committed.get(origKey) || 0);
  if (qty > available) {
    throw Object.assign(
      new Error(
        `Exchange quantity for ${orig.name} (${orig.size}) exceeds eligible quantity (${available})`,
      ),
      { statusCode: 400 },
    );
  }

  if (!replacementProduct) {
    throw Object.assign(new Error("Replacement product is unavailable"), {
      statusCode: 404,
    });
  }
  if (!(replacementProduct.sizes || []).includes(replacementSize)) {
    throw Object.assign(new Error("Selected replacement size is unavailable"), {
      statusCode: 400,
    });
  }
  if (
    String(replacementProduct._id) === String(orig._id) &&
    replacementSize === orig.size
  ) {
    throw Object.assign(
      new Error("Choose a different size or colour for exchange"),
      { statusCode: 400 },
    );
  }
  if (Number(replacementProduct.stock || 0) < qty) {
    throw Object.assign(
      new Error("Insufficient stock for the selected replacement piece"),
      { statusCode: 409 },
    );
  }

  const origTotalPaise = Math.round(Number(orig.price || 0) * 100) * qty;
  const repTotalPaise =
    Math.round(Number(replacementProduct.price || 0) * 100) * qty;

  return {
    originalItem: {
      _id: String(orig._id),
      name: orig.name,
      size: orig.size,
      color: orig.color || "",
      quantity: qty,
      price: Number(orig.price || 0),
    },
    replacementItem: {
      _id: String(replacementProduct._id),
      name: replacementProduct.name,
      size: replacementSize,
      color: replacementProduct.color || "",
      quantity: qty,
      price: Number(replacementProduct.price || 0),
      image1: replacementProduct.image1 || "",
    },
    priceDifference: (repTotalPaise - origTotalPaise) / 100,
  };
}
