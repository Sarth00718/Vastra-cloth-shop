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
          paymentMethod: "COD",
          payment: false,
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

  const newOrder = await Order.create({
    ...snapshot,
    address,
    userId,
    paymentMethod: "Razorpay",
    payment: false,
    date: Date.now(),
  });

  const options = {
    amount: Math.round(snapshot.amount * 100),
    currency: "INR",
    receipt: newOrder._id.toString(),
  };

  const razorpayOrder = await new Promise((resolve, reject) => {
    razorpayInstance.orders.create(options, (err, order) => {
      if (err) reject(err);
      else resolve(order);
    });
  });

  await Order.updateOne(
    { _id: newOrder._id },
    { $set: { gatewayOrder: razorpayOrder.id } },
  );
  return sendSuccess(res, razorpayOrder, "Razorpay order created");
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

async function finalizePayment(order, payment) {
  if (
    !payment.id ||
    payment.order_id !== order.gatewayOrder ||
    payment.currency !== "INR" ||
    payment.status !== "captured" ||
    Number(payment.amount) !== Math.round(order.amount * 100)
  )
    return null;
  try {
    await Order.db.transaction(async (session) => {
      const result = await Order.updateOne(
        { _id: order._id, payment: false },
        { $set: { payment: true, paymentId: payment.id } },
        { session },
      );
      if (result.modifiedCount) {
        await deductStock(order.items, session);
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
        $set: { payment: true, paymentId: payment.id, status: "Stock review" },
      },
    );
    return "Stock review";
  }
  return order.status;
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
  if (event.event !== "payment.captured") return res.sendStatus(204);
  const payment = event.payload?.payment?.entity;
  if (!payment?.order_id) return sendError(res, "Missing order", 400);
  const order = await Order.findOne({
    gatewayOrder: payment.order_id,
    paymentMethod: "Razorpay",
  });
  if (!order) return sendError(res, "Order not yet linked", 409);
  if (!(await finalizePayment(order, payment)))
    return sendError(res, "Payment mismatch", 400);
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

// ─── USER: CANCEL ORDER ───────────────────────────────────────────────────────
export const cancelOrder = asyncHandler(async (req, res) => {
  const { orderId } = req.params;
  if (!/^[a-f0-9]{24}$/i.test(orderId)) {
    return sendError(res, "Invalid order ID", 400);
  }
  const reason = String(req.body?.reason || "Cancelled by customer").trim().slice(0, 240);

  const updated = await Order.db.transaction(async (session) => {
    const order = await Order.findOneAndUpdate(
      {
        _id: orderId,
        userId: req.userId,
        status: { $in: ["Order Placed", "Packing"] },
      },
      {
        $set: {
          status: "Cancelled",
          cancelReason: reason,
          cancelledAt: Date.now(),
        },
      },
      { new: true, session },
    );

    if (!order) return null;

    for (const line of order.items || []) {
      if (!line?._id || !Number.isInteger(line.quantity) || line.quantity < 1) continue;
      await Product.updateOne(
        { _id: line._id },
        { $inc: { stock: line.quantity } },
        { session },
      );
    }

    return order;
  });

  if (!updated) {
    const exists = await Order.findOne({ _id: orderId, userId: req.userId }).lean();
    if (!exists) return sendError(res, "Order not found", 404);
    return sendError(
      res,
      `Order cannot be cancelled once it is ${exists.status}`,
      400,
    );
  }

  return sendSuccess(res, { order: updated }, "Order cancelled successfully");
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
  const { page = 1, limit = 20, status, search } = req.query;
  const query = {};
  if (status) query.status = status;

  const skip = (Number(page) - 1) * Number(limit);
  const [orders, total] = await Promise.all([
    Order.find(query).sort({ date: -1 }).skip(skip).limit(Number(limit)).lean(),
    Order.countDocuments(query),
  ]);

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
  const { orderId, status } = req.body;
  const validStatuses = [
    "Order Placed",
    "Packing",
    "Shipped",
    "Out for delivery",
    "Delivered",
    "Cancelled",
    "Return Requested",
    "Returned",
  ];
  if (!validStatuses.includes(status))
    return sendError(res, "Invalid status", 400);

  const order = await Order.findOneAndUpdate(
    { _id: orderId, $or: [{ payment: true }, { paymentMethod: "COD" }] },
    { status },
    { new: true },
  );
  if (!order) return sendError(res, "Order not found", 404);
  return sendSuccess(res, { order }, "Status updated");
});

// ─── ADMIN: ANALYTICS OVERVIEW ────────────────────────────────────────────────
export const getAnalytics = asyncHandler(async (req, res) => {
  const counted = {
    $or: [{ payment: true }, { paymentMethod: "COD", status: "Delivered" }],
    status: { $nin: ["Cancelled", "Refunded"] },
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
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
    Order.countDocuments({ date: { $gte: startOfMonth.getTime() } }),
    Order.aggregate([
      { $match: { ...counted, date: { $gte: startOfMonth.getTime() } } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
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
      { $group: { _id: null, total: { $sum: "$amount" } } },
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
          total: { $sum: "$amount" },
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
