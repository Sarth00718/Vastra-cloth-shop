import { Order } from "../models/orderModel.js";
import { Storefront } from "../models/storefront.js";
import { nextInvoiceNumber } from "../models/counterModel.js";
import { asyncHandler } from "../middlewares/errorHandler.js";
import { sendError } from "../utils/apiResponse.js";
import { getBusinessConfig, buildInvoiceSnapshot } from "../utils/invoice.js";
import { renderInvoicePDF } from "../services/invoicePdf.js";

async function serveInvoice(req, res, { isAdmin = false } = {}) {
  const { orderId } = req.params;
  if (!/^[a-f0-9]{24}$/i.test(orderId)) {
    return sendError(res, "Invalid order ID", 400);
  }

  const filter = isAdmin ? { _id: orderId } : { _id: orderId, userId: req.userId };
  let order = await Order.findOne(filter).lean();
  if (!order) return sendError(res, "Order not found", 404);

  if (
    order.paymentMethod === "Razorpay" &&
    !order.payment &&
    order.paymentStatus !== "PAID" &&
    ["AWAITING_PAYMENT", "PAYMENT_EXPIRED"].includes(order.status)
  ) {
    return sendError(
      res,
      "Invoice is unavailable until online payment is confirmed",
      400,
    );
  }

  // Assign an immutable invoice number & snapshot exactly once
  let snapshot = order.invoiceSnapshot;
  if (!snapshot || !order.invoiceNumber) {
    const storefrontDoc = await Storefront.findById("main")
      .select("brand support")
      .lean();
    const business = getBusinessConfig(storefrontDoc);
    const invoiceNumber = await nextInvoiceNumber(business.invoicePrefix);
    const issuedAt = Date.now();
    const built = buildInvoiceSnapshot(order, business, invoiceNumber, issuedAt);

    const updated = await Order.findOneAndUpdate(
      { _id: order._id, invoiceNumber: { $exists: false } },
      {
        $set: {
          invoiceNumber,
          invoiceIssuedAt: issuedAt,
          invoiceSnapshot: built,
        },
      },
      { new: true },
    ).lean();

    if (updated?.invoiceSnapshot) {
      order = updated;
      snapshot = updated.invoiceSnapshot;
    } else {
      // Concurrent request won the race — reuse its snapshot
      const latest = await Order.findById(order._id).lean();
      order = latest;
      snapshot = latest.invoiceSnapshot;
    }
  }

  const safeFile = String(snapshot.invoiceNumber || orderId).replace(
    /[^\w-]/g,
    "_",
  );
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="VASTRA-${safeFile}.pdf"`,
  );
  res.setHeader("Cache-Control", "private, max-age=300");

  renderInvoicePDF(snapshot, order, res);
}

export const downloadCustomerInvoice = asyncHandler(async (req, res) =>
  serveInvoice(req, res, { isAdmin: false }),
);

export const downloadAdminInvoice = asyncHandler(async (req, res) =>
  serveInvoice(req, res, { isAdmin: true }),
);
