import express from "express";
import {
  getPolicy,
  updatePolicy,
  uploadEvidence,
  createReturn,
  createExchange,
  cancelExchange,
  listAfterSales,
  updateReturnStatus,
  updateExchangeStatus,
} from "../controllers/afterSalesController.js";
import isAuth from "../middlewares/isAuth.js";
import adminAuth from "../middlewares/adminAuth.js";
import upload from "../middlewares/multer.js";

const router = express.Router();

// Public policy
router.get("/policy", getPolicy);

// Customer routes
router.post("/upload", isAuth, upload.array("images", 4), uploadEvidence);
router.post("/:orderId/return", isAuth, createReturn);
router.post("/:orderId/exchange", isAuth, createExchange);
router.post("/:orderId/exchange/:exchangeId/cancel", isAuth, cancelExchange);

// Admin routes
router.get("/admin", adminAuth, listAfterSales);
router.put("/admin/policy", adminAuth, updatePolicy);
router.post("/admin/:orderId/return/:returnId/status", adminAuth, updateReturnStatus);
router.post("/admin/:orderId/exchange/:exchangeId/status", adminAuth, updateExchangeStatus);

export default router;
