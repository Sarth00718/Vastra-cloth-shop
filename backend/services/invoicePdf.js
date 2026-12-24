import PDFDocument from "pdfkit";
import fs from "fs";

const MAROON = "#7A1025";
const DEEP = "#420C18";
const GOLD = "#B78A43";
const IVORY = "#FCFAF6";
const LINE = "#E4D8C5";
const INK = "#1F1414";
const MUTED = "#6B5B53";

function resolveUnicodeFont() {
  const candidates = [
    process.env.INVOICE_FONT_PATH,
    "C:\\Windows\\Fonts\\arial.ttf",
    "C:\\Windows\\Fonts\\segoeui.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
  ].filter(Boolean);

  for (const path of candidates) {
    try {
      if (fs.existsSync(path)) return path;
    } catch {
      // skip
    }
  }
  return null;
}

function formatMoney(amount, hasRupeeGlyph) {
  const n = Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return hasRupeeGlyph ? `₹${n}` : `Rs. ${n}`;
}

function drawLotus(doc, cx, cy, size = 18) {
  const s = size / 30;
  doc.save().translate(cx, cy).scale(s).lineWidth(1.4).strokeColor(GOLD);
  doc
    .moveTo(0, 12)
    .quadraticCurveTo(-12, 0, 0, -14)
    .quadraticCurveTo(12, 0, 0, 12)
    .stroke();
  doc
    .moveTo(0, 12)
    .quadraticCurveTo(-14, 9, -12, -8)
    .quadraticCurveTo(0, -3, 0, 12)
    .stroke();
  doc
    .moveTo(0, 12)
    .quadraticCurveTo(14, 9, 12, -8)
    .quadraticCurveTo(0, -3, 0, 12)
    .stroke();
  doc.restore();
}

function formatAddressLines(addr = {}) {
  const lines = [];
  const name = `${addr.firstName || ""} ${addr.lastName || ""}`.trim();
  if (name) lines.push(name);
  if (addr.street) lines.push(addr.street);
  const cityLine = [addr.city, addr.state].filter(Boolean).join(", ");
  if (cityLine || addr.pinCode) {
    lines.push(`${cityLine}${addr.pinCode ? ` - ${addr.pinCode}` : ""}`);
  }
  if (addr.country) lines.push(addr.country);
  if (addr.phone) lines.push(`Phone: +91 ${addr.phone}`);
  return lines;
}

