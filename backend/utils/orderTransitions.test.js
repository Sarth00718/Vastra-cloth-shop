import test from "node:test";
import assert from "node:assert/strict";
import {
  getAllowedNextStatuses,
  isValidTransition,
} from "./orderTransitions.js";

test("unpaid Razorpay orders cannot be packed, shipped, or delivered", () => {
  const unpaid = {
    status: "AWAITING_PAYMENT",
    paymentMethod: "Razorpay",
    payment: false,
    paymentStatus: "PENDING",
  };
  assert.deepEqual(getAllowedNextStatuses(unpaid), []);
  assert.equal(isValidTransition(unpaid, "Packing"), false);
  assert.equal(isValidTransition(unpaid, "Shipped"), false);
  assert.equal(isValidTransition(unpaid, "Delivered"), false);
});

test("cancelled and delivered orders enforce terminal transition rules", () => {
  const cancelled = {
    status: "Cancelled",
    paymentMethod: "COD",
    payment: false,
  };
  assert.deepEqual(getAllowedNextStatuses(cancelled), []);
  assert.equal(isValidTransition(cancelled, "Order Placed"), false);

  const delivered = {
    status: "Delivered",
    paymentMethod: "COD",
    payment: true,
    paymentStatus: "PAID",
  };
  assert.equal(isValidTransition(delivered, "Cancelled"), false);
  assert.equal(isValidTransition(delivered, "Packing"), false);
});

test("confirmed COD and paid Razorpay orders allow forward fulfillment", () => {
  const cod = {
    status: "Order Placed",
    paymentMethod: "COD",
    payment: false,
    paymentStatus: "COD_PENDING",
  };
  assert.equal(isValidTransition(cod, "Packing"), true);
  assert.equal(isValidTransition(cod, "Delivered"), false);

  const shipped = {
    status: "Shipped",
    paymentMethod: "Razorpay",
    payment: true,
    paymentStatus: "PAID",
  };
  assert.deepEqual(getAllowedNextStatuses(shipped), ["Out for delivery"]);
});
