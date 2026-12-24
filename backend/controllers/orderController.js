import { Order } from "../models/orderModel.js";
import { User } from "../models/userModel.js";
import { Product } from "../models/productModel.js";
import Razorpay from "razorpay";
import dotenv from "dotenv";
import crypto from "crypto";
import { asyncHandler } from "../middlewares/errorHandler.js";
import { sendSuccess, sendError } from "../utils/apiResponse.js";

dotenv.config();

const razorpayInstance = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || "rzp_test_placeholder",
  key_secret: process.env.RAZORPAY_KEY_SECRET || "rzp_test_secret_placeholder",
});

import { quote } from "../utils/quote.js";
import {
  CANCELLABLE_STATUSES,
  computeCancellationPlan,
} from "../utils/cancellation.js";
import {
  computeRefundableBalance,
  computeAggregateRefundState,
  validateRefundAmount,
} from "../utils/refund.js";
import {
  getAllowedNextStatuses,
  isValidTransition,
} from "../utils/orderTransitions.js";

const PAYMENT_EXPIRY_MS =
  Math.max(5, Number(process.env.PAYMENT_EXPIRY_MINUTES) || 30) * 60 * 1000;
async function verifiedOrder(lines) {
  if (
    !lines.every(
      (l) => typeof l?._id === "string" && /^[a-f0-9]{24}$/i.test(l._id),
    )
  )
    return null;
  const products = await Product.find({
    _id: { $in: lines.map((l) => l._id) },
  }).lean();
  try {
    return quote(lines, products);
  } catch {
    return null;
  }
}

async function deductStock(items, session) {
  for (const line of items) {
    const result = await Product.updateOne(
      { _id: line._id, stock: { $gte: line.quantity } },
      { $inc: { stock: -line.quantity } },
      { session },
    );
    if (result.modifiedCount !== 1)
      throw Object.assign(Error("Stock changed, order requires review"), {
        statusCode: 409,
      });
  }
}
// ─── PLACE ORDER (COD) ────────────────────────────────────────────────────────
export const placeOrder = asyncHandler(async (req, res) => {
  const { orderItems, address } = req.body;
  const userId = req.userId;

  if (!orderItems || !Array.isArray(orderItems) || orderItems.length === 0) {
    return sendError(res, "Order items are required", 400);
  }

  // Calculate verified server-side total price
  const snapshot = await verifiedOrder(orderItems);
  if (!snapshot)
    return sendError(res, "Check item sizes, availability and quantities", 400);

  const newOrder = await Order.db.transaction(async (session) => {
    await deductStock(snapshot.items, session);
    const [order] = await Order.create(
      [
        {
          ...snapshot,
          address,
          userId,
          status: "Order Placed",
          orderStatus: "Order Placed",
          paymentMethod: "COD",
          paymentStatus: "COD_PENDING",
          payment: false,
          stockReserved: false,
          stockDeducted: true,
          date: Date.now(),
        },
      ],
      { session },
    );
    await User.findByIdAndUpdate(userId, { cartData: {} }, { session });
    return order;
  });
  return sendSuccess(
    res,
    { orderId: newOrder._id },
    "Order placed successfully",
    201,
  );
});

// ─── PLACE ORDER (RAZORPAY) ───────────────────────────────────────────────────
export const placeOrderRazor = asyncHandler(async (req, res) => {
  const { orderItems, address } = req.body;
  const userId = req.userId;

  if (!orderItems || !Array.isArray(orderItems) || orderItems.length === 0) {
    return sendError(res, "Order items are required", 400);
  }

  const snapshot = await verifiedOrder(orderItems);
  if (!snapshot)
    return sendError(res, "Check item sizes, availability and quantities", 400);

  const now = Date.now();
  const paymentExpiresAt = now + PAYMENT_EXPIRY_MS;

  // Atomically reserve stock and create an AWAITING_PAYMENT record.
  const newOrder = await Order.db.transaction(async (session) => {
    await deductStock(snapshot.items, session);
    const [order] = await Order.create(
      [
        {
          ...snapshot,
          address,
          userId,
          status: "AWAITING_PAYMENT",
          orderStatus: "AWAITING_PAYMENT",
          paymentMethod: "Razorpay",
          paymentStatus: "PENDING",
          payment: false,
          stockReserved: true,
          stockDeducted: false,
          paymentExpiresAt,
          date: now,
        },
      ],
      { session },
    );
    return order;
  });

  const options = {
    amount: Math.round(snapshot.amount * 100),
    currency: "INR",
    receipt: newOrder._id.toString(),
  };

  let razorpayOrder;
  try {
    razorpayOrder = await new Promise((resolve, reject) => {
      razorpayInstance.orders.create(options, (err, order) => {
        if (err) reject(err);
        else resolve(order);
      });
    });
  } catch (err) {
    // Release reserved stock if Razorpay order initiation fails.
    await Order.db.transaction(async (session) => {
      const failed = await Order.findOneAndUpdate(
        { _id: newOrder._id, stockReserved: true },
        {
          $set: {
            status: "Cancelled",
            orderStatus: "Cancelled",
            paymentStatus: "FAILED",
            stockReserved: false,
            cancelReason: "Payment initiation failed",
            cancelledAt: Date.now(),
          },
        },
        { session },
      );
      if (failed) {
        for (const line of failed.items || []) {
          await Product.updateOne(
            { _id: line._id },
            { $inc: { stock: line.quantity } },
            { session },
          );
        }
      }
    });
    return sendError(
      res,
      err?.error?.description || err?.message || "Failed to initialize Razorpay payment",
      502,
    );
  }

  await Order.updateOne(
    { _id: newOrder._id },
    { $set: { gatewayOrder: razorpayOrder.id } },
  );
  return sendSuccess(
    res,
    { ...razorpayOrder, appOrderId: newOrder._id, paymentExpiresAt },
    "Razorpay order created",
  );
});

