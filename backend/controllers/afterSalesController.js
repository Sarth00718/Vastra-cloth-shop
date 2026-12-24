import { Order } from "../models/orderModel.js";
import { Product } from "../models/productModel.js";
import { Storefront } from "../models/storefront.js";
import uploadOnCloudinary from "../config/cloudinary.js";
import { asyncHandler } from "../middlewares/errorHandler.js";
import { sendSuccess, sendError } from "../utils/apiResponse.js";
import {
  ALL_RETURN_STATUSES,
  ALL_EXCHANGE_STATUSES,
  validateReturnRequest,
  validateExchangeRequest,
} from "../utils/afterSales.js";
import { validateRefundAmount } from "../utils/refund.js";
import {
  initiateRazorpayRefund,
  syncRefundAggregates,
} from "./orderController.js";
import { notifyOrderEmail } from "../utils/notifyOrder.js";

async function readPolicy() {
  const doc = await Storefront.findById("main")
    .select("returnWindowDays exchangeWindowDays")
    .lean();
  return {
    returnWindowDays: doc?.returnWindowDays ?? 7,
    exchangeWindowDays: doc?.exchangeWindowDays ?? 14,
  };
}

export const getPolicy = asyncHandler(async (req, res) => {
  const policy = await readPolicy();
  return sendSuccess(res, { policy });
});

export const updatePolicy = asyncHandler(async (req, res) => {
  const returnWindowDays = Number(req.body?.returnWindowDays);
  const exchangeWindowDays = Number(req.body?.exchangeWindowDays);

  if (
    !Number.isInteger(returnWindowDays) ||
    returnWindowDays < 0 ||
    returnWindowDays > 90
  ) {
    return sendError(res, "Return window must be between 0 and 90 days", 400);
  }
  if (
    !Number.isInteger(exchangeWindowDays) ||
    exchangeWindowDays < 0 ||
    exchangeWindowDays > 90
  ) {
    return sendError(res, "Exchange window must be between 0 and 90 days", 400);
  }

  const doc = await Storefront.findByIdAndUpdate(
    "main",
    { $set: { returnWindowDays, exchangeWindowDays } },
    { new: true },
  )
    .select("returnWindowDays exchangeWindowDays")
    .lean();

  if (!doc) {
    return sendError(res, "Storefront document not initialized", 404);
  }
  return sendSuccess(
    res,
    {
      policy: {
        returnWindowDays: doc.returnWindowDays,
        exchangeWindowDays: doc.exchangeWindowDays,
      },
    },
    "Return and exchange policy updated",
  );
});

export const uploadEvidence = asyncHandler(async (req, res) => {
  const files = req.files || [];
  if (!files.length) {
    return sendError(res, "Please select at least one image", 400);
  }
  const uploaded = await Promise.all(
    files.map((f) => uploadOnCloudinary(f.path)),
  );
  const urls = uploaded.filter(Boolean);
  if (!urls.length) {
    return sendError(res, "Image upload failed", 500);
  }
  return sendSuccess(res, { urls }, "Images uploaded");
});

// ─── CUSTOMER: CREATE RETURN REQUEST ──────────────────────────────────────────
export const createReturn = asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  if (!/^[a-f0-9]{24}$/i.test(orderId)) {
    return sendError(res, "Invalid order ID", 400);
  }
  const { items, reason, comments = "", images = [] } = req.body || {};
  const cleanReason = String(reason || "").trim().slice(0, 120);
  if (!cleanReason) {
    return sendError(res, "Please select a return reason", 400);
  }

  const order = await Order.findOne({ _id: orderId, userId: req.userId }).lean();
  if (!order) return sendError(res, "Order not found", 404);

  const policy = await readPolicy();
  let validated;
  try {
    validated = validateReturnRequest(order, items, policy.returnWindowDays);
  } catch (err) {
    return sendError(res, err.message, err.statusCode || 400);
  }

  const safeImages = (Array.isArray(images) ? images : [])
    .filter((u) => typeof u === "string" && u.startsWith("https://res.cloudinary.com/"))
    .slice(0, 4);

  const now = Date.now();
  const retDoc = {
    items: validated.items,
    reason: cleanReason,
    comments: String(comments || "").trim().slice(0, 400),
    images: safeImages,
    status: "Requested",
    refundAmount: validated.refundEstimate,
    requestedAt: now,
    history: [
      {
        status: "Requested",
        note: cleanReason,
        at: now,
        by: "customer",
      },
    ],
  };

  const updated = await Order.findOneAndUpdate(
    { _id: orderId, userId: req.userId, __v: order.__v },
    {
      $set: {
        status: "Return Requested",
        returnReason: cleanReason,
        returnRequestedAt: now,
        returnInspectionStatus: "pending",
      },
      $push: { returns: retDoc },
      $inc: { __v: 1 },
    },
    { new: true },
  );
  if (!updated) {
    return sendError(res, "Order changed while submitting return. Please retry.", 409);
  }

  notifyOrderEmail({
    to: order.address?.email,
    subject: `Return Requested · Vastra Order #${order._id.toString().slice(-8).toUpperCase()}`,
    text: `Your return request has been received.\nReason: ${cleanReason}\nItems: ${validated.items.map((i) => `${i.name} (${i.size}) x${i.quantity}`).join(", ")}`,
  });

  return sendSuccess(res, { order: updated }, "Return request submitted", 201);
});

