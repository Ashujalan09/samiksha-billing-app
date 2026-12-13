import React from 'react';
import { Package, Trash2 } from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { fmt, fmtDate } from '../core/formatters';

export const ExpensesPage: React.FC = () => {
  const { db, deleteExpense } = useBilling();

  const rows = [
    ...db.expenses.map((e, origIdx) => ({
      date: e.date,
      category: e.category,
      desc: e.desc,
      paidTo: e.paidTo,
      paidBy: e.paidBy,
      mode: e.mode,
      amount: Number(e.amount || 0),
      receivable:
        Number(e.receivable || 0) > 0
          ? Number(e.receivable || 0)
          : (e.category || '').toLowerCase() === 'deposit'
          ? Number(e.amount || 0)
          : 0,
      source: 'Expenses' as const,
      origIdx,
      origRecord: e,
    })),
    ...db.vouchers
      .filter((v) => {
        const cat = (v.category || '').toLowerCase();
        return v.type === 'Paid Voucher' && !cat.includes('loan') && !cat.includes('emi');
      })
      .map((v) => ({
        date: v.date,
        category: `${v.category || 'Expense'} (${v.mode === 'Cash' ? 'Cash Book' : 'Bank Book'})`,
        desc: `Paid to ${v.party}${v.note ? ` - ${v.note}` : ''}`,
        paidTo: v.party,
        paidBy: v.mode === 'Cash' ? 'Cash Book' : 'Bank Book',
        mode: v.mode,
        amount: Number(v.amount || 0),
        receivable: 0,
        source: (v.mode === 'Cash' ? 'Cash Book' : 'Bank Book') as 'Cash Book' | 'Bank Book',
        origIdx: -1,
        origRecord: null,
      })),
  ].sort((a, b) => String(b.date).localeCompare(String(a.date)));

  let expPaidTotal = 0;
  let expRecTotal = 0;
  let samikshaTotal = 0;
  let otherTotal = 0;

  for (const r of rows) {
    expPaidTotal += r.amount;
    expRecTotal += r.receivable;
    if ((r.paidBy || '').toLowerCase().includes('samiksha') || r.paidBy === 'Bank Book') {
      samikshaTotal += r.amount;
    } else {
      otherTotal += r.amount;
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 tabular-nums">
        <div className="ui-card border-t-3 border-t-blue-600 p-4">
          <div className="text-xs font-semibold text-slate-500">
            Samiksha Ladies Fashion Expense
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1">{fmt(samikshaTotal)}</div>
        </div>
        <div className="ui-card border-t-3 border-t-indigo-600 p-4">
          <div className="text-xs font-semibold text-slate-500">
            Individual / Other Expenses
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1">{fmt(otherTotal)}</div>
        </div>
        <div className="ui-card border-t-3 border-t-rose-500 p-4">
          <div className="text-xs font-semibold text-slate-500">Total Expenses Paid</div>
          <div className="text-xl font-extrabold text-slate-900 mt-1">{fmt(expPaidTotal)}</div>
        </div>
        <div className="ui-card border-t-3 border-t-amber-500 p-4">
          <div className="text-xs font-semibold text-slate-500">Receivables / Deposits</div>
          <div className="text-xl font-extrabold text-rose-700 mt-1">{fmt(expRecTotal)}</div>
        </div>
      </div>

      {/* Expense Register */}
      <div className="ui-card p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
              <Package className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Expense Register</h3>
              <p className="text-xs text-slate-500">
                {rows.length} consolidated expense and payment voucher entries
              </p>
            </div>
          </div>
        </div>

        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th className="text-left">Date</th>
                <th className="text-left">Category</th>
                <th className="text-left">Description</th>
                <th className="text-left">Paid To</th>
                <th className="text-left">Paid By</th>
                <th className="text-left">Mode</th>
                <th className="text-right">Amount Paid</th>
                <th className="text-right">Receivable / Deposit</th>
                <th className="text-left">Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td className="whitespace-nowrap text-slate-600">{fmtDate(r.date)}</td>
                  <td className="font-bold text-slate-900">{r.category}</td>
                  <td className="text-slate-700">{r.desc}</td>
                  <td className="font-medium text-slate-800">{r.paidTo}</td>
                  <td className="text-slate-600">{r.paidBy}</td>
                  <td>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold">
                      {r.mode}
                    </span>
                  </td>
                  <td className="text-right font-bold text-slate-900">{fmt(r.amount)}</td>
                  <td className="text-right font-bold text-rose-700">
                    {r.receivable ? fmt(r.receivable) : '-'}
                  </td>
                  <td>
                    {r.source === 'Expenses' && r.origRecord ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm('Delete this expense?')) {
                            void deleteExpense(r.origRecord!, r.origIdx);
                          }
                        }}
                        className="p-1.5 text-rose-700 hover:bg-rose-50 rounded-md cursor-pointer"
                        title="Delete expense"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-400">From {r.source}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