// ─── VERIFY RAZORPAY ──────────────────────────────────────────────────────────
export const verifyRazorpay = asyncHandler(async (req, res) => {
  const userId = req.userId;
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } =
    req.body;

  if (!razorpay_order_id) {
    return sendError(res, "razorpay_order_id is required", 400);
  }

  const secret = process.env.RAZORPAY_KEY_SECRET;
  const order = await Order.findOne({
    userId,
    gatewayOrder: razorpay_order_id,
    paymentMethod: "Razorpay",
  });
  if (
    !order ||
    !secret ||
    !razorpay_payment_id ||
    !/^[a-f0-9]{64}$/.test(razorpay_signature)
  )
    return sendError(res, "Invalid payment details", 400);
  const mac = crypto
    .createHmac("sha256", secret)
    .update(order.gatewayOrder + "|" + razorpay_payment_id)
    .digest();
  if (!crypto.timingSafeEqual(mac, Buffer.from(razorpay_signature, "hex")))
    return sendError(res, "Invalid payment signature", 400);
  const payment = await razorpayInstance.payments.fetch(razorpay_payment_id);
  const status = await finalizePayment(order, payment);
  if (!status) return sendError(res, "Payment details do not match", 400);
  return sendSuccess(res, { status }, "Payment verified successfully");
});

export async function initiateRazorpayRefund(paymentId, amountRupees, notes = {}) {
  const paise = Math.round(Number(amountRupees) * 100);
  if (!paymentId || paise <= 0) return { status: "none" };
  try {
    const refund = await razorpayInstance.payments.refund(paymentId, {
      amount: paise,
      speed: "normal",
      notes,
    });
    const isProcessed = refund?.status === "processed";
    return {
      status: isProcessed ? "processed" : "pending",
      refundId: refund?.id,
      processedAt: isProcessed ? Date.now() : undefined,
    };
  } catch (err) {
    return {
      status: "failed",
      error:
        err?.error?.description || err?.message || "Refund initiation failed",
    };
  }
}

export async function syncRefundAggregates(orderId) {
  const order = await Order.findById(orderId).lean();
  if (!order) return null;
  const { refundedAmount, refundStatus } = computeAggregateRefundState(
    order,
    order.refunds || [],
  );
  const nextFields = { refundedAmount, refundStatus };
  if (order.status === "Return Approved" && refundStatus === "processed") {
    nextFields.status = "Returned";
  }
  return Order.findByIdAndUpdate(orderId, { $set: nextFields }, { new: true });
}

async function finalizePayment(order, payment) {
  if (
    !payment.id ||
    payment.order_id !== order.gatewayOrder ||
    payment.currency !== "INR" ||
    payment.status !== "captured" ||
    Number(payment.amount) !== Math.round(order.amount * 100)
  )
    return null;

  // Handle delayed payment confirmation on an already-cancelled or expired order:
  // record payment without deducting stock, then initiate automatic refund.
  if (["Cancelled", "PAYMENT_EXPIRED"].includes(order.status)) {
    const now = Date.now();
    const refundEntry = {
      source: "cancellation",
      method: "Razorpay",
      type: "full",
      amount: order.amount,
      status: "pending",
      reason: "Delayed payment after order cancellation/expiry",
      initiatedBy: "system",
      initiatedAt: now,
    };
    const marked = await Order.findOneAndUpdate(
      {
        _id: order._id,
        payment: false,
        status: { $in: ["Cancelled", "PAYMENT_EXPIRED"] },
      },
      {
        $set: {
          payment: true,
          paymentStatus: "PAID",
          paidAt: now,
          paymentId: payment.id,
          stockDeducted: false,
          refundStatus: "pending",
        },
        $push: { refunds: refundEntry },
      },
      { new: true },
    );
    if (marked) {
      const savedEntry = marked.refunds[marked.refunds.length - 1];
      const refund = await initiateRazorpayRefund(payment.id, order.amount, {
        orderId: String(order._id),
        reason: "Delayed payment after order cancellation/expiry",
      });
      await Order.updateOne(
        { _id: order._id, "refunds._id": savedEntry._id },
        {
          $set: {
            "refunds.$.status": refund.status,
            ...(refund.refundId ? { "refunds.$.refundId": refund.refundId } : {}),
            ...(refund.processedAt
              ? { "refunds.$.processedAt": refund.processedAt }
              : {}),
            ...(refund.error ? { "refunds.$.failureReason": refund.error } : {}),
          },
        },
      );
      await syncRefundAggregates(order._id);
    }
    return order.status;
  }

  try {
    await Order.db.transaction(async (session) => {
      const now = Date.now();
      const result = await Order.updateOne(
        {
          _id: order._id,
          payment: false,
          status: { $nin: ["Cancelled", "PAYMENT_EXPIRED"] },
        },
        {
          $set: {
            payment: true,
            paymentStatus: "PAID",
            paidAt: now,
            paymentId: payment.id,
            status:
              order.status === "AWAITING_PAYMENT" ? "Order Placed" : order.status,
            orderStatus:
              order.status === "AWAITING_PAYMENT" ? "Order Placed" : order.status,
            stockDeducted: true,
            stockReserved: false,
          },
        },
        { session },
      );
      if (result.modifiedCount) {
        // Only deduct stock if it was NOT already reserved at order initiation.
        if (!order.stockReserved && !order.stockDeducted) {
          await deductStock(order.items, session);
        }
        const user = await User.findById(order.userId).session(session);
        if (user) {
          const cart = user.cartData || {};
          for (const item of order.items) {
            const sizes = cart[item._id];
            if (!sizes?.[item.size]) continue;
            sizes[item.size] -= item.quantity;
            if (sizes[item.size] <= 0) delete sizes[item.size];
            if (!Object.keys(sizes).length) delete cart[item._id];
          }
          await User.updateOne(
            { _id: order.userId },
            { cartData: cart },
            { session },
          );
        }
      }
    });
  } catch (error) {
    if (error.statusCode !== 409) throw error;
    await Order.updateOne(
      { _id: order._id, payment: false },
      {
        $set: {
          payment: true,
          paymentStatus: "PAID",
          paidAt: Date.now(),
          paymentId: payment.id,
          stockDeducted: false,
          stockReserved: false,
          status: "Stock review",
          orderStatus: "Stock review",
        },
      },
    );
    return "Stock review";
  }
  return order.status === "AWAITING_PAYMENT" ? "Order Placed" : order.status;
}