// ─── CUSTOMER: CREATE EXCHANGE REQUEST (RESERVES REPLACEMENT STOCK) ──────────
export const createExchange = asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  if (!/^[a-f0-9]{24}$/i.test(orderId)) {
    return sendError(res, "Invalid order ID", 400);
  }
  const {
    originalItem,
    replacementProductId,
    replacementSize,
    reason,
    comments = "",
    images = [],
  } = req.body || {};

  const cleanReason = String(reason || "").trim().slice(0, 120);
  if (!cleanReason) {
    return sendError(res, "Please select an exchange reason", 400);
  }
  if (!/^[a-f0-9]{24}$/i.test(String(replacementProductId || ""))) {
    return sendError(res, "Invalid replacement product", 400);
  }

  const [order, replacementProduct, policy] = await Promise.all([
    Order.findOne({ _id: orderId, userId: req.userId }).lean(),
    Product.findById(replacementProductId).lean(),
    readPolicy(),
  ]);
  if (!order) return sendError(res, "Order not found", 404);

  let validated;
  try {
    validated = validateExchangeRequest(
      order,
      originalItem,
      replacementProduct,
      replacementSize,
      policy.exchangeWindowDays,
    );
  } catch (err) {
    return sendError(res, err.message, err.statusCode || 400);
  }

  const safeImages = (Array.isArray(images) ? images : [])
    .filter((u) => typeof u === "string" && u.startsWith("https://res.cloudinary.com/"))
    .slice(0, 4);

  const now = Date.now();
  const exDoc = {
    originalItem: validated.originalItem,
    replacementItem: validated.replacementItem,
    priceDifference: validated.priceDifference,
    reason: cleanReason,
    comments: String(comments || "").trim().slice(0, 400),
    images: safeImages,
    status: "Requested",
    replacementReserved: true,
    originalRestocked: false,
    requestedAt: now,
    history: [
      {
        status: "Requested",
        note: cleanReason,
        at: now,
        by: "customer",
      },
    ],
  };

  let updated;
  try {
    updated = await Order.db.transaction(async (session) => {
      const reserved = await Product.updateOne(
        {
          _id: validated.replacementItem._id,
          stock: { $gte: validated.replacementItem.quantity },
        },
        { $inc: { stock: -validated.replacementItem.quantity } },
        { session },
      );
      if (reserved.modifiedCount !== 1) {
        throw Object.assign(new Error("Replacement stock changed, please retry"), {
          statusCode: 409,
        });
      }

      const locked = await Order.findOneAndUpdate(
        { _id: orderId, userId: req.userId, __v: order.__v },
        {
          $push: { exchanges: exDoc },
          $inc: { __v: 1 },
        },
        { new: true, session },
      );
      if (!locked) {
        throw Object.assign(new Error("Order changed, please retry"), {
          statusCode: 409,
        });
      }
      return locked;
    });
  } catch (err) {
    return sendError(res, err.message || "Exchange failed", err.statusCode || 500);
  }

  notifyOrderEmail({
    to: order.address?.email,
    subject: `Exchange Requested · Vastra Order #${order._id.toString().slice(-8).toUpperCase()}`,
    text: `Your exchange request has been received and replacement stock has been reserved.\nOriginal: ${validated.originalItem.name} (${validated.originalItem.size})\nReplacement: ${validated.replacementItem.name} (${validated.replacementItem.size})`,
  });

  return sendSuccess(res, { order: updated }, "Exchange request submitted", 201);
});

