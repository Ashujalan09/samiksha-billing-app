import React from 'react';
import { Trash2 } from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { fmt, fmtDate } from '../core/formatters';

export const ExpensesPage: React.FC = () => {
  const { db, deleteExpense } = useBilling();

  // Combine db.expenses + Paid Vouchers (excluding Loan/EMI)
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
        e.receivable !== undefined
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
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-xl p-4 border border-slate-200 border-l-4 border-l-blue-600">
          <div className="text-xs font-semibold text-slate-500">
            Samiksha Ladies Fashion Expense
          </div>
          <div className="text-xl font-bold text-slate-900">{fmt(samikshaTotal)}</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-slate-200 border-l-4 border-l-blue-600">
          <div className="text-xs font-semibold text-slate-500">
            Individual / Other Expenses
          </div>
          <div className="text-xl font-bold text-slate-900">{fmt(otherTotal)}</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-slate-200 border-l-4 border-l-rose-500">
          <div className="text-xs font-semibold text-slate-500">Total Expenses Paid</div>
          <div className="text-xl font-bold">{fmt(expPaidTotal)}</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-slate-200 border-l-4 border-l-amber-500">
          <div className="text-xs font-semibold text-slate-500">Receivables / Deposits</div>
          <div className="text-xl font-bold text-rose-700">{fmt(expRecTotal)}</div>
        </div>
      </div>

      {/* Expense Register */}
      <div className="bg-white rounded-xl p-5 shadow-xs border border-slate-200">
        <h3 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3 mb-3">
          Expense Register
        </h3>
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-xs">
            <thead className="bg-[#F8FAFC] text-slate-600">
              <tr>
                <th className="p-2.5 text-left">Date</th>
                <th className="p-2.5 text-left">Category</th>
                <th className="p-2.5 text-left">Description</th>
                <th className="p-2.5 text-left">Paid To</th>
                <th className="p-2.5 text-left">Paid By</th>
                <th className="p-2.5 text-left">Mode</th>
                <th className="p-2.5 text-right">Amount Paid</th>
                <th className="p-2.5 text-right">Receivable / Deposit</th>
                <th className="p-2.5 text-left">Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="p-2.5 whitespace-nowrap">{fmtDate(r.date)}</td>
                  <td className="p-2.5 font-bold">{r.category}</td>
                  <td className="p-2.5">{r.desc}</td>
                  <td className="p-2.5">{r.paidTo}</td>
                  <td className="p-2.5">{r.paidBy}</td>
                  <td className="p-2.5">{r.mode}</td>
                  <td className="p-2.5 text-right font-bold">{fmt(r.amount)}</td>
                  <td className="p-2.5 text-right font-bold text-rose-700">
                    {fmt(r.receivable)}
                  </td>
                  <td className="p-2.5">
                    {r.source === 'Expenses' && r.origRecord ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm('Delete this expense?')) {
                            void deleteExpense(r.origRecord!, r.origIdx);
                          }
                        }}
                        className="p-1 text-rose-700 hover:bg-rose-50 rounded cursor-pointer"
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