export const paymentWebhook = asyncHandler(async (req, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const signature = req.get("x-razorpay-signature");
  if (
    !secret ||
    !Buffer.isBuffer(req.body) ||
    !/^[a-f0-9]{64}$/.test(signature)
  )
    return sendError(res, "Invalid webhook", 400);
  const expected = crypto
    .createHmac("sha256", secret)
    .update(req.body)
    .digest();
  if (!crypto.timingSafeEqual(expected, Buffer.from(signature, "hex")))
    return sendError(res, "Invalid webhook", 400);
  const event = JSON.parse(req.body.toString());
  const eventId = req.get("x-razorpay-event-id") || event.id || "";

  if (event.event === "payment.captured") {
    const payment = event.payload?.payment?.entity;
    if (!payment?.order_id) return sendError(res, "Missing order", 400);
    const order = await Order.findOne({
      gatewayOrder: payment.order_id,
      paymentMethod: "Razorpay",
    });
    if (!order) return sendError(res, "Order not yet linked", 409);
    if (eventId && order.processedWebhookEvents?.includes(eventId)) {
      return res.sendStatus(204);
    }
    if (!(await finalizePayment(order, payment)))
      return sendError(res, "Payment mismatch", 400);
    if (eventId) {
      await Order.updateOne(
        { _id: order._id },
        { $addToSet: { processedWebhookEvents: eventId } },
      );
    }
    return res.sendStatus(204);
  }

  if (
    ["refund.created", "refund.processed", "refund.failed"].includes(
      event.event,
    )
  ) {
    const rfnd = event.payload?.refund?.entity;
    if (!rfnd?.id) return sendError(res, "Missing refund", 400);

    const order = await Order.findOne({
      $or: [{ "refunds.refundId": rfnd.id }, { paymentId: rfnd.payment_id }],
    });
    if (!order) return res.sendStatus(204);

    const target =
      order.refunds.find((r) => r.refundId === rfnd.id) ||
      order.refunds.find((r) => r.status === "pending" && !r.refundId);

    if (target) {
      const nextStatus =
        event.event === "refund.processed"
          ? "processed"
          : event.event === "refund.failed"
            ? "failed"
            : target.status === "processed"
              ? "processed"
              : "pending";

      await Order.updateOne(
        { _id: order._id, "refunds._id": target._id },
        {
          $set: {
            "refunds.$.refundId": rfnd.id,
            "refunds.$.status": nextStatus,
            ...(nextStatus === "processed"
              ? { "refunds.$.processedAt": Date.now() }
              : {}),
            ...(nextStatus === "failed"
              ? {
                "refunds.$.failureReason":
                  rfnd.error_description || "Razorpay refund failed",
              }
              : {}),
          },
        },
      );
      await Order.updateOne(
        { _id: order._id, "cancellations.refundId": rfnd.id },
        { $set: { "cancellations.$.refundStatus": nextStatus } },
      );
      await syncRefundAggregates(order._id);
    }
    return res.sendStatus(204);
  }

  return res.sendStatus(204);
});

// ─── USER ORDERS ──────────────────────────────────────────────────────────────
export const userOrder = asyncHandler(async (req, res) => {
  const orders = await Order.find({ userId: req.userId })
    .sort({ date: -1 })
    .lean();
  return sendSuccess(res, { orders });
});

// ─── USER: SINGLE ORDER / TRACK ──────────────────────────────────────────────
export const getOrderById = asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  if (!/^[a-f0-9]{24}$/i.test(orderId)) {
    return sendError(res, "Invalid order ID", 400);
  }
  const order = await Order.findOne({ _id: orderId, userId: req.userId }).lean();
  if (!order) return sendError(res, "Order not found", 404);
  return sendSuccess(res, { order });
});