// ─── CUSTOMER: CANCEL REQUESTED EXCHANGE (RELEASES RESERVED STOCK) ────────────
export const cancelExchange = asyncHandler(async (req, res) => {
  const { orderId, exchangeId } = req.params;
  if (!/^[a-f0-9]{24}$/i.test(orderId) || !/^[a-f0-9]{24}$/i.test(exchangeId)) {
    return sendError(res, "Invalid ID", 400);
  }

  const now = Date.now();
  const updated = await Order.db.transaction(async (session) => {
    const order = await Order.findOneAndUpdate(
      {
        _id: orderId,
        userId: req.userId,
        exchanges: { $elemMatch: { _id: exchangeId, status: "Requested" } },
      },
      {
        $set: {
          "exchanges.$.status": "Cancelled",
          "exchanges.$.replacementReserved": false,
        },
        $push: {
          "exchanges.$.history": {
            status: "Cancelled",
            note: "Cancelled by customer",
            at: now,
            by: "customer",
          },
        },
      },
      { new: false, session },
    );
    if (!order) return null;

    const ex = order.exchanges.find((e) => String(e._id) === exchangeId);
    if (ex?.replacementReserved && ex.replacementItem?._id) {
      await Product.updateOne(
        { _id: ex.replacementItem._id },
        { $inc: { stock: ex.replacementItem.quantity } },
        { session },
      );
    }
    return Order.findById(orderId).session(session);
  });

  if (!updated) {
    return sendError(res, "Exchange request cannot be cancelled now", 400);
  }
  return sendSuccess(res, { order: updated }, "Exchange cancelled and stock released");
});

// ─── ADMIN: LIST RETURNS & EXCHANGES ──────────────────────────────────────────
export const listAfterSales = asyncHandler(async (req, res) => {
  const [orders, policy] = await Promise.all([
    Order.find({
      $or: [
        { "returns.0": { $exists: true } },
        { "exchanges.0": { $exists: true } },
      ],
    })
      .sort({ updatedAt: -1 })
      .limit(200)
      .lean(),
    readPolicy(),
  ]);
  return sendSuccess(res, { orders, policy });
});

