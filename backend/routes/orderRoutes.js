import express from "express";
import {
  placeOrder,
  placeOrderRazor,
  verifyRazorpay,
  userOrder,
  getOrderById,
  cancelOrder,
  returnOrder,
  retryPayment,
  checkPaymentStatus,
  allOrders,
  updateStatus,
  getAnalytics,
  listRefunds,
  inspectReturn,
  initiateAdminRefund,
  confirmCodRefund,
  retryRefund,
  reconcileRefund,
} from "../controllers/orderController.js";
import isAuth from '../middlewares/isAuth.js';
import adminAuth from '../middlewares/adminAuth.js';
import {
  downloadCustomerInvoice,
  downloadAdminInvoice,
} from '../controllers/invoiceController.js';

const router = express.Router();

// User routes
router.post("/place", isAuth, placeOrder);
router.post("/razorpay", isAuth, placeOrderRazor);
router.post("/verifyrazorpay", isAuth, verifyRazorpay);
router.get("/userorders", isAuth, userOrder);

// Admin routes (named paths before /:orderId)
router.post("/allorder", adminAuth, allOrders);
router.post("/updatestatus", adminAuth, updateStatus);
router.get("/analytics", adminAuth, getAnalytics);
router.get("/admin/refunds", adminAuth, listRefunds);
router.get("/admin/:orderId/invoice", adminAuth, downloadAdminInvoice);
router.post("/:orderId/return/inspect", adminAuth, inspectReturn);
router.post("/:orderId/refund", adminAuth, initiateAdminRefund);
router.post("/:orderId/refund/:refundId/confirm", adminAuth, confirmCodRefund);
router.post("/:orderId/refund/:refundId/retry", adminAuth, retryRefund);
router.post("/:orderId/refund/:refundId/reconcile", adminAuth, reconcileRefund);

// User order actions
router.get("/:orderId", isAuth, getOrderById);
router.get("/:orderId/invoice", isAuth, downloadCustomerInvoice);
router.post("/:orderId/retry-payment", isAuth, retryPayment);
router.post("/:orderId/check-payment", isAuth, checkPaymentStatus);
router.post("/:orderId/cancel", isAuth, cancelOrder);
router.post("/:orderId/return", isAuth, returnOrder);

export default router;
