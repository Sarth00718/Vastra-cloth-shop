const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];
const TENS = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
];

function twoDigits(n) {
  if (n < 20) return ONES[n];
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? " " + ONES[n % 10] : ""}`;
}

function threeDigits(n) {
  const h = Math.floor(n / 100);
  const rem = n % 100;
  return `${h ? ONES[h] + " Hundred" : ""}${h && rem ? " " : ""}${rem ? twoDigits(rem) : ""}`;
}

export function amountToWordsINR(amount) {
  const num = Number(amount || 0);
  if (!Number.isFinite(num) || num <= 0) return "Zero Rupees Only";

  const totalPaise = Math.round(num * 100);
  let rupees = Math.floor(totalPaise / 100);
  const paise = totalPaise % 100;

  const parts = [];
  const crore = Math.floor(rupees / 10000000);
  rupees %= 10000000;
  const lakh = Math.floor(rupees / 100000);
  rupees %= 100000;
  const thousand = Math.floor(rupees / 1000);
  rupees %= 1000;

  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rupees) parts.push(threeDigits(rupees));

  const rupeeText = parts.length ? `${parts.join(" ")} Rupees` : "Zero Rupees";
  const paiseText = paise ? ` and ${twoDigits(paise)} Paise` : "";
  return `${rupeeText}${paiseText} Only`;
}

export function getBusinessConfig(storefrontDoc) {
  return {
    brand: process.env.BUSINESS_NAME || storefrontDoc?.brand || "VASTRA",
    tagline: process.env.BUSINESS_TAGLINE || "Indian Traditional Wear",
    address: process.env.BUSINESS_ADDRESS || "Surat, Gujarat, India",
    email:
      process.env.BUSINESS_EMAIL ||
      storefrontDoc?.support ||
      process.env.CONTACT_EMAIL ||
      "support@vastra.in",
    phone: process.env.BUSINESS_PHONE || "",
    gstin: process.env.BUSINESS_GSTIN || "",
    gstRate: Math.max(0, Number(process.env.BUSINESS_GST_RATE) || 0),
    invoicePrefix: process.env.INVOICE_PREFIX || "INV",
  };
}

export function buildInvoiceSnapshot(order, business, invoiceNumber, issuedAt = Date.now()) {
  const items = (order.items || []).map((item, idx) => {
    const qty = Number(item.quantity || 1);
    const unitPrice = Number(item.price || 0);
    const lineTotal = Math.round(unitPrice * qty * 100) / 100;
    const sku =
      item.sku ||
      `VSR-${String(item._id || idx).slice(-6).toUpperCase()}`;
    return {
      _id: String(item._id || ""),
      sku,
      name: item.name || "Garment",
      size: item.size || "-",
      color: item.color || "-",
      quantity: qty,
      cancelledQuantity: Number(item.cancelledQuantity || 0),
      unitPrice,
      lineTotal,
    };
  });

  const subtotal =
    order.subtotal !== undefined
      ? Number(order.subtotal)
      : Math.round(items.reduce((s, i) => s + i.lineTotal, 0) * 100) / 100;
  const discount = Number(order.discount || 0);
  const shippingFee =
    order.shippingFee !== undefined
      ? Number(order.shippingFee)
      : Math.max(0, Math.round((Number(order.amount || 0) - subtotal + discount) * 100) / 100);
  const grandTotal = Number(order.amount || 0);

  // Tax-inclusive GST extraction so grandTotal matches actual paid amount.
  const gstRate = Number(business?.gstRate || 0);
  const taxableValue =
    gstRate > 0
      ? Math.round((grandTotal / (1 + gstRate / 100)) * 100) / 100
      : grandTotal;
  const gstTotal =
    gstRate > 0 ? Math.round((grandTotal - taxableValue) * 100) / 100 : 0;
  const cgst = Math.round((gstTotal / 2) * 100) / 100;
  const sgst = Math.round((gstTotal - cgst) * 100) / 100;

  return {
    invoiceNumber,
    issuedAt,
    orderId: String(order._id),
    orderDate: order.date,
    business: { ...business },
    customer: {
      name: `${order.address?.firstName || ""} ${order.address?.lastName || ""}`.trim() || "Customer",
      email: order.address?.email || "",
      phone: order.address?.phone || "",
    },
    billingAddress: { ...(order.billingAddress || order.address || {}) },
    shippingAddress: { ...(order.address || {}) },
    items,
    subtotal,
    discount,
    shippingFee,
    gstRate,
    taxableValue,
    cgst,
    sgst,
    gstTotal,
    grandTotal,
    amountInWords: amountToWordsINR(grandTotal),
    payment: {
      method: order.paymentMethod || "COD",
      status:
        order.paymentStatus ||
        (order.payment
          ? "PAID"
          : order.paymentMethod === "COD"
            ? "COD_PENDING"
            : "PENDING"),
      paidAt: order.paidAt || null,
      transactionId: order.paymentId || order.gatewayOrder || "",
    },
  };
}
