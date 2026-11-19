import React from 'react';
import { Printer, Share2, X } from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { fmtDate } from '../core/formatters';

export const InvoiceModal: React.FC = () => {
  const { invoiceToPrint, setInvoiceToPrint, db, stockMap } = useBilling();
  if (!invoiceToPrint) return null;

  const { sale, quarter } = invoiceToPrint;
  const items = sale.items || [];
  const subtotal = items.reduce((s, it) => s + Number(it.qty || 0) * Number(it.price || 0), 0);
  const discount = Number(sale.discount || 0);
  const net = subtotal - discount;
  const received = Number(sale.received || 0);
  const due = Math.max(0, net - received);

  const handlePrint = () => {
    window.print();
  };

  const handleWhatsApp = () => {
    const raw = String(sale.mobile || '').replace(/\D/g, '');
    if (raw.length < 10) {
      alert('Customer Mobile not found on this bill. Edit the bill to add a 10-digit mobile number.');
      return;
    }
    const mob = raw.length === 10 ? `91${raw}` : raw;
    const lines = items.map(
      (it, i) =>
        `${i + 1}. ${it.item} - ${it.qty} x Rs.${it.price} = Rs.${(it.qty * it.price).toFixed(2)}`
    );
    const msg = `Hello${sale.customer ? ` ${sale.customer}` : ''}, Thank you for shopping at ${
      db.shopProps.shopName
    }, Mundhwa, Pune.\n\nBill No: ${sale.billNo} (${fmtDate(sale.date)})\n${lines.join(
      '\n'
    )}\nSub Total: Rs.${subtotal.toFixed(2)}${
      discount ? `\nDiscount: Rs.${discount.toFixed(2)}` : ''
    }\nNet Total: Rs.${net.toFixed(2)}\nReceived (${sale.mode}): Rs.${received.toFixed(
      2
    )}\nBalance Due: Rs.${due.toFixed(2)}\n\nGoods once sold will be exchanged within 3 days with original bill. Thank you!`;

    window.open(`https://wa.me/${mob}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center p-2 sm:p-4 overflow-y-auto print:static print:bg-white print:p-0">
      <div
        className={`bg-white rounded-xl shadow-2xl w-full p-3.5 sm:p-6 print:shadow-none print:rounded-none print:p-0 my-2 sm:my-4 ${
          quarter ? 'max-w-[420px]' : 'max-w-3xl'
        }`}
      >
        {/* Action Bar */}
        <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 sm:pb-4 mb-3 sm:mb-4 border-b border-slate-200">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">
              {quarter ? '1/4 Page Bill Preview (A6)' : 'Retail Tax Invoice Preview (A4)'}
            </h3>
            <button
              type="button"
              onClick={() => setInvoiceToPrint(null)}
              className="sm:hidden p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer min-h-[38px] sm:min-h-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Bill
            </button>
            <button
              type="button"
              onClick={handleWhatsApp}
              className="flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer min-h-[38px] sm:min-h-0"
            >
              <Share2 className="w-3.5 h-3.5" />
              WhatsApp
            </button>
            <button
              type="button"
              onClick={() => setInvoiceToPrint(null)}
              className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Close
            </button>
          </div>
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
