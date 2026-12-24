import mongoose from "mongoose";

const cancellationEntrySchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["full", "partial"], required: true },
    reason: { type: String, trim: true, default: "Cancelled by customer" },
    items: [
      {
        _id: String,
        name: String,
        size: String,
        quantity: Number,
        price: Number,
      },
    ],
    refundAmount: { type: Number, default: 0 },
    refundId: { type: String },
    refundStatus: {
      type: String,
      enum: ["none", "pending", "processed", "failed"],
      default: "none",
    },
    refundError: { type: String },
    cancelledAt: { type: Number, required: true },
    cancelledBy: {
      type: String,
      enum: ["customer", "admin"],
      default: "customer",
    },
  },
  { _id: true },
);

const refundEntrySchema = new mongoose.Schema(
  {
    source: {
      type: String,
      enum: ["cancellation", "return", "admin"],
      required: true,
    },
    method: { type: String, enum: ["Razorpay", "COD"], required: true },
    type: { type: String, enum: ["full", "partial"], required: true },
    amount: { type: Number, required: true },
    status: {
      type: String,
      enum: ["pending", "processed", "failed"],
      default: "pending",
    },
    refundId: { type: String, index: true },
    reason: { type: String, trim: true },
    failureReason: { type: String, trim: true },
    items: [
      {
        _id: String,
        name: String,
        size: String,
        quantity: Number,
        price: Number,
      },
    ],
    initiatedBy: {
      type: String,
      enum: ["system", "customer", "admin"],
      default: "system",
    },
    initiatedAt: { type: Number, required: true },
    processedAt: { type: Number },
  },
  { _id: true },
);

const historyEventSchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    note: { type: String, trim: true },
    at: { type: Number, required: true },
    by: { type: String, enum: ["customer", "admin", "system"], default: "system" },
  },
  { _id: false },
);

const returnRequestSchema = new mongoose.Schema(
  {
    items: [
      {
        _id: String,
        name: String,
        size: String,
        quantity: Number,
        price: Number,
      },
    ],
    reason: { type: String, trim: true, required: true },
    comments: { type: String, trim: true },
    images: { type: [String], default: [] },
    status: {
      type: String,
      enum: [
        "Requested",
        "Approved",
        "Pickup Scheduled",
        "Picked Up",
        "Received",
        "Quality Check",
        "Completed",
        "Rejected",
      ],
      default: "Requested",
    },
    rejectionReason: { type: String, trim: true },
    inspectionNote: { type: String, trim: true },
    condition: { type: String, enum: ["", "good", "damaged"], default: "" },
    restocked: { type: Boolean, default: false },
    refundAmount: { type: Number, default: 0 },
    refundId: { type: String },
    history: { type: [historyEventSchema], default: [] },
    requestedAt: { type: Number, required: true },
  },
  { _id: true, timestamps: true },
);

const exchangeRequestSchema = new mongoose.Schema(
  {
    originalItem: {
      _id: String,
      name: String,
      size: String,
      color: String,
      quantity: Number,
      price: Number,
    },
    replacementItem: {
      _id: String,
      name: String,
      size: String,
      color: String,
      quantity: Number,
      price: Number,
      image1: String,
    },
    priceDifference: { type: Number, default: 0 },
    reason: { type: String, trim: true, required: true },
    comments: { type: String, trim: true },
    images: { type: [String], default: [] },
    status: {
      type: String,
      enum: [
        "Requested",
        "Approved",
        "Pickup Scheduled",
        "Received",
        "Quality Check",
        "Replacement Shipped",
        "Delivered",
        "Rejected",
        "Cancelled",
      ],
      default: "Requested",
    },
    rejectionReason: { type: String, trim: true },
    inspectionNote: { type: String, trim: true },
    condition: { type: String, enum: ["", "good", "damaged"], default: "" },
    replacementReserved: { type: Boolean, default: false },
    originalRestocked: { type: Boolean, default: false },
    replacementOrderId: { type: String },
    history: { type: [historyEventSchema], default: [] },
    requestedAt: { type: Number, required: true },
  },
  { _id: true, timestamps: true },
);

const orderScheme = new mongoose.Schema(
  {
    gatewayOrder: { type: String, index: true },
    paymentId: String,
    userId: {
      type: String,
      required: true,
    },
    items: {
      type: Array,
      required: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    address: {
      type: Object,
      required: true,
    },
    status: {
      type: String,
      required: true,
      default: "Order Placed",
    },
    orderStatus: {
      type: String,
    },
    paymentMethod: {
      type: String,
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: [
        "PENDING",
        "COD_PENDING",
        "PAID",
        "FAILED",
        "EXPIRED",
        "REFUNDED",
        "PARTIALLY_REFUNDED",
      ],
      default: "PENDING",
    },
    payment: {
      type: Boolean,
      required: true,
      default: false,
    },
    subtotal: {
      type: Number,
    },
    shippingFee: {
      type: Number,
      default: 0,
    },
    paidAt: {
      type: Number,
    },
    paymentExpiresAt: {
      type: Number,
    },
    cashCollectedBy: {
      type: String,
    },
    processedWebhookEvents: {
      type: [String],
      default: [],
    },
    date: {
      type: Number,
      required: true,
    },
    stockReserved: {
      type: Boolean,
      default: false,
    },
    stockDeducted: {
      type: Boolean,
    },
    refundedAmount: {
      type: Number,
      default: 0,
    },
    refundStatus: {
      type: String,
      enum: ["none", "pending", "partial", "processed", "failed"],
      default: "none",
    },
    refunds: {
      type: [refundEntrySchema],
      default: [],
    },
    cancellations: {
      type: [cancellationEntrySchema],
      default: [],
    },
    cancelReason: {
      type: String,
      trim: true,
    },
    cancelledAt: {
      type: Number,
    },
    returnReason: {
      type: String,
      trim: true,
    },
    returnRequestedAt: {
      type: Number,
    },
    returnInspectionStatus: {
      type: String,
      enum: ["none", "pending", "approved", "rejected"],
      default: "none",
    },
    returnInspectedAt: {
      type: Number,
    },
    returnInspectionNote: {
      type: String,
      trim: true,
    },
    deliveredAt: {
      type: Number,
    },
    originalOrderId: {
      type: String,
      index: true,
    },
    isExchangeReplacement: {
      type: Boolean,
      default: false,
    },
    returns: {
      type: [returnRequestSchema],
      default: [],
    },
    exchanges: {
      type: [exchangeRequestSchema],
      default: [],
    },
    invoiceNumber: {
      type: String,
      unique: true,
      sparse: true,
    },
    invoiceIssuedAt: {
      type: Number,
    },
    invoiceSnapshot: {
      type: Object,
    },
  },
  { timestamps: true },
);

export const Order = mongoose.model("Order", orderScheme);