// ─── USER: CANCEL ORDER (FULL OR PARTIAL) ─────────────────────────────────────
export const cancelOrder = asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  if (!/^[a-f0-9]{24}$/i.test(orderId)) {
    return sendError(res, "Invalid order ID", 400);
  }
  const reason = String(req.body?.reason || "Cancelled by customer")
    .trim()
    .slice(0, 240);
  const requestedItems = req.body?.items;

  let order = await Order.findOne({ _id: orderId, userId: req.userId }).lean();
  if (!order) return sendError(res, "Order not found", 404);

  // Verify live Razorpay payment state for unpaid Razorpay orders in case capture
  // occurred before the webhook arrived.
  if (
    order.paymentMethod === "Razorpay" &&
    !order.payment &&
    order.gatewayOrder &&
    process.env.RAZORPAY_KEY_ID &&
    process.env.RAZORPAY_KEY_SECRET
  ) {
    try {
      const paymentsResp = await razorpayInstance.orders.fetchPayments(
        order.gatewayOrder,
      );
      const captured = (paymentsResp?.items || []).find(
        (p) =>
          p.status === "captured" &&
          p.currency === "INR" &&
          Number(p.amount) === Math.round(order.amount * 100),
      );
      if (captured) {
        await Order.updateOne(
          { _id: order._id, payment: false },
          { $set: { payment: true, paymentId: captured.id } },
        );
        order = await Order.findById(order._id).lean();
      }
    } catch {
      // Gateway unreachable: proceed based on recorded order payment state
    }
  }

  let plan;
  try {
    plan = computeCancellationPlan(order, requestedItems);
  } catch (err) {
    return sendError(res, err.message, err.statusCode || 400);
  }

  const maxRefundable = computeRefundableBalance(order);
  const refundAmount = Math.min(plan.refundAmount, maxRefundable);

  const now = Date.now();
  const entry = {
    type: plan.isFull ? "full" : "partial",
    reason,
    items: plan.cancelledLines,
    refundAmount,
    refundStatus: refundAmount > 0 ? "pending" : "none",
    cancelledAt: now,
    cancelledBy: "customer",
  };

  const refundEntry =
    refundAmount > 0
      ? {
        source: "cancellation",
        method: order.paymentMethod === "COD" ? "COD" : "Razorpay",
        type: plan.isFull ? "full" : "partial",
        amount: refundAmount,
        status: "pending",
        reason,
        items: plan.cancelledLines,
        initiatedBy: "customer",
        initiatedAt: now,
      }
      : null;

  let updatedOrder;
  try {
    updatedOrder = await Order.db.transaction(async (session) => {
      const pushOps = { cancellations: entry };
      if (refundEntry) pushOps.refunds = refundEntry;

      const isAwaitingPayment = order.status === "AWAITING_PAYMENT" && !order.payment;
      const locked = await Order.findOneAndUpdate(
        {
          _id: orderId,
          userId: req.userId,
          status: { $in: CANCELLABLE_STATUSES },
          __v: order.__v,
        },
        {
          $set: {
            status: plan.nextStatus,
            orderStatus: plan.nextStatus,
            items: plan.nextItems,
            cancelReason: reason,
            cancelledAt: now,
            ...(isAwaitingPayment
              ? { paymentStatus: "FAILED", stockReserved: false }
              : {}),
            ...(refundAmount > 0 ? { refundStatus: "pending" } : {}),
          },
          $push: pushOps,
          $inc: { __v: 1 },
        },
        { new: true, session },
      );

      if (!locked) return null;

      if (plan.shouldRestoreStock) {
        for (const line of plan.cancelledLines) {
          await Product.updateOne(
            { _id: line._id },
            { $inc: { stock: line.quantity } },
            { session },
          );
        }
      }

      return locked;
    });
  } catch (err) {
    return sendError(res, err.message || "Cancellation failed", 500);
  }

  if (!updatedOrder) {
    return sendError(
      res,
      "Order state changed while cancelling. Please refresh and try again.",
      409,
    );
  }

  if (refundAmount > 0 && updatedOrder.paymentId) {
    const refund = await initiateRazorpayRefund(
      updatedOrder.paymentId,
      refundAmount,
      {
        orderId: String(updatedOrder._id),
        type: entry.type,
        reason,
      },
    );

    const lastCancel =
      updatedOrder.cancellations[updatedOrder.cancellations.length - 1];
    const lastRefund = updatedOrder.refunds[updatedOrder.refunds.length - 1];

    await Order.updateOne(
      { _id: updatedOrder._id, "cancellations._id": lastCancel._id },
      {
        $set: {
          "cancellations.$.refundStatus": refund.status,
          ...(refund.refundId
            ? { "cancellations.$.refundId": refund.refundId }
            : {}),
          ...(refund.error
            ? { "cancellations.$.refundError": refund.error }
            : {}),
        },
      },
    );
    if (lastRefund) {
      await Order.updateOne(
        { _id: updatedOrder._id, "refunds._id": lastRefund._id },
        {
          $set: {
            "refunds.$.status": refund.status,
            ...(refund.refundId
              ? { "refunds.$.refundId": refund.refundId }
              : {}),
            ...(refund.processedAt
              ? { "refunds.$.processedAt": refund.processedAt }
              : {}),
            ...(refund.error
              ? { "refunds.$.failureReason": refund.error }
              : {}),
          },
        },
      );
    }
    updatedOrder = await syncRefundAggregates(updatedOrder._id);
  }

  return sendSuccess(
    res,
    {
      order: updatedOrder,
      refundInitiated: refundAmount > 0,
      refundAmount,
    },
    plan.isFull
      ? "Order cancelled successfully"
      : "Selected items cancelled successfully",
  );
});

// ─── USER: REQUEST RETURN ─────────────────────────────────────────────────────
export const returnOrder = asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  if (!/^[a-f0-9]{24}$/i.test(orderId)) {
    return sendError(res, "Invalid order ID", 400);
  }
  const reason = String(req.body?.reason || "Return requested by customer").trim().slice(0, 240);

  const order = await Order.findOneAndUpdate(
    {
      _id: orderId,
      userId: req.userId,
      status: "Delivered",
    },
    {
      $set: {
        status: "Return Requested",
        returnReason: reason,
        returnRequestedAt: Date.now(),
        returnInspectionStatus: "pending",
      },
    },
    { new: true },
  );

  if (!order) {
    const exists = await Order.findOne({ _id: orderId, userId: req.userId }).lean();
    if (!exists) return sendError(res, "Order not found", 404);
    return sendError(res, "Only delivered orders can be returned", 400);
  }

  return sendSuccess(res, { order }, "Return request submitted");
});

