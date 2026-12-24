import test from "node:test";
import assert from "node:assert/strict";
import {
  getPaidAmount,
  computeRefundableBalance,
  computeAggregateRefundState,
  validateRefundAmount,
} from "./refund.js";

test("getPaidAmount recognizes paid Razorpay and collected COD orders only", () => {
  assert.equal(getPaidAmount({ payment: true, amount: 2500 }), 2500);
  assert.equal(
    getPaidAmount({ payment: false, paymentMethod: "Razorpay", amount: 2500 }),
    0,
  );
  assert.equal(
    getPaidAmount({
      payment: false,
      paymentMethod: "COD",
      status: "Order Placed",
      amount: 2500,
    }),
    0,
  );
  assert.equal(
    getPaidAmount({
      payment: false,
      paymentMethod: "COD",
      status: "Delivered",
      amount: 2500,
    }),
    2500,
  );
});

test("computeRefundableBalance blocks duplicate refunds across pending and processed entries", () => {
  const order = {
    payment: true,
    amount: 3000,
    refunds: [
      { amount: 1000, status: "processed" },
      { amount: 1200, status: "pending" },
      { amount: 500, status: "failed" },
    ],
  };
  assert.equal(computeRefundableBalance(order), 800);
});

test("validateRefundAmount enforces full, partial, and balance bounds", () => {
  const order = {
    payment: true,
    amount: 2000,
    refunds: [{ amount: 500, status: "processed" }],
  };

  const partial = validateRefundAmount(order, 1000);
  assert.deepEqual(partial, { amount: 1000, type: "partial" });

  assert.throws(() => validateRefundAmount(order, 1600), /exceeds remaining/i);
  assert.throws(() => validateRefundAmount(order, 0), /greater than zero/i);

  const unpaid = { payment: false, paymentMethod: "COD", status: "Order Placed", amount: 2000 };
  assert.throws(() => validateRefundAmount(unpaid, 500), /no captured or collected/i);
});

test("computeAggregateRefundState reflects pending, partial, processed, and failed states", () => {
  const base = { payment: true, amount: 2000 };

  assert.deepEqual(
    computeAggregateRefundState(base, [{ amount: 2000, status: "pending" }]),
    { refundedAmount: 0, refundStatus: "pending" },
  );
  assert.deepEqual(
    computeAggregateRefundState(base, [{ amount: 800, status: "processed" }]),
    { refundedAmount: 800, refundStatus: "partial" },
  );
  assert.deepEqual(
    computeAggregateRefundState(base, [
      { amount: 800, status: "processed" },
      { amount: 1200, status: "processed" },
    ]),
    { refundedAmount: 2000, refundStatus: "processed" },
  );
  assert.deepEqual(
    computeAggregateRefundState(base, [{ amount: 2000, status: "failed" }]),
    { refundedAmount: 0, refundStatus: "failed" },
  );
});
