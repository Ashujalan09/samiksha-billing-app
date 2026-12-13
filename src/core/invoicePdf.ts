import { jsPDF } from 'jspdf';
import type { BillingDatabase, SaleRecord } from '../types/billing';
import type { StockItemSummary } from './ledger';
import { getCustomerPreviousBalance } from './ledger';
import { fmtDate } from './formatters';

export interface GeneratedInvoicePdf {
  blob: Blob;
  file: File;
  filename: string;
}

export function sanitizeBillFilename(billNo: string): string {
  const safe = (billNo || 'bill').trim().replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-|-$/g, '');
  return `Invoice_${safe || 'bill'}.pdf`;
}

export function buildWhatsAppInvoiceText(sale: SaleRecord, db: BillingDatabase): string {
  const items = sale.items || [];
  const subtotal = items.reduce((s, it) => s + Number(it.qty || 0) * Number(it.price || 0), 0);
  const discount = Number(sale.discount || 0);
  const net = subtotal - discount;
  const previousBalance = getCustomerPreviousBalance(
    db.sales,
    sale.customer,
    sale.mobile,
    sale.id,
    sale.billNo,
    sale.date
  );
  const totalReceivable = net + previousBalance;
  const received = Number(sale.received || 0);
  const due = Math.max(0, totalReceivable - received);

  const lines = items.map(
    (it, i) =>
      `${i + 1}. ${it.item} - ${it.qty} x Rs.${Number(it.price).toFixed(2)} = Rs.${(
        Number(it.qty) * Number(it.price)
      ).toFixed(2)}`
  );

  return `Hello${sale.customer ? ` ${sale.customer}` : ''}, Thank you for shopping at ${
    db.shopProps.shopName
  }.\n\nBill No: ${sale.billNo} (${fmtDate(sale.date)})\n${lines.join(
    '\n'
  )}\nSub Total: Rs.${subtotal.toFixed(2)}${
    discount ? `\nDiscount: Rs.${discount.toFixed(2)}` : ''
  }\n${previousBalance > 0.01 ? 'Current Bill Net' : 'Net Total'}: Rs.${net.toFixed(2)}${
    previousBalance > 0.01
      ? `\nPrevious Balance: + Rs.${previousBalance.toFixed(
          2
        )}\nTotal Receivable: Rs.${totalReceivable.toFixed(2)}`
      : ''
  }\nReceived (${sale.mode}): Rs.${received.toFixed(2)}\n${
    previousBalance > 0.01 ? 'Balance Payable' : 'Balance Due'
  }: Rs.${due.toFixed(
    2
  )}\n\nPlease find your PDF invoice attached. Goods once sold will be exchanged within 3 days with original bill. Thank you!`;
}

