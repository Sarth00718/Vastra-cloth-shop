import test from "node:test";
import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import { amountToWordsINR, buildInvoiceSnapshot } from "./invoice.js";
import { renderInvoicePDF } from "../services/invoicePdf.js";

test("amountToWordsINR formats Indian numbering system cleanly", () => {
  assert.equal(amountToWordsINR(0), "Zero Rupees Only");
  assert.equal(amountToWordsINR(1250), "One Thousand Two Hundred Fifty Rupees Only");
  assert.equal(
    amountToWordsINR(105420.5),
    "One Lakh Five Thousand Four Hundred Twenty Rupees and Fifty Paise Only",
  );
});

test("buildInvoiceSnapshot computes tax-inclusive GST and preserves order values", () => {
  const order = {
    _id: "507f1f77bcf86cd799439011",
    date: Date.now(),
    paymentMethod: "Razorpay",
    paymentStatus: "PAID",
    payment: true,
    paymentId: "pay_test123",
    subtotal: 2000,
    shippingFee: 0,
    amount: 2000,
    address: {
      firstName: "Aarav",
      lastName: "Shah",
      email: "aarav@example.com",
      street: "12 Ring Road",
      city: "Surat",
      state: "Gujarat",
      pinCode: "395002",
      country: "India",
      phone: "9876543210",
    },
    items: [
      { _id: "507f1f77bcf86cd799439022", name: "Banarasi Saree", size: "Free size", color: "Maroon", quantity: 1, price: 2000 },
    ],
  };

  const snap = buildInvoiceSnapshot(
    order,
    { brand: "VASTRA", gstRate: 12, address: "Surat, Gujarat" },
    "INV-202612-0001",
  );
  assert.equal(snap.invoiceNumber, "INV-202612-0001");
  assert.equal(snap.grandTotal, 2000);
  assert.equal(Math.round((snap.taxableValue + snap.cgst + snap.sgst) * 100) / 100, 2000);
  assert.equal(snap.items[0].sku, "VSR-439022");
});

test("renderInvoicePDF generates a valid multi-page PDF buffer", async () => {
  const items = Array.from({ length: 24 }, (_, idx) => ({
    _id: `507f1f77bcf86cd79943${String(idx).padStart(4, "0")}`,
    name: `Embroidered Kurta Set #${idx + 1}`,
    size: "L",
    color: "Ivory",
    quantity: 1,
    price: 1500,
  }));
  const order = {
    _id: "507f1f77bcf86cd799439099",
    date: Date.now(),
    paymentMethod: "Razorpay",
    paymentStatus: "PAID",
    payment: true,
    paymentId: "pay_multi",
    refundedAmount: 1500,
    subtotal: 36000,
    shippingFee: 0,
    amount: 36000,
    address: {
      firstName: "Priya",
      lastName: "Patel",
      street: "45 MG Road",
      city: "Ahmedabad",
      state: "Gujarat",
      pinCode: "380009",
      country: "India",
      phone: "9988776655",
    },
    items,
    refunds: [
      { amount: 1500, method: "Razorpay", status: "processed", refundId: "rfnd_123" },
    ],
  };

  const snap = buildInvoiceSnapshot(order, { brand: "VASTRA", gstRate: 5 }, "INV-202612-0002");
  const stream = new PassThrough();
  const chunks = [];
  stream.on("data", (c) => chunks.push(c));

  const finished = new Promise((resolve) => stream.on("end", resolve));
  renderInvoicePDF(snap, order, stream);
  await finished;

  const pdf = Buffer.concat(chunks);
  assert.ok(pdf.length > 2000, "PDF output should be non-trivial");
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
});