// ─── ADMIN: UPDATE RETURN STATUS (RESTOCK + REFUND ON COMPLETION) ─────────────
export const updateReturnStatus = asyncHandler(async (req, res) => {
  const { orderId, returnId } = req.params;
  if (!/^[a-f0-9]{24}$/i.test(orderId) || !/^[a-f0-9]{24}$/i.test(returnId)) {
    return sendError(res, "Invalid ID", 400);
  }
  const { status, note = "", condition = "" } = req.body || {};
  if (!ALL_RETURN_STATUSES.includes(status)) {
    return sendError(res, "Invalid return status", 400);
  }

  const order = await Order.findById(orderId).lean();
  if (!order) return sendError(res, "Order not found", 404);
  const target = (order.returns || []).find((r) => String(r._id) === returnId);
  if (!target) return sendError(res, "Return request not found", 404);

  if (["Completed", "Rejected"].includes(target.status)) {
    return sendError(res, `Return is already ${target.status}`, 400);
  }

  const now = Date.now();
  const cleanNote = String(note || "").trim().slice(0, 240);
  const effectiveCondition = ["good", "damaged"].includes(condition)
    ? condition
    : target.condition || "";

  const shouldRestock =
    status === "Completed" &&
    effectiveCondition === "good" &&
    !target.restocked;

  let updated = await Order.db.transaction(async (session) => {
    const locked = await Order.findOneAndUpdate(
      {
        _id: orderId,
        returns: { $elemMatch: { _id: returnId, status: target.status } },
      },
      {
        $set: {
          "returns.$.status": status,
          ...(effectiveCondition ? { "returns.$.condition": effectiveCondition } : {}),
          ...(status === "Rejected" ? { "returns.$.rejectionReason": cleanNote } : {}),
          ...(status === "Quality Check" || status === "Completed"
            ? { "returns.$.inspectionNote": cleanNote }
            : {}),
          ...(shouldRestock ? { "returns.$.restocked": true } : {}),
          ...(status === "Completed"
            ? { status: "Returned", returnInspectionStatus: "approved", returnInspectedAt: now }
            : {}),
          ...(status === "Rejected"
            ? { status: "Delivered", returnInspectionStatus: "rejected", returnInspectedAt: now }
            : {}),
        },
        $push: {
          "returns.$.history": {
            status,
            note: cleanNote || `Status updated to ${status}`,
            at: now,
            by: "admin",
          },
        },
      },
      { new: true, session },
    );

    if (!locked) return null;

    if (shouldRestock) {
      for (const item of target.items || []) {
        await Product.updateOne(
          { _id: item._id },
          { $inc: { stock: item.quantity } },
          { session },
        );
      }
    }
    return locked;
  });

  if (!updated) return sendError(res, "Return status changed concurrently", 409);

  // Trigger existing refund management service after completion
  if (status === "Completed") {
    try {
      const validated = validateRefundAmount(
        updated,
        target.refundAmount || undefined,
      );
      const isCod = updated.paymentMethod === "COD";
      const refundEntry = {
        source: "return",
        method: isCod ? "COD" : "Razorpay",
        type: validated.type,
        amount: validated.amount,
        status: "pending",
        reason: cleanNote || target.reason || "Completed return refund",
        items: target.items,
        initiatedBy: "admin",
        initiatedAt: now,
      };
      updated = await Order.findByIdAndUpdate(
        orderId,
        { $push: { refunds: refundEntry }, $set: { refundStatus: "pending" } },
        { new: true },
      );
      const savedRefund = updated.refunds[updated.refunds.length - 1];

      if (!isCod && updated.paymentId) {
        const rf = await initiateRazorpayRefund(
          updated.paymentId,
          validated.amount,
          { orderId: String(updated._id), returnId },
        );
        await Order.updateOne(
          { _id: orderId, "refunds._id": savedRefund._id },
          {
            $set: {
              "refunds.$.status": rf.status,
              ...(rf.refundId ? { "refunds.$.refundId": rf.refundId } : {}),
              ...(rf.processedAt ? { "refunds.$.processedAt": rf.processedAt } : {}),
              ...(rf.error ? { "refunds.$.failureReason": rf.error } : {}),
            },
          },
        );
        if (rf.refundId) {
          await Order.updateOne(
            { _id: orderId, "returns._id": returnId },
            { $set: { "returns.$.refundId": rf.refundId } },
          );
        }
      }
      updated = await syncRefundAggregates(orderId);
    } catch {
      // Order has no remaining refundable balance; skip duplicate refund
    }
  }

  notifyOrderEmail({
    to: order.address?.email,
    subject: `Return Update: ${status} · Vastra Order #${order._id.toString().slice(-8).toUpperCase()}`,
    text: `Your return request status is now: ${status}.${cleanNote ? `\nNote: ${cleanNote}` : ""}`,
  });

  return sendSuccess(res, { order: updated }, `Return updated to ${status}`);
});

