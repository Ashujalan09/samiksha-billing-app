import React, { useMemo, useState } from 'react';
import { CalendarRange } from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { fmt } from '../core/formatters';
import { getPurchaseTotal, getSaleNetAmount, getSalePendingAmount } from '../core/ledger';

export const MonthlyDashboardPage: React.FC = () => {
  const { db } = useBilling();
  const [viewMode, setViewMode] = useState<'single' | 'allyears'>('allyears');
  const [selectedMonth, setSelectedMonth] = useState('2026-11');
  const [selectedYear, setSelectedYear] = useState('2026');

  const businessStartMonth = useMemo(() => {
    const dates = [
      ...db.sales.map((s) => s.date),
      ...db.purchases.map((p) => p.date),
      ...db.expenses.map((e) => e.date),
      ...db.loans.map((l) => l.date),
    ]
      .map((d) => String(d || '').slice(0, 7))
      .filter((m) => /^\d{4}-\d{2}$/.test(m))
      .sort();
    return dates[0] || new Date().toISOString().slice(0, 7);
  }, [db.sales, db.purchases, db.expenses, db.loans]);

  const computePeriod = (prefix: string) => {
    let sales = 0;
    let collections = 0;
    let receivable = 0;
    let purchases = 0;
    let expenses = 0;

    for (const s of db.sales) {
      if ((s.date || '').startsWith(prefix)) {
        sales += getSaleNetAmount(s);
        collections += Number(s.received || 0);
        receivable += getSalePendingAmount(s);
      }
    }
    for (const p of db.purchases) {
      if ((p.date || '').startsWith(prefix)) purchases += getPurchaseTotal(p);
    }
    for (const e of db.expenses) {
      if ((e.date || '').startsWith(prefix)) expenses += Number(e.amount || 0);
    }
    return {
      sales,
      collections,
      receivable,
      purchases,
      expenses,
      netSurplus: sales - purchases - expenses,
    };
  };

  const summary =
    viewMode === 'single' ? computePeriod(selectedMonth) : computePeriod(`${selectedYear}-`);

  const months = Array.from({ length: 12 }, (_, idx) => {
    const mm = String(idx + 1).padStart(2, '0');
    const prefix = `${selectedYear}-${mm}`;
    const label = new Date(Number(selectedYear), idx, 1).toLocaleString('default', {
      month: 'long',
    });
    return { prefix, label: `${label} ${selectedYear}`, ...computePeriod(prefix) };
  }).filter((m) => m.prefix >= businessStartMonth);

  return (
    <div className="space-y-5">
      <div className="ui-card p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600/10 text-blue-600 flex items-center justify-center">
              <CalendarRange className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Monthly & Yearly Performance</h3>
              <p className="text-xs text-slate-500">
                Active business periods starting from {businessStartMonth}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-2">
              <label className="font-semibold text-slate-600">View Mode:</label>
              <select
                value={viewMode}
                onChange={(e) => setViewMode(e.target.value as 'single' | 'allyears')}
                className="ui-input w-auto text-xs font-medium"
              >
                <option value="single">Single Month</option>
                <option value="allyears">All Months for Selected Year</option>
              </select>
            </div>
            {viewMode === 'single' ? (
              <div className="flex items-center gap-2">
                <label className="font-semibold text-slate-600">Month:</label>
                <input
                  type="month"
                  min={businessStartMonth}
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="ui-input w-auto text-xs font-medium"
                />
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <label className="font-semibold text-slate-600">Year:</label>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="ui-input w-auto text-xs font-medium"
                >
                  <option value="2025">2025</option>
                  <option value="2026">2026</option>
                  <option value="2027">2027</option>
                </select>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 tabular-nums">
          <div className="rounded-xl border border-slate-200 border-t-3 border-t-blue-600 bg-slate-50/40 p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">Sales Billed</div>
            <div className="text-lg font-extrabold text-slate-900 mt-0.5">{fmt(summary.sales)}</div>
          </div>
          <div className="rounded-xl border border-slate-200 border-t-3 border-t-emerald-600 bg-slate-50/40 p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">Collections</div>
            <div className="text-lg font-extrabold text-emerald-700 mt-0.5">
              {fmt(summary.collections)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 border-t-3 border-t-rose-500 bg-slate-50/40 p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">Receivable</div>
            <div className="text-lg font-extrabold text-rose-700 mt-0.5">
              {fmt(summary.receivable)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 border-t-3 border-t-indigo-600 bg-slate-50/40 p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">Purchases</div>
            <div className="text-lg font-extrabold text-slate-900 mt-0.5">
              {fmt(summary.purchases)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 border-t-3 border-t-rose-500 bg-slate-50/40 p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">Operating Expenses</div>
            <div className="text-lg font-extrabold text-slate-900 mt-0.5">
              {fmt(summary.expenses)}
            </div>
          </div>
          <div
            className={`rounded-xl border border-slate-200 border-t-3 bg-slate-50/40 p-3.5 ${
              summary.netSurplus >= 0 ? 'border-t-emerald-600' : 'border-t-rose-600'
            }`}
          >
            <div className="text-[11px] font-semibold text-slate-500">Net Operating Surplus</div>
            <div
              className={`text-lg font-extrabold mt-0.5 ${
                summary.netSurplus >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {fmt(summary.netSurplus)}
            </div>
          </div>
        </div>

        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th className="text-left">Month</th>
                <th className="text-right">Sales Billed</th>
                <th className="text-right">Collections Received</th>
                <th className="text-right">Receivable (Balance)</th>
                <th className="text-right">Purchase Cost</th>
                <th className="text-right">Operating Expenses</th>
                <th className="text-right">Net Surplus</th>
              </tr>
            </thead>
            <tbody>
              {viewMode === 'single' ? (
                <tr>
                  <td className="font-bold text-slate-900">{selectedMonth}</td>
                  <td className="text-right font-semibold">{fmt(summary.sales)}</td>
                  <td className="text-right text-emerald-700 font-semibold">
                    {fmt(summary.collections)}
                  </td>
                  <td className="text-right font-semibold text-rose-700">
                    {fmt(summary.receivable)}
                  </td>
                  <td className="text-right">{fmt(summary.purchases)}</td>
                  <td className="text-right">{fmt(summary.expenses)}</td>
                  <td
                    className={`text-right font-extrabold ${
                      summary.netSurplus >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {fmt(summary.netSurplus)}
                  </td>
                </tr>
              ) : (
                <>
                  {months.map((m) => (
                    <tr key={m.prefix}>
                      <td className="font-semibold text-slate-900">{m.label}</td>
                      <td className="text-right">{fmt(m.sales)}</td>
                      <td className="text-right text-emerald-700 font-medium">
                        {fmt(m.collections)}
                      </td>
                      <td className="text-right font-semibold text-rose-700">
                        {fmt(m.receivable)}
                      </td>
                      <td className="text-right">{fmt(m.purchases)}</td>
                      <td className="text-right">{fmt(m.expenses)}</td>
                      <td
                        className={`text-right font-bold ${
                          m.netSurplus >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {fmt(m.netSurplus)}
                      </td>
                    </tr>
                  ))}
                  <tr className="border-t-2 border-slate-300 bg-slate-100/90 font-extrabold">
                    <td className="text-slate-900">TOTAL FOR YEAR {selectedYear}</td>
                    <td className="text-right text-slate-900">{fmt(summary.sales)}</td>
                    <td className="text-right text-emerald-700">{fmt(summary.collections)}</td>
                    <td className="text-right text-rose-700">{fmt(summary.receivable)}</td>
                    <td className="text-right text-slate-900">{fmt(summary.purchases)}</td>
                    <td className="text-right text-slate-900">{fmt(summary.expenses)}</td>
                    <td
                      className={`text-right ${
                        summary.netSurplus >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {fmt(summary.netSurplus)}
                    </td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
