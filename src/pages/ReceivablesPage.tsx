import React from 'react';
import { ArrowRight, CheckCircle2, Clock, Share2 } from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { fmt, fmtDate } from '../core/formatters';
import { getSaleNetAmount, getSalePendingAmount } from '../core/ledger';

export const ReceivablesPage: React.FC<{ onGoToSales: () => void }> = ({ onGoToSales }) => {
  const { db } = useBilling();
  const now = new Date();

  const pendings = db.sales
    .map((s) => {
      const net = getSaleNetAmount(s);
      const due = getSalePendingAmount(s);
      if (due <= 0.01) return null;
      const billDate = new Date(s.date || '2026-01-01');
      const diffDays = Math.max(
        1,
        Math.ceil(Math.abs(now.getTime() - billDate.getTime()) / (1000 * 60 * 60 * 24))
      );
      const since =
        diffDays > 30
          ? `${(diffDays / 30).toFixed(1)} Months Ago (${diffDays} Days)`
          : `${diffDays} Days Ago`;
      return { sale: s, net, due, since };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const totalPending = pendings.reduce((s, p) => s + p.due, 0);

  const handleWhatsApp = (p: typeof pendings[0]) => {
    const raw = String(p.sale.mobile || '').replace(/\D/g, '');
    if (raw.length < 10) {
      alert(`Customer mobile number not found on Bill ${p.sale.billNo}. Edit the bill to add their phone number.`);
      return;
    }
    const mob = raw.length === 10 ? `91${raw}` : raw;
    const msg = `Hello ${p.sale.customer || 'Customer'}, gentle reminder from ${db.shopProps.shopName}.\n\nAn outstanding balance of Rs. ${p.due.toFixed(2)} is pending against Bill No ${p.sale.billNo} dated ${fmtDate(p.sale.date)}.\n\nTotal Bill: Rs. ${p.net.toFixed(2)}\nAmount Paid: Rs. ${(p.sale.received || 0).toFixed(2)}\nBalance Due: Rs. ${p.due.toFixed(2)}\n\nPlease clear the pending amount at your convenience. Thank you!`;
    window.open(`https://wa.me/${mob}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 tabular-nums">
        <div className="ui-card border-t-3 border-t-rose-500 p-4">
          <div className="text-xs font-semibold text-slate-500">Total Market Receivables</div>
          <div className="text-2xl font-extrabold text-rose-700 mt-1">{fmt(totalPending)}</div>
          <div className="text-[11px] text-slate-500 mt-1">
            Outstanding balance to be collected from customers
          </div>
        </div>
        <div className="ui-card border-t-3 border-t-blue-600 p-4">
          <div className="text-xs font-semibold text-slate-500">Pending Bills Count</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {pendings.length} {pendings.length === 1 ? 'Bill' : 'Bills'}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Update received amount in Sales Register when customer pays
          </div>
        </div>
      </div>

      <div className="ui-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Pending Market Receivables (Customer-wise Outstanding Bills)
              </h3>
              <p className="text-xs text-slate-500">
                Tracks unpaid and partially paid retail bills by aging duration
              </p>
            </div>
          </div>
        </div>

        {/* Mobile Customer Receivable Cards */}
        <div className="sm:hidden space-y-3">
          {pendings.length === 0 ? (
            <div className="p-8 text-center bg-white border border-slate-200 rounded-xl">
              <div className="inline-flex items-center gap-2 text-emerald-700 font-bold text-xs">
                <CheckCircle2 className="w-4 h-4" />
                All customer bills settled! Zero pending dues.
              </div>
            </div>
          ) : (
            pendings.map((p) => (
              <div
                key={p.sale.billNo}
                className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm leading-tight">{p.sale.customer}</h4>
                    <div className="text-xs text-slate-500 font-mono-code mt-0.5">
                      {p.sale.billNo} · {fmtDate(p.sale.date)}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[10px] font-semibold shrink-0">
                    <Clock className="w-3 h-3 text-amber-700" />
                    {p.since}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 bg-slate-50 p-2.5 rounded-lg text-xs tabular-nums text-center">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">Total</span>
                    <span className="font-bold text-slate-700">{fmt(p.net)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">Paid</span>
                    <span className="font-bold text-emerald-700">{fmt(p.sale.received)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-rose-500 uppercase font-bold block">Balance Due</span>
                    <span className="font-extrabold text-rose-700">{fmt(p.due)}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleWhatsApp(p)}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer min-h-[38px]"
                  >
                    <Share2 className="w-3.5 h-3.5" /> WhatsApp Reminder
                  </button>
                  <button
                    type="button"
                    onClick={onGoToSales}
                    className="flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer min-h-[38px]"
                  >
                    View in Sales <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table View */}
        <div className="ui-table-wrap hidden sm:block">
          <table className="ui-table">
            <thead>
              <tr>
                <th className="text-left">Date</th>
                <th className="text-left">Bill No</th>
                <th className="text-left">Customer Name</th>
                <th className="text-left">Mobile</th>
                <th className="text-right">Net Bill Amount</th>
                <th className="text-right">Received</th>
                <th className="text-right">Pending Receivable</th>
                <th className="text-left">Pending Since</th>
                <th className="text-left">Action</th>
              </tr>
            </thead>
            <tbody>
              {pendings.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center">
                    <div className="inline-flex items-center gap-2 text-emerald-700 font-bold text-xs">
                      <CheckCircle2 className="w-4 h-4" />
                      All customer bills are settled. Zero pending market receivables.
                    </div>
                  </td>
                </tr>
              ) : (
                pendings.map((p) => (
                  <tr key={p.sale.billNo}>
                    <td className="whitespace-nowrap text-slate-600">{fmtDate(p.sale.date)}</td>
                    <td className="font-mono-code font-bold text-slate-900">{p.sale.billNo}</td>
                    <td className="font-semibold text-slate-900">{p.sale.customer}</td>
                    <td className="font-mono-code text-slate-600">{p.sale.mobile || '-'}</td>
                    <td className="text-right font-medium">{fmt(p.net)}</td>
                    <td className="text-right text-slate-600">{fmt(p.sale.received)}</td>
                    <td className="text-right font-extrabold text-rose-700">{fmt(p.due)}</td>
                    <td>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-semibold">
                        <Clock className="w-3 h-3 text-amber-700" />
                        {p.since}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleWhatsApp(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 text-xs font-semibold cursor-pointer"
                          title="Send reminder on WhatsApp"
                        >
                          <Share2 className="w-3 h-3 text-emerald-700" /> WhatsApp
                        </button>
                        <button
                          type="button"
                          onClick={onGoToSales}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-blue-200 text-blue-700 bg-blue-50/70 hover:bg-blue-100 font-semibold cursor-pointer"
                        >
                          Sales <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
