import test from "node:test";
import assert from "node:assert/strict";
import { computeCancellationPlan, wasStockDeducted } from "./cancellation.js";

const sampleOrder = (overrides = {}) => ({
  _id: "507f1f77bcf86cd799439011",
  status: "Order Placed",
  paymentMethod: "Razorpay",
  payment: true,
  stockDeducted: true,
  amount: 3500,
  refundedAmount: 0,
  items: [
    { _id: "p1", name: "Silk Saree", size: "Free size", quantity: 1, price: 2500 },
    { _id: "p2", name: "Kurta", size: "L", quantity: 2, price: 500 },
  ],
  ...overrides,
});

test("full cancellation of paid Razorpay order computes full refund and restores stock", () => {
  const plan = computeCancellationPlan(sampleOrder());
  assert.equal(plan.isFull, true);
  assert.equal(plan.nextStatus, "Cancelled");
  assert.equal(plan.refundAmount, 3500);
  assert.equal(plan.shouldRestoreStock, true);
  assert.equal(plan.cancelledLines.length, 2);
});

test("unpaid COD order cancels without refund and restores stock", () => {
  const plan = computeCancellationPlan(
    sampleOrder({ paymentMethod: "COD", payment: false }),
  );
  assert.equal(plan.isFull, true);
  assert.equal(plan.nextStatus, "Cancelled");
  assert.equal(plan.refundAmount, 0);
  assert.equal(plan.shouldRestoreStock, true);
});

test("unpaid Razorpay order cancels without refund and does not restore un-deducted stock", () => {
  const plan = computeCancellationPlan(
    sampleOrder({ payment: false, stockDeducted: false }),
  );
  assert.equal(plan.refundAmount, 0);
  assert.equal(plan.shouldRestoreStock, false);
});

test("partial cancellation followed by remaining cancellation tracks quantities and caps refund", () => {
  const first = computeCancellationPlan(sampleOrder(), [
    { _id: "p2", size: "L", quantity: 1 },
  ]);
  assert.equal(first.isFull, false);
  assert.equal(first.nextStatus, "Partially Cancelled");
  assert.equal(first.refundAmount, 500);
  assert.equal(first.nextItems[1].cancelledQuantity, 1);

  const second = computeCancellationPlan(
    sampleOrder({
      status: first.nextStatus,
      items: first.nextItems,
      refundedAmount: 500,
    }),
  );
  assert.equal(second.isFull, true);
  assert.equal(second.nextStatus, "Cancelled");
  assert.equal(second.refundAmount, 3000);
});

test("prevents cancellation of shipped, delivered, or already cancelled orders", () => {
  for (const status of ["Shipped", "Out for delivery", "Delivered", "Cancelled"]) {
    assert.throws(
      () => computeCancellationPlan(sampleOrder({ status })),
      /cannot be cancelled/i,
    );
  }
});

test("rejects invalid partial quantities and duplicate items", () => {
  assert.throws(
    () => computeCancellationPlan(sampleOrder(), [{ _id: "p2", size: "L", quantity: 3 }]),
    /exceeds remaining/i,
  );
  assert.throws(
    () =>
      computeCancellationPlan(sampleOrder(), [
        { _id: "p2", size: "L", quantity: 1 },
        { _id: "p2", size: "L", quantity: 1 },
      ]),
    /Duplicate item/i,
  );
});

test("Stock review orders without stock deduction do not restore stock", () => {
  assert.equal(
    wasStockDeducted({ paymentMethod: "Razorpay", payment: true, status: "Stock review" }),
    false,
  );
});