// ─── ADMIN: ALL ORDERS ────────────────────────────────────────────────────────
export const allOrders = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, status } = req.query;
  const query = {};
  if (status) query.status = status;

  const skip = (Number(page) - 1) * Number(limit);
  const [rawOrders, total] = await Promise.all([
    Order.find(query).sort({ date: -1 }).skip(skip).limit(Number(limit)).lean(),
    Order.countDocuments(query),
  ]);

  const orders = rawOrders.map((o) => ({
    ...o,
    allowedNextStatuses: getAllowedNextStatuses(o),
  }));

  return res.status(200).json({
    success: true,
    orders,
    pagination: {
      total,
      page: Number(page),
      limit: Number(limit),
      pages: Math.ceil(total / limit),
    },
  });
});

// ─── ADMIN: UPDATE STATUS ─────────────────────────────────────────────────────
export const updateStatus = asyncHandler(async (req, res) => {
  const { orderId, status, cashCollected } = req.body;
  const existing = await Order.findById(orderId).lean();
  if (!existing) return sendError(res, "Order not found", 404);

  if (!isValidTransition(existing, status)) {
    return sendError(
      res,
      `Invalid transition from ${existing.status} to ${status}`,
      400,
    );
  }

  // Enforce cash collection confirmation before marking COD order Delivered
  const isUncollectedCod =
    existing.paymentMethod === "COD" &&
    existing.paymentStatus !== "PAID" &&
    !existing.payment;

  if (status === "Delivered" && isUncollectedCod && !cashCollected) {
    return sendError(
      res,
      "Confirm cash collection before marking a COD order as Delivered",
      400,
    );
  }

  const now = Date.now();
  const updateSet = { status, orderStatus: status };
  if (status === "Delivered") {
    if (!existing.deliveredAt) updateSet.deliveredAt = now;
    if (isUncollectedCod && cashCollected) {
      updateSet.payment = true;
      updateSet.paymentStatus = "PAID";
      updateSet.paidAt = now;
      updateSet.cashCollectedBy = "admin";
    }
  }

  const order = await Order.findByIdAndUpdate(
    orderId,
    { $set: updateSet },
    { new: true },
  ).lean();

  return sendSuccess(
    res,
    { order: { ...order, allowedNextStatuses: getAllowedNextStatuses(order) } },
    "Status updated",
  );
});

// ─── ADMIN: ANALYTICS OVERVIEW ────────────────────────────────────────────────
export const getAnalytics = asyncHandler(async (req, res) => {
  const counted = {
    $or: [{ paymentStatus: "PAID" }, { payment: true }],
  };
  const netRevenueExpr = {
    $max: [0, { $subtract: ["$amount", { $ifNull: ["$refundedAmount", 0] }] }],
  };
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);

  const [
    totalOrders,
    totalProducts,
    totalUsers,
    totalRevenue,
    monthlyOrders,
    monthlyRevenue,
    lastMonthRevenue,
    statusBreakdown,
    monthlySeries,
    recentOrders,
  ] = await Promise.all([
    Order.countDocuments(),
    Product.countDocuments(),
    User.countDocuments(),
    Order.aggregate([
      { $match: counted },
      { $group: { _id: null, total: { $sum: netRevenueExpr } } },
    ]),
    Order.countDocuments({ date: { $gte: startOfMonth.getTime() } }),
    Order.aggregate([
      { $match: { ...counted, date: { $gte: startOfMonth.getTime() } } },
      { $group: { _id: null, total: { $sum: netRevenueExpr } } },
    ]),
    Order.aggregate([
      {
        $match: {
          ...counted,
          date: {
            $gte: startOfLastMonth.getTime(),
            $lte: endOfLastMonth.getTime(),
          },
        },
      },
      { $group: { _id: null, total: { $sum: netRevenueExpr } } },
    ]),
    Order.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    // Monthly series for last 6 months
    Order.aggregate([
      {
        $match: {
          ...counted,
          date: {
            $gte: new Date(now.getFullYear(), now.getMonth() - 5, 1).getTime(),
            $lte: now.getTime(),
          },
        },
      },
      { $addFields: { dateObj: { $toDate: "$date" } } },
      {
        $group: {
          _id: { year: { $year: "$dateObj" }, month: { $month: "$dateObj" } },
          total: { $sum: netRevenueExpr },
          count: { $sum: 1 },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]),
    Order.find().sort({ date: -1 }).limit(5).lean(),
  ]);

  const revenue = totalRevenue[0]?.total || 0;
  const monthRev = monthlyRevenue[0]?.total || 0;
  const lastMonthRev = lastMonthRevenue[0]?.total || 0;
  const revenueGrowth =
    lastMonthRev > 0
      ? (((monthRev - lastMonthRev) / lastMonthRev) * 100).toFixed(1)
      : 0;

  // Build a chronological series for the last 6 months
  const seriesStart = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  const months = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(
      seriesStart.getFullYear(),
      seriesStart.getMonth() + i,
      1,
    );
    const label = d.toLocaleString("default", { month: "short" });
    months.push({ year: d.getFullYear(), month: d.getMonth() + 1, label });
  }

  const monthlySeriesData = months.map(({ year, month, label }) => {
    const found = (monthlySeries || []).find(
      (m) => m._id && m._id.year === year && m._id.month === month,
    );
    return {
      month: label,
      revenue: found ? found.total || 0 : 0,
      orders: found ? found.count || 0 : 0,
    };
  });

  return sendSuccess(res, {
    analytics: {
      totalOrders,
      totalProducts,
      totalUsers,
      totalRevenue: revenue,
      monthlyOrders,
      monthlyRevenue: monthRev,
      revenueGrowth: Number(revenueGrowth),
      statusBreakdown,
      monthlySeries: monthlySeriesData,
      recentOrders,
    },
  });
});

