import React from 'react';
import { Printer } from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { fmt, fmtDate } from '../core/formatters';
import { getPurchaseTotal, getSaleNetAmount, getSalePendingAmount } from '../core/ledger';
import { getPurchaseLineGST } from '../core/pricing';

export const ReportsPage: React.FC = () => {
  const { db, stockTotals } = useBilling();

  let totalSales = 0;
  let totalReceived = 0;
  let totalReceivable = 0;
  for (const s of db.sales) {
    totalSales += getSaleNetAmount(s);
    totalReceived += Number(s.received || 0);
    totalReceivable += getSalePendingAmount(s);
  }

  let totalPurchaseCost = 0;
  let totalInputGst = 0;
  for (const p of db.purchases) {
    totalPurchaseCost += getPurchaseTotal(p);
    for (const pi of p.items || []) {
      totalInputGst += getPurchaseLineGST(pi.qty, pi.rate, Number(pi.discount || 0), pi.gstRate);
    }
  }

  let totalExpenses = 0;
  let depositsAdvances = 0;
  let accountNet = totalReceived;
  for (const e of db.expenses) {
    const amt = Number(e.amount || 0);
    totalExpenses += amt;
    if ((e.category || '').toLowerCase() === 'deposit') {
      depositsAdvances += e.receivable !== undefined ? Number(e.receivable) : amt;
    } else {
      depositsAdvances += Number(e.receivable || 0);
    }
    if ((e.paidBy || '').toLowerCase().includes('samiksha')) {
      accountNet -= amt;
    }
  }

  const cashBankAsset = Math.max(0, accountNet);
  const bankOverdraft = Math.max(0, -accountNet);
  const totalAssets =
    cashBankAsset + stockTotals.totalPurchaseValue + totalReceivable + depositsAdvances;
  const provisionalCapital = totalAssets - bankOverdraft;
  const asOfDate = fmtDate(new Date().toISOString().split('T')[0]);

  return (
    <div className="bg-white rounded-xl p-5 shadow-xs border border-slate-200 space-y-5">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <h3 className="text-base font-bold text-slate-900">CA & Tax Registers</h3>
        <button
          type="button"
          onClick={() => window.print()}
          className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" /> Print CA Tax Report
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5">
        <div className="rounded-lg border border-slate-200 border-l-4 border-l-blue-600 p-4">
          <div className="text-xs font-semibold text-slate-500">Total Sales Turnover</div>
          <div className="text-xl font-bold">{fmt(totalSales)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 border-l-4 border-l-blue-600 p-4">
          <div className="text-xs font-semibold text-slate-500">Total Collections Received</div>
          <div className="text-xl font-bold">{fmt(totalReceived)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 border-l-4 border-l-rose-500 p-4">
          <div className="text-xs font-semibold text-slate-500">Pending Balance Receivable</div>
          <div className="text-xl font-bold text-rose-700">{fmt(totalReceivable)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 border-l-4 border-l-rose-500 p-4">
          <div className="text-xs font-semibold text-slate-500">Total Purchases (GST Landed)</div>
          <div className="text-xl font-bold">{fmt(totalPurchaseCost)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 border-l-4 border-l-rose-500 p-4">
          <div className="text-xs font-semibold text-slate-500">Input GST Credit Claimable</div>
          <div className="text-xl font-bold">{fmt(totalInputGst)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 border-l-4 border-l-rose-500 p-4">
          <div className="text-xs font-semibold text-slate-500">Total Operating Expenses</div>
          <div className="text-xl font-bold">{fmt(totalExpenses)}</div>
        </div>
      </div>

      <div className="border border-slate-300 rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap justify-between items-center">
          <h4 className="font-bold text-slate-900">Provisional Balance Sheet – ITR Working</h4>
          <span className="text-xs font-bold">As on {asOfDate}</span>
        </div>
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-xs">
            <thead className="bg-slate-100">
              <tr>
                <th className="p-2.5 text-left" colSpan={2}>
                  Assets
                </th>
                <th className="p-2.5 text-left" colSpan={2}>
                  Liabilities & Capital
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-slate-100">
                <td className="p-2.5">Cash / Bank / UPI – Net Recorded Balance</td>
                <td className="p-2.5 text-right font-semibold">{fmt(cashBankAsset)}</td>
                <td className="p-2.5">Bank Overdraft (if any)</td>
                <td className="p-2.5 text-right font-semibold">{fmt(bankOverdraft)}</td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className="p-2.5">Closing Inventory at Weighted Avg Landed Cost</td>
                <td className="p-2.5 text-right font-semibold">
                  {fmt(stockTotals.totalPurchaseValue)}
                </td>
                <td className="p-2.5">Trade Payables / Other Liabilities</td>
                <td className="p-2.5 text-right text-slate-500">Not recorded</td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className="p-2.5">Trade Receivables</td>
                <td className="p-2.5 text-right font-semibold">{fmt(totalReceivable)}</td>
                <td className="p-2.5">Provisional Capital / Balancing Figure*</td>
                <td className="p-2.5 text-right font-semibold">{fmt(provisionalCapital)}</td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className="p-2.5">Deposits & Advances Recoverable</td>
                <td className="p-2.5 text-right font-semibold">{fmt(depositsAdvances)}</td>
                <td className="p-2.5" />
                <td className="p-2.5" />
              </tr>
              <tr className="border-t-2 border-slate-300 bg-blue-50 font-extrabold">
                <td className="p-2.5">Total Assets</td>
                <td className="p-2.5 text-right">{fmt(totalAssets)}</td>
                <td className="p-2.5">Total Liabilities & Capital</td>
                <td className="p-2.5 text-right">{fmt(bankOverdraft + provisionalCapital)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-amber-800">
          *Capital is shown as a balancing figure for ITR preparation aid, subject to CA
          verification.
        </p>
      </div>
    </div>
  );
};
