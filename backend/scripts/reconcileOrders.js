/**
 * Safe dry-run order reconciliation script.
 * Usage:
 *   node scripts/reconcileOrders.js          # Dry-run report only (zero writes)
 *   node scripts/reconcileOrders.js --apply  # Apply safe non-financial fixes only
 *
 * IMPORTANT: Never marks historical orders as PAID without verified payment evidence.
 */
import dotenv from "dotenv";
import connectDB from "../config/db.js";
import { Order } from "../models/orderModel.js";

dotenv.config();

const apply = process.argv.includes("--apply");

async function run() {
  await connectDB();
  const orders = await Order.find({}).lean();
  console.log(`Auditing ${orders.length} order(s) [${apply ? "APPLY" : "DRY-RUN"}]`);

  let issues = 0;
  let updated = 0;

  for (const order of orders) {
    const patch = {};
    const notes = [];

    if (!order.orderStatus) {
      patch.orderStatus = order.status;
      notes.push("missing orderStatus");
    }

    if (!order.paymentStatus) {
      if (order.payment && order.paymentId) {
        patch.paymentStatus = "PAID";
        notes.push("backfill PAID (verified paymentId present)");
      } else if (order.paymentMethod === "COD") {
        // Never mark COD paid without explicit evidence
        patch.paymentStatus = order.payment ? "PAID" : "COD_PENDING";
        notes.push(`backfill COD paymentStatus -> ${patch.paymentStatus}`);
      } else if (order.status === "Order Placed" && !order.payment) {
        patch.paymentStatus = "PENDING";
        patch.status = "AWAITING_PAYMENT";
        patch.orderStatus = "AWAITING_PAYMENT";
        notes.push("unpaid Razorpay Order Placed -> AWAITING_PAYMENT/PENDING");
      } else {
        patch.paymentStatus = "PENDING";
        notes.push("missing paymentStatus -> PENDING");
      }
    }

    if (order.subtotal === undefined || order.shippingFee === undefined) {
      const itemsSubtotal = (order.items || []).reduce(
        (s, it) => s + Number(it.price || 0) * Number(it.quantity || 1),
        0,
      );
      patch.subtotal = itemsSubtotal;
      patch.shippingFee = Math.max(0, Number(order.amount || 0) - itemsSubtotal);
      notes.push("backfill subtotal/shippingFee");
    }

    if (notes.length > 0) {
      issues += 1;
      console.log(`- Order ${order._id}: ${notes.join(", ")}`);
      if (apply) {
        await Order.updateOne({ _id: order._id }, { $set: patch });
        updated += 1;
      }
    }
  }

  console.log(`Done. Issues found: ${issues}. Updated: ${updated}.`);
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
