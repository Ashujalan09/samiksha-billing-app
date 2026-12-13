import React, { useState } from 'react';
import { FileDown, Printer, Share2, X } from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { fmtDate } from '../core/formatters';
import { buildWhatsAppInvoiceText, generateInvoicePdf } from '../core/invoicePdf';

const AUTO_WA_PDF_KEY = 'samiksha_auto_whatsapp_pdf';

export const InvoiceModal: React.FC = () => {
  const { invoiceToPrint, setInvoiceToPrint, db, stockMap, notify } = useBilling();
  const [autoShareOnPrint, setAutoShareOnPrint] = useState<boolean>(() => {
    const saved = localStorage.getItem(AUTO_WA_PDF_KEY);
    return saved === null ? true : saved === 'true';
  });
  const [sharingPdf, setSharingPdf] = useState(false);

  if (!invoiceToPrint) return null;

  const { sale, quarter } = invoiceToPrint;
  const items = sale.items || [];
  const subtotal = items.reduce((s, it) => s + Number(it.qty || 0) * Number(it.price || 0), 0);
  const discount = Number(sale.discount || 0);
  const net = subtotal - discount;
  const received = Number(sale.received || 0);
  const due = Math.max(0, net - received);

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadPdf = () => {
    const { blob, filename } = generateInvoicePdf(sale, db, stockMap, quarter);
    triggerDownload(blob, filename);
    notify(`Saved ${filename}`, 'success');
  };

  const sharePdfToWhatsApp = async (skipNativeShare = false) => {
    setSharingPdf(true);
    try {
      const { blob, file, filename } = generateInvoicePdf(sale, db, stockMap, quarter);
      const msg = buildWhatsAppInvoiceText(sale, db);

      // 1. Mobile / Tablet / Supported browsers: native share sheet with PDF attached
      if (
        !skipNativeShare &&
        typeof navigator !== 'undefined' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        try {
          await navigator.share({
            title: `Invoice ${sale.billNo} - ${db.shopProps.shopName}`,
            text: msg,
            files: [file],
          });
          notify('Invoice PDF shared!', 'success');
          return;
        } catch (err: any) {
          if (err?.name === 'AbortError') return;
          // Fall through to download + wa.me if native share fails
        }
      }

      // 2. Desktop fallback: download PDF + open WhatsApp chat with bill summary
      triggerDownload(blob, filename);

      const raw = String(sale.mobile || '').replace(/\D/g, '');
      if (raw.length >= 10) {
        const mob = raw.length === 10 ? `91${raw}` : raw;
        window.open(
          `https://wa.me/${mob}?text=${encodeURIComponent(msg)}`,
          '_blank',
          'noopener,noreferrer'
        );
        notify(`Downloaded ${filename} & opened WhatsApp — attach the PDF in chat!`, 'info');
      } else {
        notify(
          `Downloaded ${filename}. Add a 10-digit customer mobile on the bill to auto-open WhatsApp.`,
          'info'
        );
      }
    } finally {
      setSharingPdf(false);
    }
  };

  const handleToggleAutoShare = (checked: boolean) => {
    setAutoShareOnPrint(checked);
    localStorage.setItem(AUTO_WA_PDF_KEY, String(checked));
  };

  const handlePrint = async () => {
    if (autoShareOnPrint) {
      // Download PDF first (doesn't steal focus), print, then open WhatsApp / Share Sheet
      const { blob, file, filename } = generateInvoicePdf(sale, db, stockMap, quarter);
      const msg = buildWhatsAppInvoiceText(sale, db);
      const canNativeShare =
        typeof navigator !== 'undefined' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] });

      if (!canNativeShare) {
        triggerDownload(blob, filename);
      }

      window.print();

      if (canNativeShare) {
        await sharePdfToWhatsApp(false);
      } else {
        const raw = String(sale.mobile || '').replace(/\D/g, '');
        if (raw.length >= 10) {
          const mob = raw.length === 10 ? `91${raw}` : raw;
          window.open(
            `https://wa.me/${mob}?text=${encodeURIComponent(msg)}`,
            '_blank',
            'noopener,noreferrer'
          );
          notify(`Downloaded ${filename} & opened WhatsApp — attach the PDF in chat!`, 'info');
        } else {
          notify(
            `Downloaded ${filename}. Add customer mobile on bill to open WhatsApp directly.`,
            'info'
          );
        }
      }
      return;
    }

    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center p-2 sm:p-4 overflow-y-auto print:static print:bg-white print:p-0">
      <div
        className={`bg-white rounded-xl shadow-2xl w-full p-3.5 sm:p-6 print:shadow-none print:rounded-none print:p-0 my-2 sm:my-4 ${
          quarter ? 'max-w-[420px]' : 'max-w-3xl'
        }`}
      >
        {/* Action Bar */}
        <div className="no-print flex flex-col gap-2.5 pb-3 sm:pb-4 mb-3 sm:mb-4 border-b border-slate-200">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-800">
              {quarter ? '1/4 Page Bill Preview (A6)' : 'Retail Tax Invoice Preview (A4)'}
            </h3>
            <button
              type="button"
              onClick={() => setInvoiceToPrint(null)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
              aria-label="Close"
            >
              <X className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Close</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handlePrint()}
              disabled={sharingPdf}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              {autoShareOnPrint ? 'Print & Share PDF' : 'Print Bill'}
            </button>
            <button
              type="button"
              onClick={() => void sharePdfToWhatsApp(false)}
              disabled={sharingPdf}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5" />
              {sharingPdf ? 'Preparing...' : 'WhatsApp PDF'}
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer whitespace-nowrap"
              title="Download PDF Invoice"
            >
              <FileDown className="w-3.5 h-3.5" />
              Save PDF
            </button>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none w-fit">
            <input
              type="checkbox"
              checked={autoShareOnPrint}
              onChange={(e) => handleToggleAutoShare(e.target.checked)}
              className="w-3.5 h-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
            />
            <span>
              Automatically download &amp; share PDF on WhatsApp when printing
            </span>
          </label>
        </div>

        {/* Printable Invoice Box */}
        <div className="border-2 border-slate-900 p-5 bg-white text-slate-900">
          <div className="border-b-2 border-slate-900 pb-3 mb-3 flex items-start gap-3">
            {db.shopProps.logoUrl && (
              <img
                src={db.shopProps.logoUrl}
                alt="Shop Logo"
                className="w-14 h-14 object-contain rounded border border-slate-300 p-0.5 shrink-0 bg-white"
              />
            )}
            <div className="flex-1 min-w-0">
              <div className="font-brand text-2xl font-black text-rose-800 leading-none">
                {db.shopProps.shopName}
              </div>
              <div className="text-[11px] font-bold text-slate-800 mt-1">
                Affordable Prices, Beautiful Fashion, Fixed Price, No Bargaining, Only Happiness
              </div>
              <div className="text-[11px] text-slate-600 mt-1 leading-snug">
                {db.shopProps.address}
                <br />
                <strong className="text-slate-900">Mobile: {db.shopProps.mobile}</strong>
                {db.shopProps.showGstin && db.shopProps.gstin && (
                  <span> &nbsp;|&nbsp; GSTIN: {db.shopProps.gstin}</span>
                )}
              </div>
            </div>
          </div>

          <div className="text-center text-sm font-black tracking-wider mb-3">
            RETAIL TAX INVOICE
          </div>

          <div className="flex justify-between items-center border border-slate-900 px-3 py-1.5 text-xs mb-2">
            <span>
              <strong>Bill No:</strong> {sale.billNo}
            </span>
            <span>
              <strong>Date:</strong> {fmtDate(sale.date)}
            </span>
          </div>

          <div className="flex justify-between text-xs mb-3 px-0.5">
            <div>
              <strong>Customer Name:</strong> {sale.customer || '-'}
            </div>
            <div>
              <strong>Customer Mobile:</strong> {sale.mobile || '-'}
            </div>
          </div>

          <table className="w-full border-collapse text-xs mb-3">
            <thead>
              <tr className="bg-slate-100 border-y border-slate-300 text-slate-700">
                <th className="py-1.5 px-2 text-center">Sr.</th>
                <th className="py-1.5 px-2 text-left">Item</th>
                <th className="py-1.5 px-2 text-center">Qty</th>
                <th className="py-1.5 px-2 text-right">Rate (₹)</th>
                <th className="py-1.5 px-2 text-right">Amount (₹)</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it, idx) => {
                const isCustomMrp =
                  stockMap[(it.item || '').trim()]?.isCustomMrp ?? false;
                return (
                  <tr key={idx} className="border-b border-slate-200">
                    <td className="py-1.5 px-2 text-center">{idx + 1}</td>
                    <td className="py-1.5 px-2 font-medium">
                      {it.item}
                      {isCustomMrp && (
                        <span className="ml-1 text-[10px] text-amber-700 font-bold">(MRP)</span>
                      )}
                    </td>
                    <td className="py-1.5 px-2 text-center">{it.qty}</td>
                    <td className="py-1.5 px-2 text-right">{Number(it.price).toFixed(2)}</td>
                    <td className="py-1.5 px-2 text-right font-semibold">
                      {(Number(it.qty) * Number(it.price)).toFixed(2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="border border-slate-900 p-2.5 text-xs space-y-1">
            <div className="flex justify-between">
              <span>Sub Total</span>
              <span>Rs. {subtotal.toFixed(2)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between">
                <span>Discount</span>
                <span>- Rs. {discount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-black border-t border-slate-300 pt-1">
              <span>Net Total</span>
              <span>Rs. {net.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>Received ({sale.mode})</span>
              <span>Rs. {received.toFixed(2)}</span>
            </div>
            <div className="flex justify-between font-bold">
              <span>Balance / Due</span>
              <span>Rs. {due.toFixed(2)}</span>
            </div>
          </div>

          <div className="text-center mt-4 text-xs">
            <div className="font-bold">Thank you for shopping at {db.shopProps.shopName}!</div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              Goods once sold will be exchanged within 3 days with original bill.
            </div>
          </div>
          <div className="text-right text-[10px] text-slate-500 mt-4">Authorized Signatory</div>
        </div>
      </div>
    </div>
  );
};
