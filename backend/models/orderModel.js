import mongoose from "mongoose";

const orderScheme = new mongoose.Schema({
    gatewayOrder: { type: String, index: true },
    paymentId: String,
    userId: {
        type: String,
        required: true
    },
    items: {
        type: Array,
        required: true
    },
    amount: {
        type: Number,
        required: true
    },
    address: {
        type: Object,
        required: true
    },
    status: {
        type: String,
        required: true,
        default: 'Order Placed'
    },
    paymentMethod: {
        type: String,
        required: true
    },
    payment: {
        type: Boolean,
        required: true,
        default: false
    },
    date: {
        type: Number,
        required: true
    },
    cancelReason: {
        type: String,
        trim: true
    },
    cancelledAt: {
        type: Number
    },
    returnReason: {
        type: String,
        trim: true
    },
    returnRequestedAt: {
        type: Number
    }
}, { timestamps: true });

export const Order = mongoose.model('Order', orderScheme);