// ─── ADMIN: UPDATE EXCHANGE STATUS (RELEASE / RESTOCK / REPLACEMENT ORDER) ────
export const updateExchangeStatus = asyncHandler(async (req, res) => {
  const { orderId, exchangeId } = req.params;
  if (!/^[a-f0-9]{24}$/i.test(orderId) || !/^[a-f0-9]{24}$/i.test(exchangeId)) {
    return sendError(res, "Invalid ID", 400);
  }
  const { status, note = "", condition = "" } = req.body || {};
  if (!ALL_EXCHANGE_STATUSES.includes(status)) {
    return sendError(res, "Invalid exchange status", 400);
  }

  const order = await Order.findById(orderId).lean();
  if (!order) return sendError(res, "Order not found", 404);
  const target = (order.exchanges || []).find(
    (e) => String(e._id) === exchangeId,
  );
  if (!target) return sendError(res, "Exchange request not found", 404);

  if (["Delivered", "Rejected", "Cancelled"].includes(target.status)) {
    return sendError(res, `Exchange is already ${target.status}`, 400);
  }

  const now = Date.now();
  const cleanNote = String(note || "").trim().slice(0, 240);
  const effectiveCondition = ["good", "damaged"].includes(condition)
    ? condition
    : target.condition || "";

  const shouldReleaseReplacement =
    ["Rejected", "Cancelled"].includes(status) && target.replacementReserved;
  const shouldRestockOriginal =
    ["Quality Check", "Replacement Shipped", "Delivered"].includes(status) &&
    effectiveCondition === "good" &&
    !target.originalRestocked;
  const shouldCreateReplacementOrder =
    status === "Replacement Shipped" && !target.replacementOrderId;

  let updated = await Order.db.transaction(async (session) => {
    let createdReplacementOrderId = target.replacementOrderId;

    if (shouldCreateReplacementOrder) {
      const [repOrder] = await Order.create(
        [
          {
            userId: order.userId,
            items: [target.replacementItem],
            amount: Math.max(0, Number(target.priceDifference || 0)),
            address: order.address,
            status: "Shipped",
            paymentMethod: target.priceDifference > 0 ? "COD" : order.paymentMethod,
            payment: target.priceDifference <= 0,
            stockDeducted: true,
            date: now,
            originalOrderId: String(order._id),
            isExchangeReplacement: true,
          },
        ],
        { session },
      );
      createdReplacementOrderId = String(repOrder._id);
    }

    const locked = await Order.findOneAndUpdate(
      {
        _id: orderId,
        exchanges: { $elemMatch: { _id: exchangeId, status: target.status } },
      },
      {
        $set: {
          "exchanges.$.status": status,
          ...(effectiveCondition ? { "exchanges.$.condition": effectiveCondition } : {}),
          ...(status === "Rejected" ? { "exchanges.$.rejectionReason": cleanNote } : {}),
          ...(status === "Quality Check" ? { "exchanges.$.inspectionNote": cleanNote } : {}),
          ...(shouldReleaseReplacement ? { "exchanges.$.replacementReserved": false } : {}),
          ...(shouldRestockOriginal ? { "exchanges.$.originalRestocked": true } : {}),
          ...(createdReplacementOrderId
            ? { "exchanges.$.replacementOrderId": createdReplacementOrderId }
            : {}),
        },
        $push: {
          "exchanges.$.history": {
            status,
            note: cleanNote || `Status updated to ${status}`,
            at: now,
            by: "admin",
          },
        },
      },
      { new: true, session },
    );

    if (!locked) {
      throw Object.assign(new Error("Exchange status changed concurrently"), {
        statusCode: 409,
      });
    }

    if (shouldReleaseReplacement && target.replacementItem?._id) {
      await Product.updateOne(
        { _id: target.replacementItem._id },
        { $inc: { stock: target.replacementItem.quantity } },
        { session },
      );
    }
    if (shouldRestockOriginal && target.originalItem?._id) {
      await Product.updateOne(
        { _id: target.originalItem._id },
        { $inc: { stock: target.originalItem.quantity } },
        { session },
      );
    }
    if (status === "Delivered" && createdReplacementOrderId) {
      await Order.updateOne(
        { _id: createdReplacementOrderId },
        { $set: { status: "Delivered", deliveredAt: now } },
        { session },
      );
    }

    return locked;
  });

  // If exchange resulted in a negative price difference (cheaper replacement),
  // initiate refund of the difference after Quality Check / Replacement Shipped.
  if (
    status === "Replacement Shipped" &&
    Number(target.priceDifference || 0) < 0 &&
    updated.paymentMethod === "Razorpay" &&
    updated.paymentId
  ) {
    try {
      const diffAmount = Math.abs(Number(target.priceDifference));
      const validated = validateRefundAmount(updated, diffAmount);
      const refundEntry = {
        source: "return",
        method: "Razorpay",
        type: validated.type,
        amount: validated.amount,
        status: "pending",
        reason: "Exchange price difference refund",
        initiatedBy: "admin",
        initiatedAt: now,
      };
      updated = await Order.findByIdAndUpdate(
        orderId,
        { $push: { refunds: refundEntry }, $set: { refundStatus: "pending" } },
        { new: true },
      );
      const savedRefund = updated.refunds[updated.refunds.length - 1];
      const rf = await initiateRazorpayRefund(
        updated.paymentId,
        validated.amount,
        { orderId: String(updated._id), exchangeId },
      );
      await Order.updateOne(
        { _id: orderId, "refunds._id": savedRefund._id },
        {
          $set: {
            "refunds.$.status": rf.status,
            ...(rf.refundId ? { "refunds.$.refundId": rf.refundId } : {}),
            ...(rf.processedAt ? { "refunds.$.processedAt": rf.processedAt } : {}),
            ...(rf.error ? { "refunds.$.failureReason": rf.error } : {}),
          },
        },
      );
      updated = await syncRefundAggregates(orderId);
    } catch {
      // Skip if no remaining refundable balance
    }
  }

  notifyOrderEmail({
    to: order.address?.email,
    subject: `Exchange Update: ${status} · Vastra Order #${order._id.toString().slice(-8).toUpperCase()}`,
    text: `Your exchange request status is now: ${status}.${cleanNote ? `\nNote: ${cleanNote}` : ""}`,
  });

  return sendSuccess(res, { order: updated }, `Exchange updated to ${status}`);
});