export function generateInvoicePdf(
  sale: SaleRecord,
  db: BillingDatabase,
  stockMap: Record<string, StockItemSummary>,
  quarter = false
): GeneratedInvoicePdf {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: quarter ? 'a6' : 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = quarter ? 7 : 14;
  const contentWidth = pageWidth - margin * 2;
  const scale = quarter ? 0.72 : 1;

  let y = margin + 4;

  // Outer border frame
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.5);
  doc.rect(margin - 2, margin - 2, contentWidth + 4, pageHeight - (margin - 2) * 2);

  // Header: Optional Logo + Shop Details
  const logoSize = quarter ? 11 : 16;
  let textX = margin + 2;
  if (db.shopProps.logoUrl && db.shopProps.logoUrl.startsWith('data:image/')) {
    try {
      const fmtMatch = db.shopProps.logoUrl.match(/^data:image\/(png|jpeg|jpg|webp)/i);
      const imgType = fmtMatch ? fmtMatch[1].toUpperCase().replace('JPG', 'JPEG') : 'PNG';
      doc.addImage(db.shopProps.logoUrl, imgType, margin + 2, y - 1, logoSize, logoSize);
      textX = margin + logoSize + 5;
    } catch {
      // Ignore logo if format cannot be decoded by jsPDF
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17 * scale);
  doc.setTextColor(159, 18, 57); // Rose-800 accent
  doc.text(db.shopProps.shopName || 'Samiksha Ladies Fashion', textX, y + 4 * scale);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8 * scale);
  doc.setTextColor(30, 41, 59);
  doc.text(
    'Affordable Prices, Beautiful Fashion, Fixed Price, No Bargaining, Only Happiness',
    textX,
    y + 8.5 * scale,
    { maxWidth: contentWidth - (textX - margin) - 2 }
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8 * scale);
  doc.setTextColor(71, 85, 105);
  const addressLines = doc.splitTextToSize(
    db.shopProps.address || '',
    contentWidth - (textX - margin) - 2
  );
  doc.text(addressLines, textX, y + 12.5 * scale);

  const afterAddrY = y + 12.5 * scale + addressLines.length * (3.6 * scale);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  const contactLine = `Mobile: ${db.shopProps.mobile || '-'}${
    db.shopProps.showGstin && db.shopProps.gstin ? `  |  GSTIN: ${db.shopProps.gstin}` : ''
  }`;
  doc.text(contactLine, textX, afterAddrY);

  y = Math.max(y + logoSize + 2, afterAddrY + 3.5);
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageWidth - margin, y);
  y += 5 * scale;

  // Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11 * scale);
  doc.setTextColor(15, 23, 42);
  doc.text('RETAIL TAX INVOICE', pageWidth / 2, y, { align: 'center' });
  y += 4 * scale;

  // Bill No & Date Box
  const barHeight = 7 * scale;
  doc.setLineWidth(0.3);
  doc.rect(margin, y, contentWidth, barHeight);
  doc.setFontSize(9 * scale);
  doc.text(`Bill No: ${sale.billNo}`, margin + 2.5, y + 4.7 * scale);
  doc.text(`Date: ${fmtDate(sale.date)}`, pageWidth - margin - 2.5, y + 4.7 * scale, {
    align: 'right',
  });
  y += barHeight + 4 * scale;

  // Customer Details
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5 * scale);
  doc.text(`Customer: ${sale.customer || '-'}`, margin + 1, y);
  doc.text(`Mobile: ${sale.mobile || '-'}`, pageWidth - margin - 1, y, { align: 'right' });
  y += 4.5 * scale;

  // Items Table Header
  const colSr = margin + 4;
  const colItem = margin + 12 * scale;
  const colQty = pageWidth - margin - 50 * scale;
  const colRate = pageWidth - margin - 26 * scale;
  const colAmt = pageWidth - margin - 2;

  const drawTableHeader = (topY: number) => {
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, topY, contentWidth, 6.5 * scale, 'F');
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, topY, pageWidth - margin, topY);
    doc.line(margin, topY + 6.5 * scale, pageWidth - margin, topY + 6.5 * scale);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8 * scale);
    doc.setTextColor(51, 65, 85);
    const textY = topY + 4.4 * scale;
    doc.text('Sr.', colSr, textY, { align: 'center' });
    doc.text('Item', colItem, textY);
    doc.text('Qty', colQty, textY, { align: 'center' });
    doc.text('Rate', colRate, textY, { align: 'right' });
    doc.text('Amount', colAmt, textY, { align: 'right' });
    return topY + 6.5 * scale;
  };

  y = drawTableHeader(y);

  // Items Rows
  const items = sale.items || [];
  let subtotal = 0;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2 * scale);
  doc.setTextColor(15, 23, 42);

  items.forEach((it, idx) => {
    const qty = Number(it.qty || 0);
    const price = Number(it.price || 0);
    const amount = qty * price;
    subtotal += amount;

    const isCustomMrp = stockMap[(it.item || '').trim()]?.isCustomMrp ?? false;
    const label = `${it.item}${isCustomMrp ? ' (MRP)' : ''}`;
    const maxItemWidth = colQty - colItem - 8 * scale;
    const itemLines = doc.splitTextToSize(label, maxItemWidth);
    const rowHeight = Math.max(6 * scale, itemLines.length * 4 * scale + 2 * scale);

    // Page break guard if near bottom
    if (y + rowHeight > pageHeight - margin - 42 * scale) {
      doc.addPage();
      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.5);
      doc.rect(margin - 2, margin - 2, contentWidth + 4, pageHeight - (margin - 2) * 2);
      y = drawTableHeader(margin + 2);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2 * scale);
      doc.setTextColor(15, 23, 42);
    }

    const textY = y + 4.2 * scale;
    doc.text(String(idx + 1), colSr, textY, { align: 'center' });
    doc.text(itemLines, colItem, textY);
    doc.text(String(qty), colQty, textY, { align: 'center' });
    doc.text(price.toFixed(2), colRate, textY, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.text(amount.toFixed(2), colAmt, textY, { align: 'right' });
    doc.setFont('helvetica', 'normal');

    y += rowHeight;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(margin, y, pageWidth - margin, y);
  });

  y += 3.5 * scale;

  // Totals Box
  const discount = Number(sale.discount || 0);
  const net = subtotal - discount;
  const previousBalance = getCustomerPreviousBalance(
    db.sales,
    sale.customer,
    sale.mobile,
    sale.id,
    sale.billNo,
    sale.date
  );
  const totalReceivable = net + previousBalance;
  const received = Number(sale.received || 0);
  const due = Math.max(0, totalReceivable - received);

  const summaryRows: { label: string; value: string; bold?: boolean }[] = [
    { label: 'Sub Total', value: `Rs. ${subtotal.toFixed(2)}` },
    ...(discount > 0 ? [{ label: 'Discount', value: `- Rs. ${discount.toFixed(2)}` }] : []),
    {
      label: previousBalance > 0.01 ? 'Current Bill Net' : 'Net Total',
      value: `Rs. ${net.toFixed(2)}`,
      bold: true,
    },
    ...(previousBalance > 0.01
      ? [
          { label: 'Previous Balance', value: `+ Rs. ${previousBalance.toFixed(2)}` },
          { label: 'Total Receivable', value: `Rs. ${totalReceivable.toFixed(2)}`, bold: true },
        ]
      : []),
    { label: `Received (${sale.mode})`, value: `Rs. ${received.toFixed(2)}` },
    {
      label: previousBalance > 0.01 ? 'Balance Payable' : 'Balance / Due',
      value: `Rs. ${due.toFixed(2)}`,
      bold: true,
    },
  ];

  const boxHeight = summaryRows.length * (5 * scale) + 3 * scale;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.3);
  doc.rect(margin, y, contentWidth, boxHeight);

  let rowY = y + 4.5 * scale;
  summaryRows.forEach((row) => {
    doc.setFont('helvetica', row.bold ? 'bold' : 'normal');
    doc.setFontSize((row.bold ? 9.2 : 8.5) * scale);
    doc.setTextColor(15, 23, 42);
    doc.text(row.label, margin + 2.5, rowY);
    doc.text(row.value, pageWidth - margin - 2.5, rowY, { align: 'right' });
    rowY += 5 * scale;
  });

  y += boxHeight + 7 * scale;

  // Footer
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5 * scale);
  doc.setTextColor(15, 23, 42);
  doc.text(`Thank you for shopping at ${db.shopProps.shopName}!`, pageWidth / 2, y, {
    align: 'center',
  });
  y += 4 * scale;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5 * scale);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Goods once sold will be exchanged within 3 days with original bill.',
    pageWidth / 2,
    y,
    { align: 'center' }
  );
  y += 8 * scale;

  doc.text('Authorized Signatory', pageWidth - margin - 2, y, { align: 'right' });

  const filename = sanitizeBillFilename(sale.billNo);
  const blob = doc.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });

  return { blob, file, filename };
}