// ─── ADMIN: LIST REFUND & RETURN ORDERS ───────────────────────────────────────
export const listRefunds = asyncHandler(async (req, res) => {
  const { status, search } = req.query;
  const query = {
    $or: [
      { "refunds.0": { $exists: true } },
      { refundStatus: { $ne: "none" } },
      { returnInspectionStatus: "pending" },
      { status: { $in: ["Return Requested", "Return Approved", "Returned"] } },
    ],
  };

  if (status && status !== "All") {
    if (status === "return_pending") {
      query.returnInspectionStatus = "pending";
    } else {
      query.refundStatus = status;
    }
  }

  let orders = await Order.find(query).sort({ updatedAt: -1 }).limit(300).lean();

  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    orders = orders.filter(
      (o) =>
        String(o._id).toLowerCase().includes(q) ||
        `${o.address?.firstName || ""} ${o.address?.lastName || ""}`
          .toLowerCase()
          .includes(q) ||
        (o.refunds || []).some((r) =>
          String(r.refundId || "")
            .toLowerCase()
            .includes(q),
        ),
    );
  }

  return sendSuccess(res, { orders });
});

// ─── ADMIN: INSPECT RETURN & AUTO-INITIATE REFUND ─────────────────────────────
export const inspectReturn = asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  if (!/^[a-f0-9]{24}$/i.test(orderId)) {
    return sendError(res, "Invalid order ID", 400);
  }
  const { approve, note = "", refundAmount } = req.body || {};

  const order = await Order.findById(orderId).lean();
  if (!order) return sendError(res, "Order not found", 404);
  if (order.status !== "Return Requested") {
    return sendError(res, "Order does not have a pending return request", 400);
  }

  const now = Date.now();
  const cleanNote = String(note || "").trim().slice(0, 240);

  if (!approve) {
    const rejected = await Order.findOneAndUpdate(
      { _id: orderId, status: "Return Requested", __v: order.__v },
      {
        $set: {
          status: "Delivered",
          returnInspectionStatus: "rejected",
          returnInspectedAt: now,
          returnInspectionNote: cleanNote || "Return inspection rejected",
        },
        $inc: { __v: 1 },
      },
      { new: true },
    );
    if (!rejected) return sendError(res, "Order changed, please retry", 409);
    return sendSuccess(res, { order: rejected }, "Return request rejected");
  }

  let validated;
  try {
    validated = validateRefundAmount(order, refundAmount);
  } catch (err) {
    return sendError(res, err.message, err.statusCode || 400);
  }

  const refundEntry = {
    source: "return",
    method: order.paymentMethod === "COD" ? "COD" : "Razorpay",
    type: validated.type,
    amount: validated.amount,
    status: "pending",
    reason: cleanNote || order.returnReason || "Approved return",
    initiatedBy: "admin",
    initiatedAt: now,
  };

  let updated = await Order.findOneAndUpdate(
    { _id: orderId, status: "Return Requested", __v: order.__v },
    {
      $set: {
        status: "Return Approved",
        returnInspectionStatus: "approved",
        returnInspectedAt: now,
        returnInspectionNote: cleanNote || "Return approved after inspection",
        refundStatus: "pending",
      },
      $push: { refunds: refundEntry },
      $inc: { __v: 1 },
    },
    { new: true },
  );
  if (!updated) return sendError(res, "Order changed, please retry", 409);

  if (updated.paymentMethod === "Razorpay" && updated.paymentId) {
    const savedEntry = updated.refunds[updated.refunds.length - 1];
    const refund = await initiateRazorpayRefund(
      updated.paymentId,
      validated.amount,
      {
        orderId: String(updated._id),
        source: "return",
        type: validated.type,
      },
    );
    await Order.updateOne(
      { _id: updated._id, "refunds._id": savedEntry._id },
      {
        $set: {
          "refunds.$.status": refund.status,
          ...(refund.refundId ? { "refunds.$.refundId": refund.refundId } : {}),
          ...(refund.processedAt
            ? { "refunds.$.processedAt": refund.processedAt }
            : {}),
          ...(refund.error ? { "refunds.$.failureReason": refund.error } : {}),
        },
      },
    );
    updated = await syncRefundAggregates(updated._id);
  }

  return sendSuccess(
    res,
    { order: updated },
    updated.paymentMethod === "Razorpay"
      ? "Return approved and Razorpay refund initiated"
      : "Return approved · COD refund queued for payout confirmation",
  );
});

