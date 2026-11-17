import React from 'react';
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
    <div className="bg-white rounded-xl p-5 shadow-xs border border-slate-200 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h3 className="text-base font-bold text-slate-900">
          Pending Market Receivables (Customer-wise Outstanding Bills)
        </h3>
        <span className="text-xs font-bold text-rose-700">
          Reminds you of pending payments in the market
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-lg border border-slate-200 border-l-4 border-l-rose-500 p-4">
          <div className="text-xs font-semibold text-slate-500">Total Market Receivables</div>
          <div className="text-2xl font-extrabold text-rose-700">{fmt(totalPending)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 border-l-4 border-l-blue-600 p-4">
          <div className="text-xs font-semibold text-slate-500">Total Pending Bills Count</div>
          <div className="text-2xl font-extrabold text-slate-900">{pendings.length} Bills</div>
        </div>
      </div>

      <div className="overflow-x-auto border border-slate-200 rounded-lg">
        <table className="w-full text-xs">
          <thead className="bg-[#F8FAFC] text-slate-600">
            <tr>
              <th className="p-2.5 text-left">Date</th>
              <th className="p-2.5 text-left">Bill No</th>
              <th className="p-2.5 text-left">Customer Name</th>
              <th className="p-2.5 text-left">Mobile</th>
              <th className="p-2.5 text-right">Net Bill Amount</th>
              <th className="p-2.5 text-right">Received</th>
              <th className="p-2.5 text-right">Pending Receivable</th>
              <th className="p-2.5 text-left">Pending Since</th>
              <th className="p-2.5 text-left">Action</th>
            </tr>
          </thead>
          <tbody>
            {pendings.length === 0 ? (
              <tr>
                <td colSpan={9} className="p-6 text-center text-emerald-700 font-bold">
                  🎉 No pending market receivables. All bills are fully paid!
                </td>
              </tr>
            ) : (
              pendings.map((p) => (
                <tr key={p.sale.billNo} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="p-2.5">{fmtDate(p.sale.date)}</td>
                  <td className="p-2.5 font-bold">{p.sale.billNo}</td>
                  <td className="p-2.5 font-semibold">{p.sale.customer}</td>
                  <td className="p-2.5">{p.sale.mobile || '-'}</td>
                  <td className="p-2.5 text-right">{fmt(p.net)}</td>
                  <td className="p-2.5 text-right">{fmt(p.sale.received)}</td>
                  <td className="p-2.5 text-right font-extrabold text-rose-700">{fmt(p.due)}</td>
                  <td className="p-2.5 font-semibold text-slate-600">⏰ {p.since}</td>
                  <td className="p-2.5">
                    <button
                      type="button"
                      onClick={onGoToSales}
                      className="px-2.5 py-1 rounded border border-blue-200 text-blue-700 bg-blue-50 font-semibold cursor-pointer"
                    >
                      Go to Sales
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
