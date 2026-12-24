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
    paymentMethod: {
      type: String,
      required: true,
    },
    payment: {
      type: Boolean,
      required: true,
      default: false,
    },
    date: {
      type: Number,
      required: true,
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
  },
  { timestamps: true },
);

export const Order = mongoose.model("Order", orderScheme);