// ─── ADMIN: INITIATE FULL OR PARTIAL REFUND ───────────────────────────────────
export const initiateAdminRefund = asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  if (!/^[a-f0-9]{24}$/i.test(orderId)) {
    return sendError(res, "Invalid order ID", 400);
  }
  const { amount, reason = "Admin refund", payoutReference } = req.body || {};

  const order = await Order.findById(orderId).lean();
  if (!order) return sendError(res, "Order not found", 404);

  let validated;
  try {
    validated = validateRefundAmount(order, amount);
  } catch (err) {
    return sendError(res, err.message, err.statusCode || 400);
  }

  const now = Date.now();
  const isCod = order.paymentMethod === "COD";
  const confirmCodNow = isCod && Boolean(String(payoutReference || "").trim());

  const refundEntry = {
    source: "admin",
    method: isCod ? "COD" : "Razorpay",
    type: validated.type,
    amount: validated.amount,
    status: confirmCodNow ? "processed" : "pending",
    ...(confirmCodNow ? { refundId: String(payoutReference).trim(), processedAt: now } : {}),
    reason: String(reason || "Admin refund").trim().slice(0, 240),
    initiatedBy: "admin",
    initiatedAt: now,
  };

  let updated = await Order.findOneAndUpdate(
    { _id: orderId, __v: order.__v },
    {
      $push: { refunds: refundEntry },
      $inc: { __v: 1 },
    },
    { new: true },
  );
  if (!updated) return sendError(res, "Order changed, please retry", 409);

  const savedEntry = updated.refunds[updated.refunds.length - 1];

  if (!isCod && updated.paymentId) {
    const refund = await initiateRazorpayRefund(
      updated.paymentId,
      validated.amount,
      {
        orderId: String(updated._id),
        source: "admin",
        type: validated.type,
      },
    );
    await Order.updateOne(
      { _id: updated._id, "refunds._id": savedEntry._id },
      {
        $set: {
          "refunds.$.status": refund.status,
          ...(refund.refundId ? { "refunds.$.refundId": refund.refundId } : {}),
          ...(refund.processedAt
            ? { "refunds.$.processedAt": refund.processedAt }
            : {}),
          ...(refund.error ? { "refunds.$.failureReason": refund.error } : {}),
        },
      },
    );
  }

  updated = await syncRefundAggregates(updated._id);
  return sendSuccess(res, { order: updated }, "Refund recorded");
});

// ─── ADMIN: CONFIRM COLLECTED COD REFUND PAYOUT ───────────────────────────────
export const confirmCodRefund = asyncHandler(async (req, res) => {
  const { orderId, refundId } = req.params;
  if (!/^[a-f0-9]{24}$/i.test(orderId) || !/^[a-f0-9]{24}$/i.test(refundId)) {
    return sendError(res, "Invalid ID", 400);
  }
  const payoutRef = String(req.body?.payoutReference || "").trim().slice(0, 80);
  if (!payoutRef) {
    return sendError(res, "Payout reference ID is required to confirm COD refund", 400);
  }

  const locked = await Order.findOneAndUpdate(
    {
      _id: orderId,
      refunds: {
        $elemMatch: { _id: refundId, method: "COD", status: "pending" },
      },
    },
    {
      $set: {
        "refunds.$.status": "processed",
        "refunds.$.refundId": payoutRef,
        "refunds.$.processedAt": Date.now(),
      },
    },
    { new: true },
  );
  if (!locked) {
    return sendError(res, "Pending COD refund entry not found", 404);
  }

  const updated = await syncRefundAggregates(orderId);
  return sendSuccess(res, { order: updated }, "COD refund confirmed");
});

// ─── ADMIN: RETRY FAILED RAZORPAY REFUND ──────────────────────────────────────
export const retryRefund = asyncHandler(async (req, res) => {
  const { orderId, refundId } = req.params;
  if (!/^[a-f0-9]{24}$/i.test(orderId) || !/^[a-f0-9]{24}$/i.test(refundId)) {
    return sendError(res, "Invalid ID", 400);
  }

  const order = await Order.findById(orderId).lean();
  if (!order) return sendError(res, "Order not found", 404);

  const entry = (order.refunds || []).find((r) => String(r._id) === refundId);
  if (!entry || entry.method !== "Razorpay" || entry.status !== "failed") {
    return sendError(res, "Only failed Razorpay refunds can be retried", 400);
  }

  const available = computeRefundableBalance(order);
  if (entry.amount > available) {
    return sendError(res, "Refund exceeds remaining refundable balance", 400);
  }

  const locked = await Order.findOneAndUpdate(
    {
      _id: orderId,
      refunds: { $elemMatch: { _id: refundId, status: "failed" } },
    },
    {
      $set: {
        "refunds.$.status": "pending",
        "refunds.$.failureReason": "",
      },
    },
    { new: true },
  );
  if (!locked) return sendError(res, "Refund already processing", 409);

  const refund = await initiateRazorpayRefund(order.paymentId, entry.amount, {
    orderId: String(order._id),
    retryOf: refundId,
  });

  await Order.updateOne(
    { _id: orderId, "refunds._id": refundId },
    {
      $set: {
        "refunds.$.status": refund.status,
        ...(refund.refundId ? { "refunds.$.refundId": refund.refundId } : {}),
        ...(refund.processedAt
          ? { "refunds.$.processedAt": refund.processedAt }
          : {}),
        ...(refund.error ? { "refunds.$.failureReason": refund.error } : {}),
      },
    },
  );

  const updated = await syncRefundAggregates(orderId);
  return sendSuccess(res, { order: updated }, "Refund retry processed");
});