export function renderInvoicePDF(snapshot, liveOrder, outputStream) {
  const doc = new PDFDocument({ size: "A4", margin: 40, bufferPages: true });
  doc.pipe(outputStream);

  const fontPath = resolveUnicodeFont();
  const hasRupeeGlyph = Boolean(fontPath);
  if (fontPath) {
    doc.registerFont("Body", fontPath);
  }
  const bodyFont = fontPath ? "Body" : "Helvetica";
  const boldFont = fontPath ? "Body" : "Helvetica-Bold";

  const pageWidth = doc.page.width - 80;
  const left = 40;
  const right = doc.page.width - 40;

  // Top maroon brand strip
  doc.rect(0, 0, doc.page.width, 8).fill(MAROON);
  doc.rect(0, 8, doc.page.width, 2).fill(GOLD);

  // Header
  drawLotus(doc, left + 16, 46, 22);
  doc
    .font(boldFont)
    .fontSize(24)
    .fillColor(MAROON)
    .text(snapshot.business.brand || "VASTRA", left + 42, 30, {
      characterSpacing: 3,
    });
  doc
    .font(bodyFont)
    .fontSize(8.5)
    .fillColor(GOLD)
    .text(
      (snapshot.business.tagline || "INDIAN TRADITIONAL WEAR").toUpperCase(),
      left + 43,
      58,
      { characterSpacing: 1.5 },
    );

  // Business contact line
  const bizMeta = [
    snapshot.business.address,
    snapshot.business.email,
    snapshot.business.phone,
    snapshot.business.gstin ? `GSTIN: ${snapshot.business.gstin}` : "",
  ]
    .filter(Boolean)
    .join("  |  ");
  doc.font(bodyFont).fontSize(8).fillColor(MUTED).text(bizMeta, left, 78);

  // Invoice metadata box on right
  doc
    .font(boldFont)
    .fontSize(13)
    .fillColor(DEEP)
    .text("TAX INVOICE", right - 200, 30, { width: 200, align: "right" });
  doc.font(bodyFont).fontSize(8.5).fillColor(INK);
  doc.text(`Invoice No: ${snapshot.invoiceNumber}`, right - 200, 48, {
    width: 200,
    align: "right",
  });
  doc.text(
    `Order ID: #${String(snapshot.orderId).slice(-8).toUpperCase()}`,
    right - 200,
    60,
    { width: 200, align: "right" },
  );
  doc.text(
    `Invoice Date: ${new Date(snapshot.issuedAt).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })}`,
    right - 200,
    72,
    { width: 200, align: "right" },
  );

  // Divider
  doc
    .moveTo(left, 98)
    .lineTo(right, 98)
    .lineWidth(1)
    .strokeColor(LINE)
    .stroke();

  // Customer, Billing & Shipping Columns
  const colY = 112;
  const colW = (pageWidth - 24) / 3;

  doc.font(boldFont).fontSize(8).fillColor(MAROON);
  doc.text("CUSTOMER", left, colY, { characterSpacing: 1 });
  doc.text("BILLING ADDRESS", left + colW + 12, colY, { characterSpacing: 1 });
  doc.text("DELIVERY ADDRESS", left + (colW + 12) * 2, colY, {
    characterSpacing: 1,
  });

  doc.font(bodyFont).fontSize(8.5).fillColor(INK);
  const customerLines = [
    snapshot.customer.name,
    snapshot.customer.email,
    snapshot.customer.phone ? `+91 ${snapshot.customer.phone}` : "",
  ].filter(Boolean);
  doc.text(customerLines.join("\n"), left, colY + 14, { width: colW, lineGap: 2 });
  doc.text(
    formatAddressLines(snapshot.billingAddress).join("\n"),
    left + colW + 12,
    colY + 14,
    { width: colW, lineGap: 2 },
  );
  doc.text(
    formatAddressLines(snapshot.shippingAddress).join("\n"),
    left + (colW + 12) * 2,
    colY + 14,
    { width: colW, lineGap: 2 },
  );

  let y = 196;

  // Table header helper
  const drawTableHeader = (topY) => {
    doc.rect(left, topY, pageWidth, 24).fill(DEEP);
    doc.font(boldFont).fontSize(8).fillColor("#FFFFFF");
    doc.text("ITEM / SKU", left + 8, topY + 8, { width: 205 });
    doc.text("SIZE / COLOUR", left + 215, topY + 8, { width: 85 });
    doc.text("QTY", left + 305, topY + 8, { width: 35, align: "right" });
    doc.text("UNIT PRICE", left + 345, topY + 8, { width: 80, align: "right" });
    doc.text("SUBTOTAL", left + 430, topY + 8, { width: 78, align: "right" });
    return topY + 24;
  };

  y = drawTableHeader(y);

  for (let i = 0; i < snapshot.items.length; i++) {
    const item = snapshot.items[i];
    if (y > 700) {
      doc.addPage();
      y = drawTableHeader(48);
    }

    const rowHeight = 36;
    if (i % 2 === 1) {
      doc.rect(left, y, pageWidth, rowHeight).fill(IVORY);
    }
    doc
      .moveTo(left, y + rowHeight)
      .lineTo(right, y + rowHeight)
      .lineWidth(0.5)
      .strokeColor(LINE)
      .stroke();

    doc.font(boldFont).fontSize(9).fillColor(INK);
    doc.text(item.name, left + 8, y + 7, { width: 205, ellipsis: true });
    doc
      .font(bodyFont)
      .fontSize(7.5)
      .fillColor(MUTED)
      .text(`SKU: ${item.sku}`, left + 8, y + 20, { width: 205 });

    doc
      .font(bodyFont)
      .fontSize(8.5)
      .fillColor(INK)
      .text(`${item.size} / ${item.color}`, left + 215, y + 12, {
        width: 85,
        ellipsis: true,
      });
    doc.text(String(item.quantity), left + 305, y + 12, {
      width: 35,
      align: "right",
    });
    doc.text(formatMoney(item.unitPrice, hasRupeeGlyph), left + 345, y + 12, {
      width: 80,
      align: "right",
    });
    doc.text(formatMoney(item.lineTotal, hasRupeeGlyph), left + 430, y + 12, {
      width: 78,
      align: "right",
    });

    y += rowHeight;
  }

  // Ensure room for totals & payment block
  if (y > 590) {
    doc.addPage();
    y = 48;
  }

  y += 18;

  // Payment summary on left
  const payBoxW = 240;
  doc.rect(left, y, payBoxW, 92).fillAndStroke(IVORY, LINE);
  doc
    .font(boldFont)
    .fontSize(8)
    .fillColor(MAROON)
    .text("PAYMENT DETAILS", left + 12, y + 10, { characterSpacing: 1 });
  doc.font(bodyFont).fontSize(8.5).fillColor(INK);
  doc.text(`Method: ${liveOrder.paymentMethod || snapshot.payment.method}`, left + 12, y + 28);
  const currentPayStatus =
    liveOrder.paymentStatus ||
    (liveOrder.payment ? "PAID" : snapshot.payment.status);
  doc.text(`Status: ${currentPayStatus}`, left + 12, y + 43);
  if (liveOrder.paymentId || snapshot.payment.transactionId) {
    doc.text(
      `Ref: ${liveOrder.paymentId || snapshot.payment.transactionId}`,
      left + 12,
      y + 58,
      { width: payBoxW - 24, ellipsis: true },
    );
  }
  if (liveOrder.paidAt || snapshot.payment.paidAt) {
    doc.text(
      `Paid On: ${new Date(liveOrder.paidAt || snapshot.payment.paidAt).toLocaleDateString("en-IN")}`,
      left + 12,
      y + 73,
    );
  }

  // Totals box on right
  const totX = right - 245;
  let ty = y;
  const drawTotalRow = (label, value, bold = false, color = INK) => {
    doc.font(bold ? boldFont : bodyFont).fontSize(bold ? 10 : 8.5).fillColor(color);
    doc.text(label, totX, ty, { width: 135 });
    doc.text(value, totX + 135, ty, { width: 110, align: "right" });
    ty += bold ? 20 : 15;
  };

  drawTotalRow("Subtotal", formatMoney(snapshot.subtotal, hasRupeeGlyph));
  if (snapshot.discount > 0) {
    drawTotalRow("Discount", `- ${formatMoney(snapshot.discount, hasRupeeGlyph)}`);
  }
  drawTotalRow(
    "Shipping Charges",
    snapshot.shippingFee > 0
      ? formatMoney(snapshot.shippingFee, hasRupeeGlyph)
      : "Free",
  );
  if (snapshot.gstRate > 0) {
    drawTotalRow(
      `CGST (${snapshot.gstRate / 2}% incl.)`,
      formatMoney(snapshot.cgst, hasRupeeGlyph),
    );
    drawTotalRow(
      `SGST (${snapshot.gstRate / 2}% incl.)`,
      formatMoney(snapshot.sgst, hasRupeeGlyph),
    );
  }
  doc
    .moveTo(totX, ty)
    .lineTo(right, ty)
    .lineWidth(1)
    .strokeColor(MAROON)
    .stroke();
  ty += 7;
  drawTotalRow(
    "Grand Total",
    formatMoney(snapshot.grandTotal, hasRupeeGlyph),
    true,
    MAROON,
  );

  y = Math.max(y + 106, ty + 14);

  // Amount in words
  doc.rect(left, y, pageWidth, 28).fill(IVORY);
  doc
    .font(boldFont)
    .fontSize(8)
    .fillColor(MUTED)
    .text("AMOUNT IN WORDS: ", left + 10, y + 9, { continued: true })
    .font(bodyFont)
    .fillColor(INK)
    .text(snapshot.amountInWords);

  y += 40;

  // Adjustment / Credit Note Section for Cancellations & Refunds
  const refunds = liveOrder.refunds || [];
  const cancellations = liveOrder.cancellations || [];
  if (refunds.length > 0 || cancellations.length > 0) {
    if (y > 680) {
      doc.addPage();
      y = 48;
    }
    doc
      .font(boldFont)
      .fontSize(9)
      .fillColor(MAROON)
      .text("ADJUSTMENTS / CREDIT NOTE", left, y, { characterSpacing: 1 });
    y += 16;

    doc.font(bodyFont).fontSize(8.2).fillColor(INK);
    for (const c of cancellations) {
      doc.text(
        `• ${c.type === "full" ? "Full" : "Partial"} Cancellation (${new Date(c.cancelledAt).toLocaleDateString("en-IN")}): ${c.reason || "Cancelled"}`,
        left + 6,
        y,
        { width: pageWidth - 12 },
      );
      y += 13;
    }
    for (const r of refunds) {
      doc.text(
        `• Refund ${formatMoney(r.amount, hasRupeeGlyph)} (${r.method} · ${r.status})${r.refundId ? ` · Ref: ${r.refundId}` : ""}`,
        left + 6,
        y,
        { width: pageWidth - 12 },
      );
      y += 13;
    }
    if (Number(liveOrder.refundedAmount || 0) > 0) {
      const net = Math.max(0, snapshot.grandTotal - Number(liveOrder.refundedAmount));
      doc
        .font(boldFont)
        .fillColor(DEEP)
        .text(
          `Confirmed Refunded: ${formatMoney(liveOrder.refundedAmount, hasRupeeGlyph)}  |  Net Retained: ${formatMoney(net, hasRupeeGlyph)}`,
          left + 6,
          y + 4,
        );
      y += 18;
    }
  }

  // Page numbers & footer on every page
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    doc
      .font(bodyFont)
      .fontSize(7.5)
      .fillColor(MUTED)
      .text(
        `Thank you for shopping with ${snapshot.business.brand || "VASTRA"}. This is a computer-generated invoice.`,
        left,
        doc.page.height - 42,
        { width: pageWidth - 80 },
      );
    doc.text(
      `Page ${i + 1} of ${range.count}`,
      right - 80,
      doc.page.height - 42,
      { width: 80, align: "right" },
    );
  }

  doc.end();
}
