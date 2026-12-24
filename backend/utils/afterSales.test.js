import test from "node:test";
import assert from "node:assert/strict";
import {
  isWithinWindow,
  validateReturnRequest,
  validateExchangeRequest,
} from "./afterSales.js";

const now = Date.now();
const twoDaysAgo = now - 2 * 24 * 60 * 60 * 1000;
const twentyDaysAgo = now - 20 * 24 * 60 * 60 * 1000;

const deliveredOrder = (overrides = {}) => ({
  _id: "507f1f77bcf86cd799439011",
  status: "Delivered",
  deliveredAt: twoDaysAgo,
  items: [
    { _id: "p1", name: "Banarasi Saree", size: "Free size", color: "Red", quantity: 1, price: 4500 },
    { _id: "p2", name: "Kurta", size: "M", color: "Ivory", quantity: 2, price: 1500 },
  ],
  returns: [],
  exchanges: [],
  ...overrides,
});

test("window check uses actual deliveredAt timestamp", () => {
  assert.equal(isWithinWindow(deliveredOrder(), 7, now), true);
  assert.equal(
    isWithinWindow(deliveredOrder({ deliveredAt: twentyDaysAgo }), 7, now),
    false,
  );
});

test("validateReturnRequest accepts valid partial return and prevents duplicates", () => {
  const result = validateReturnRequest(
    deliveredOrder(),
    [{ _id: "p2", size: "M", quantity: 1 }],
    7,
    now,
  );
  assert.equal(result.refundEstimate, 1500);

  const withExisting = deliveredOrder({
    returns: [
      {
        status: "Requested",
        items: [{ _id: "p2", size: "M", quantity: 2 }],
      },
    ],
  });
  assert.throws(
    () =>
      validateReturnRequest(
        withExisting,
        [{ _id: "p2", size: "M", quantity: 1 }],
        7,
        now,
      ),
    /exceeds eligible quantity/i,
  );
});

test("validateExchangeRequest verifies stock, distinct variant, and price difference", () => {
  const replacement = {
    _id: "p2",
    name: "Kurta",
    color: "Ivory",
    sizes: ["M", "L", "XL"],
    stock: 3,
    price: 1700,
    image1: "https://example.com/kurta.jpg",
  };

  const ex = validateExchangeRequest(
    deliveredOrder(),
    { _id: "p2", size: "M", quantity: 1 },
    replacement,
    "L",
    14,
    now,
  );
  assert.equal(ex.priceDifference, 200);
  assert.equal(ex.replacementItem.size, "L");

  assert.throws(
    () =>
      validateExchangeRequest(
        deliveredOrder(),
        { _id: "p2", size: "M", quantity: 1 },
        replacement,
        "M",
        14,
        now,
      ),
    /different size or colour/i,
  );

  assert.throws(
    () =>
      validateExchangeRequest(
        deliveredOrder(),
        { _id: "p2", size: "M", quantity: 1 },
        { ...replacement, stock: 0 },
        "L",
        14,
        now,
      ),
    /Insufficient stock/i,
  );
});