// ─── ADMIN: RECONCILE PENDING RAZORPAY REFUND ─────────────────────────────────
export const reconcileRefund = asyncHandler(async (req, res) => {
  const { orderId, refundId } = req.params;
  if (!/^[a-f0-9]{24}$/i.test(orderId) || !/^[a-f0-9]{24}$/i.test(refundId)) {
    return sendError(res, "Invalid ID", 400);
  }

  const order = await Order.findById(orderId).lean();
  if (!order) return sendError(res, "Order not found", 404);

  const entry = (order.refunds || []).find((r) => String(r._id) === refundId);
  if (!entry || entry.method !== "Razorpay" || !entry.refundId) {
    return sendError(res, "Razorpay refund ID missing for reconciliation", 400);
  }

  const remote = await razorpayInstance.refunds.fetch(entry.refundId);
  const nextStatus =
    remote?.status === "processed"
      ? "processed"
      : remote?.status === "failed"
        ? "failed"
        : "pending";

  await Order.updateOne(
    { _id: orderId, "refunds._id": refundId },
    {
      $set: {
        "refunds.$.status": nextStatus,
        ...(nextStatus === "processed"
          ? { "refunds.$.processedAt": Date.now() }
          : {}),
        ...(nextStatus === "failed"
          ? { "refunds.$.failureReason": "Gateway reported refund failed" }
          : {}),
      },
    },
  );

  const updated = await syncRefundAggregates(orderId);
  return sendSuccess(
    res,
    { order: updated, gatewayStatus: remote?.status },
    `Reconciled: ${nextStatus}`,
  );
});

// ─── USER: RETRY PENDING RAZORPAY PAYMENT ─────────────────────────────────────
export const retryPayment = asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  if (!/^[a-f0-9]{24}$/i.test(orderId)) {
    return sendError(res, "Invalid order ID", 400);
  }

  const order = await Order.findOne({ _id: orderId, userId: req.userId }).lean();
  if (!order) return sendError(res, "Order not found", 404);
  if (order.paymentMethod !== "Razorpay") {
    return sendError(res, "Retry payment is only for Razorpay orders", 400);
  }
  if (order.payment || order.paymentStatus === "PAID") {
    return sendError(res, "Order is already paid", 400);
  }
  if (order.status !== "AWAITING_PAYMENT") {
    return sendError(res, `Cannot retry payment for ${order.status} order`, 400);
  }
  if (order.paymentExpiresAt && Date.now() > order.paymentExpiresAt) {
    await Order.db.transaction(async (session) => {
      const expired = await Order.findOneAndUpdate(
        { _id: order._id, status: "AWAITING_PAYMENT", payment: false },
        {
          $set: {
            status: "PAYMENT_EXPIRED",
            orderStatus: "PAYMENT_EXPIRED",
            paymentStatus: "EXPIRED",
            stockReserved: false,
          },
        },
        { session },
      );
      if (expired && expired.stockReserved) {
        for (const line of expired.items || []) {
          await Product.updateOne(
            { _id: line._id },
            { $inc: { stock: line.quantity } },
            { session },
          );
        }
      }
    });
    return sendError(res, "Payment window expired. Please place a new order.", 410);
  }

  // Reuse existing Razorpay order ID to prevent duplicate orders
  if (order.gatewayOrder) {
    return sendSuccess(
      res,
      {
        id: order.gatewayOrder,
        amount: Math.round(order.amount * 100),
        currency: "INR",
        appOrderId: order._id,
        paymentExpiresAt: order.paymentExpiresAt,
      },
      "Ready to retry payment",
    );
  }

  const razorpayOrder = await new Promise((resolve, reject) => {
    razorpayInstance.orders.create(
      {
        amount: Math.round(order.amount * 100),
        currency: "INR",
        receipt: order._id.toString(),
      },
      (err, created) => (err ? reject(err) : resolve(created)),
    );
  });

  await Order.updateOne(
    { _id: order._id },
    { $set: { gatewayOrder: razorpayOrder.id } },
  );

  return sendSuccess(
    res,
    { ...razorpayOrder, appOrderId: order._id, paymentExpiresAt: order.paymentExpiresAt },
    "Ready to retry payment",
  );
});

// ─── USER: CHECK & RECONCILE PENDING RAZORPAY PAYMENT ─────────────────────────
export const checkPaymentStatus = asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  if (!/^[a-f0-9]{24}$/i.test(orderId)) {
    return sendError(res, "Invalid order ID", 400);
  }

  let order = await Order.findOne({ _id: orderId, userId: req.userId }).lean();
  if (!order) return sendError(res, "Order not found", 404);

  if (order.paymentMethod !== "Razorpay" || order.payment) {
    return sendSuccess(res, { order }, "Payment status up to date");
  }

  if (order.gatewayOrder) {
    try {
      const resp = await razorpayInstance.orders.fetchPayments(order.gatewayOrder);
      const captured = (resp?.items || []).find(
        (p) =>
          p.status === "captured" &&
          p.currency === "INR" &&
          Number(p.amount) === Math.round(order.amount * 100),
      );
      if (captured) {
        await finalizePayment(order, captured);
        order = await Order.findById(orderId).lean();
        return sendSuccess(res, { order }, "Payment verified and order confirmed");
      }
    } catch {
      // Gateway check failed; continue expiry evaluation
    }
  }

  if (
    order.status === "AWAITING_PAYMENT" &&
    order.paymentExpiresAt &&
    Date.now() > order.paymentExpiresAt
  ) {
    await Order.db.transaction(async (session) => {
      const expired = await Order.findOneAndUpdate(
        { _id: order._id, status: "AWAITING_PAYMENT", payment: false },
        {
          $set: {
            status: "PAYMENT_EXPIRED",
            orderStatus: "PAYMENT_EXPIRED",
            paymentStatus: "EXPIRED",
            stockReserved: false,
          },
        },
        { session },
      );
      if (expired && expired.stockReserved) {
        for (const line of expired.items || []) {
          await Product.updateOne(
            { _id: line._id },
            { $inc: { stock: line.quantity } },
            { session },
          );
        }
      }
    });
    order = await Order.findById(orderId).lean();
    return sendSuccess(res, { order }, "Payment expired and reserved stock released");
  }

  return sendSuccess(res, { order }, "Payment is still pending confirmation");
});
