const COD_COLLECTED_STATUSES = new Set([
  "Delivered",
  "Return Requested",
  "Return Approved",
  "Returned",
]);

export function getPaidAmount(order) {
  if (!order) return 0;
  if (order.payment) return Number(order.amount || 0);
  if (
    order.paymentMethod === "COD" &&
    COD_COLLECTED_STATUSES.has(order.status)
  ) {
    return Number(order.amount || 0);
  }
  return 0;
}

export function computeRefundableBalance(order) {
  const paidPaise = Math.round(getPaidAmount(order) * 100);
  if (paidPaise <= 0) return 0;

  const refunds = Array.isArray(order.refunds) ? order.refunds : [];
  let committedPaise = 0;

  if (refunds.length > 0) {
    for (const r of refunds) {
      if (r.status === "processed" || r.status === "pending") {
        committedPaise += Math.round(Number(r.amount || 0) * 100);
      }
    }
  } else {
    committedPaise = Math.round(Number(order.refundedAmount || 0) * 100);
  }

  return Math.max(0, paidPaise - committedPaise) / 100;
}

export function computeAggregateRefundState(order, refunds = order?.refunds || []) {
  const paidPaise = Math.round(getPaidAmount(order) * 100);
  let confirmedPaise = 0;
  let hasPending = false;
  let hasFailed = false;

  for (const r of refunds) {
    if (r.status === "processed") {
      confirmedPaise += Math.round(Number(r.amount || 0) * 100);
    } else if (r.status === "pending") {
      hasPending = true;
    } else if (r.status === "failed") {
      hasFailed = true;
    }
  }

  const refundedAmount = confirmedPaise / 100;
  let refundStatus = "none";

  if (paidPaise > 0 && confirmedPaise >= paidPaise) {
    refundStatus = "processed";
  } else if (hasPending) {
    refundStatus = "pending";
  } else if (confirmedPaise > 0) {
    refundStatus = "partial";
  } else if (hasFailed) {
    refundStatus = "failed";
  }

  return { refundedAmount, refundStatus };
}

export function validateRefundAmount(order, requestedAmount) {
  const paid = getPaidAmount(order);
  if (paid <= 0) {
    throw Object.assign(
      new Error("Order has no captured or collected payment to refund"),
      { statusCode: 400 },
    );
  }

  const available = computeRefundableBalance(order);
  if (available <= 0) {
    throw Object.assign(
      new Error("No refundable balance remaining on this order"),
      { statusCode: 400 },
    );
  }

  const amount =
    requestedAmount === undefined || requestedAmount === null || requestedAmount === ""
      ? available
      : Number(requestedAmount);

  if (!Number.isFinite(amount) || amount <= 0) {
    throw Object.assign(new Error("Refund amount must be greater than zero"), {
      statusCode: 400,
    });
  }

  const amountPaise = Math.round(amount * 100);
  const availablePaise = Math.round(available * 100);

  if (amountPaise > availablePaise) {
    throw Object.assign(
      new Error(
        `Refund amount ₹${(amountPaise / 100).toLocaleString("en-IN")} exceeds remaining refundable balance ₹${available.toLocaleString("en-IN")}`,
      ),
      { statusCode: 400 },
    );
  }

  return {
    amount: amountPaise / 100,
    type: amountPaise >= Math.round(paid * 100) ? "full" : "partial",
  };
}
