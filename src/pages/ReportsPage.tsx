import React from 'react';
import { FileSpreadsheet, Printer } from 'lucide-react';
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
    <div className="ui-card p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-600/10 text-blue-600 flex items-center justify-center">
            <FileSpreadsheet className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">CA & Tax Registers</h3>
            <p className="text-xs text-slate-500">
              GST turnover summary and provisional balance sheet for ITR working
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="no-print inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#161D2E] hover:bg-slate-800 text-white text-xs font-bold shadow-2xs transition cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" /> Print CA Tax Report
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 tabular-nums">
        <div className="rounded-xl border border-slate-200 border-t-3 border-t-blue-600 bg-slate-50/40 p-4">
          <div className="text-xs font-semibold text-slate-500">Total Sales Turnover</div>
          <div className="text-xl font-extrabold text-slate-900 mt-1">{fmt(totalSales)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 border-t-3 border-t-emerald-600 bg-slate-50/40 p-4">
          <div className="text-xs font-semibold text-slate-500">Total Collections Received</div>
          <div className="text-xl font-extrabold text-emerald-700 mt-1">{fmt(totalReceived)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 border-t-3 border-t-rose-500 bg-slate-50/40 p-4">
          <div className="text-xs font-semibold text-slate-500">Pending Balance Receivable</div>
          <div className="text-xl font-extrabold text-rose-700 mt-1">{fmt(totalReceivable)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 border-t-3 border-t-indigo-600 bg-slate-50/40 p-4">
          <div className="text-xs font-semibold text-slate-500">Total Purchases (GST Landed)</div>
          <div className="text-xl font-extrabold text-slate-900 mt-1">{fmt(totalPurchaseCost)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 border-t-3 border-t-amber-500 bg-slate-50/40 p-4">
          <div className="text-xs font-semibold text-slate-500">Input GST Credit Claimable</div>
          <div className="text-xl font-extrabold text-slate-900 mt-1">{fmt(totalInputGst)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 border-t-3 border-t-rose-500 bg-slate-50/40 p-4">
          <div className="text-xs font-semibold text-slate-500">Total Operating Expenses</div>
          <div className="text-xl font-extrabold text-slate-900 mt-1">{fmt(totalExpenses)}</div>
        </div>
      </div>

      <div className="border border-slate-200 rounded-xl p-5 space-y-3.5 bg-slate-50/30">
        <div className="flex flex-wrap justify-between items-center">
          <h4 className="font-bold text-slate-900 text-sm">
            Provisional Balance Sheet — ITR Working
          </h4>
          <span className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-xs font-mono-code font-bold text-slate-700">
            As on {asOfDate}
          </span>
        </div>
        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th className="text-left" colSpan={2}>
                  Assets
                </th>
                <th className="text-left border-l border-slate-200" colSpan={2}>
                  Liabilities & Capital
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Cash / Bank / UPI – Net Recorded Balance</td>
                <td className="text-right font-semibold">{fmt(cashBankAsset)}</td>
                <td className="border-l border-slate-100">Bank Overdraft (if any)</td>
                <td className="text-right font-semibold">{fmt(bankOverdraft)}</td>
              </tr>
              <tr>
                <td>Closing Inventory at Weighted Avg Landed Cost</td>
                <td className="text-right font-semibold">{fmt(stockTotals.totalPurchaseValue)}</td>
                <td className="border-l border-slate-100">Trade Payables / Other Liabilities</td>
                <td className="text-right text-slate-400">Not recorded</td>
              </tr>
              <tr>
                <td>Trade Receivables</td>
                <td className="text-right font-semibold">{fmt(totalReceivable)}</td>
                <td className="border-l border-slate-100">
                  Provisional Capital / Balancing Figure*
                </td>
                <td className="text-right font-semibold">{fmt(provisionalCapital)}</td>
              </tr>
              <tr>
                <td>Deposits & Advances Recoverable</td>
                <td className="text-right font-semibold">{fmt(depositsAdvances)}</td>
                <td className="border-l border-slate-100" />
                <td />
              </tr>
              <tr className="border-t-2 border-slate-300 bg-blue-50/70 font-extrabold text-slate-900">
                <td>Total Assets</td>
                <td className="text-right">{fmt(totalAssets)}</td>
                <td className="border-l border-slate-200">Total Liabilities & Capital</td>
                <td className="text-right">{fmt(bankOverdraft + provisionalCapital)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-amber-800 font-medium">
          *Capital is shown as a balancing figure for ITR preparation aid, subject to CA
          verification.
        </p>
      </div>
    </div>
  );
};
