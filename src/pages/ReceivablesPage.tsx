import React from 'react';
import { ArrowRight, CheckCircle2, Clock } from 'lucide-react';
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

        <div className="ui-table-wrap">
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
                      <button
                        type="button"
                        onClick={onGoToSales}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-blue-200 text-blue-700 bg-blue-50/70 hover:bg-blue-100 font-semibold cursor-pointer"
                      >
                        Go to Sales <ArrowRight className="w-3 h-3" />
                      </button>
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
