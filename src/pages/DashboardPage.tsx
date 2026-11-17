import React from 'react';
import {
  AlertTriangle,
  Clock,
  PackageX,
  PlusCircle,
  Printer,
  Receipt,
  ShoppingBag,
} from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { fmt, fmtSigned } from '../core/formatters';
import { getPurchaseTotal, getSaleNetAmount, getSalePendingAmount } from '../core/ledger';
import { getPurchaseLineGST } from '../core/pricing';
import type { TabId } from '../types/billing';

export const DashboardPage: React.FC<{ onNavigate?: (tab: TabId) => void }> = ({
  onNavigate,
}) => {
  const { db, stockMap, stockItems, stockTotals, setMultiLabelOpen } = useBilling();

  let totalSales = 0;
  let totalReceived = 0;
  let totalReceivable = 0;
  let pendingBillsCount = 0;
  for (const s of db.sales) {
    const net = getSaleNetAmount(s);
    const pending = getSalePendingAmount(s);
    totalSales += net;
    totalReceived += Number(s.received || 0);
    totalReceivable += pending;
    if (pending > 0.01) pendingBillsCount += 1;
  }

  const today = new Date().toISOString().split('T')[0];
  let todayBills = 0;
  let todaySales = 0;
  for (const s of db.sales) {
    if ((s.date || '').startsWith(today)) {
      todayBills += 1;
      todaySales += getSaleNetAmount(s);
    }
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
  let totalExpRec = 0;
  let tillDateOperatingCost = 0;
  for (const e of db.expenses) {
    const amt = Number(e.amount || 0);
    const rec =
      e.receivable !== undefined
        ? Number(e.receivable || 0)
        : (e.category || '').toLowerCase() === 'deposit'
        ? amt
        : 0;
    totalExpenses += amt;
    totalExpRec += rec;
    if ((e.category || '').toLowerCase() !== 'deposit') {
      tillDateOperatingCost += Math.max(0, amt - rec);
    }
  }

  const currentYear = String(new Date().getFullYear());
  let currentYearSales = 0;
  let currentYearCOGS = 0;
  for (const s of db.sales) {
    if (!String(s.date || '').startsWith(currentYear)) continue;
    currentYearSales += getSaleNetAmount(s);
    for (const it of s.items || []) {
      const st = stockMap[(it.item || '').trim()];
      if (st) currentYearCOGS += st.avgCost * Number(it.qty || 0);
    }
  }
  const currentYearOperatingExpenses = db.expenses
    .filter(
      (e) =>
        String(e.date || '').startsWith(currentYear) &&
        (e.category || '').toLowerCase() !== 'deposit'
    )
    .reduce((sum, e) => sum + Math.max(0, Number(e.amount || 0) - Number(e.receivable || 0)), 0);

  const currentYearNetSurplus = currentYearSales - currentYearCOGS - currentYearOperatingExpenses;

  let tillDateCOGS = 0;
  for (const st of stockItems) {
    tillDateCOGS += st.avgCost * st.sold;
  }
  const tillDateProfitLoss = totalSales - tillDateCOGS - tillDateOperatingCost;

  const lowStockItems = stockItems.filter((st) => st.inStock > 0 && st.inStock <= 2);
  const outOfStockItems = stockItems.filter((st) => st.inStock <= 0);
  const priceWarningItems = stockItems.filter((st) => st.floorAboveCeiling);

  const kpis = [
    { label: 'Total Sales Billed', val: fmt(totalSales), border: 'border-l-blue-600' },
    {
      label: 'Collections Received',
      val: fmt(totalReceived),
      border: 'border-l-blue-600',
      text: 'text-emerald-700',
    },
    {
      label: 'Total Receivable (Pending)',
      val: fmt(totalReceivable),
      border: 'border-l-rose-500',
      text: 'text-rose-700',
    },
    { label: 'Total Purchases (Incl. GST)', val: fmt(totalPurchaseCost), border: 'border-l-rose-500' },
    { label: 'Total Expenses & Rent', val: fmt(totalExpenses), border: 'border-l-rose-500' },
    {
      label: 'Total Stock in Hand (Purchase Price)',
      val: fmt(stockTotals.totalPurchaseValue),
      border: 'border-l-blue-600',
    },
    {
      label: 'Total Stock Salable Value (Sale Price)',
      val: fmt(stockTotals.totalSalableValue),
      border: 'border-l-blue-600',
      text: 'text-emerald-700',
    },
    {
      label: `${currentYear} Net Surplus / (Deficit)`,
      val: fmtSigned(currentYearNetSurplus),
      border: currentYearNetSurplus >= 0 ? 'border-l-emerald-700' : 'border-l-rose-600',
      text: currentYearNetSurplus >= 0 ? 'text-emerald-700' : 'text-rose-700',
      sub: 'Net sales less estimated COGS & operating expenses',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Quick Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-xl p-4 shadow-xs border border-slate-200">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Quick Actions
          </div>
          <div className="text-sm font-semibold text-slate-800">
            Today ({today}): <span className="font-bold text-slate-900">{todayBills} bills</span> ·{' '}
            <span className="font-bold text-emerald-700">{fmt(todaySales)}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate?.('sales')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
          >
            <Receipt className="w-4 h-4" /> + New Sale Bill
          </button>
          <button
            type="button"
            onClick={() => onNavigate?.('purchases')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 text-blue-700" /> + Add Purchase
          </button>
          <button
            type="button"
            onClick={() => setMultiLabelOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 text-xs font-bold cursor-pointer"
          >
            <Printer className="w-4 h-4" /> Print Labels (A4)
          </button>
          {pendingBillsCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigate?.('receivables')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-bold cursor-pointer"
            >
              <Clock className="w-4 h-4" /> {pendingBillsCount} Pending Dues
            </button>
          )}
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {kpis.map((k) => (
          <div
            key={k.label}
            className={`bg-white rounded-xl p-4 shadow-xs border border-slate-200 border-l-4 ${k.border}`}
          >
            <h4 className="text-xs font-semibold text-slate-500 mb-1">{k.label}</h4>
            <div className={`text-xl font-extrabold tabular-nums ${k.text || 'text-slate-900'}`}>
              {k.val}
            </div>
            {k.sub && <p className="text-[11px] text-slate-400 mt-1">{k.sub}</p>}
          </div>
        ))}
      </div>

      {/* Actionable Shop Alerts */}
      {(lowStockItems.length > 0 || outOfStockItems.length > 0 || priceWarningItems.length > 0) && (
        <div className="bg-white rounded-xl p-4 shadow-xs border border-slate-200 space-y-2">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <PlusCircle className="w-4 h-4 text-blue-700" />
            Shop Alerts & Attention Needed
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {outOfStockItems.length > 0 && (
              <div
                onClick={() => onNavigate?.('pricing')}
                className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 cursor-pointer hover:bg-rose-100 transition"
              >
                <div className="font-bold flex items-center gap-1.5 mb-1">
                  <PackageX className="w-4 h-4" /> Out of Stock ({outOfStockItems.length})
                </div>
                <div className="line-clamp-2">
                  {outOfStockItems.map((i) => i.item).join(', ')}
                </div>
              </div>
            )}
            {lowStockItems.length > 0 && (
              <div
                onClick={() => onNavigate?.('pricing')}
                className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-950 cursor-pointer hover:bg-amber-100 transition"
              >
                <div className="font-bold flex items-center gap-1.5 mb-1">
                  <Clock className="w-4 h-4" /> Low Stock ≤ 2 pcs ({lowStockItems.length})
                </div>
                <div className="line-clamp-2">
                  {lowStockItems.map((i) => `${i.item} (${i.inStock})`).join(', ')}
                </div>
              </div>
            )}
            {priceWarningItems.length > 0 && (
              <div
                onClick={() => onNavigate?.('pricing')}
                className="p-3 rounded-lg bg-slate-100 border border-slate-300 text-slate-900 cursor-pointer hover:bg-slate-200 transition"
              >
                <div className="font-bold flex items-center gap-1.5 mb-1 text-rose-700">
                  <AlertTriangle className="w-4 h-4" /> Online Price Warnings ({priceWarningItems.length})
                </div>
                <div className="line-clamp-2">
                  {priceWarningItems.map((i) => i.item).join(', ')}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Business Overview */}
      <div className="bg-white rounded-xl p-5 shadow-xs border border-slate-200">
        <h3 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-2.5 mb-4">
          Business Overview
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-lg border border-slate-200 border-l-4 border-l-blue-600 p-4 space-y-1.5 text-sm tabular-nums">
            <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">
              Sales & Collections Summary
            </h4>
            <div>
              <strong>Total Sales Billed:</strong> {fmt(totalSales)}
            </div>
            <div>
              <strong>Collections Received:</strong>{' '}
              <span className="text-emerald-700 font-semibold">{fmt(totalReceived)}</span>
            </div>
            <div>
              <strong>Market Receivables (Pending):</strong>{' '}
              <span className="text-rose-700 font-bold">{fmt(totalReceivable)}</span>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 border-l-4 border-l-rose-500 p-4 space-y-1.5 text-sm tabular-nums">
            <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">
              Purchases, Expenses & GST
            </h4>
            <div>
              <strong>Total Purchases (Incl. GST):</strong> {fmt(totalPurchaseCost)}
            </div>
            <div>
              <strong>Input GST Credit:</strong> {fmt(totalInputGst)}
            </div>
            <div>
              <strong>Total Expenses Paid:</strong>{' '}
              <span className="text-rose-700">{fmt(totalExpenses)}</span>
            </div>
            <div>
              <strong>Receivables / Deposits:</strong>{' '}
              <span className="text-rose-700 font-bold">{fmt(totalExpRec)}</span>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 border-l-4 border-l-amber-500 p-4 space-y-1.5 text-sm tabular-nums">
            <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">
              Samiksha Account, Operating Cost & Stock
            </h4>
            <div>
              <strong>Total Received in Samiksha Account:</strong>{' '}
              <span className="text-blue-700 font-bold">{fmt(totalReceived)}</span>
            </div>
            <div>
              <strong>Operating Cost Till Date:</strong>{' '}
              <span className="text-rose-700 font-bold">{fmt(tillDateOperatingCost)}</span>
            </div>
            <div>
              <strong>Profit / Loss After Operating Cost:</strong>{' '}
              <span
                className={`font-extrabold ${
                  tillDateProfitLoss >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {tillDateProfitLoss >= 0 ? 'Profit ' : 'Loss '}
                {fmt(Math.abs(tillDateProfitLoss))}
              </span>
            </div>
            <div>
              <strong>Cost of Goods Sold:</strong> {fmt(tillDateCOGS)}
            </div>
            <div>
              <strong>Total Stock in Hand (Purchase Price):</strong>{' '}
              {fmt(stockTotals.totalPurchaseValue)}
            </div>
            <div>
              <strong>Total Stock Salable Value (Sale Price):</strong>{' '}
              <span className="text-emerald-700 font-bold">
                {fmt(stockTotals.totalSalableValue)}
              </span>
            </div>
            <div>
              <strong>Active Stock Items:</strong> {stockItems.length} Varieties (
              {stockTotals.totalQtyInHand} pcs)
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
