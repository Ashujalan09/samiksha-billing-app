import React from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Banknote,
  Clock,
  Layers,
  PackageCheck,
  PackageX,
  Percent,
  Printer,
  Receipt,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { fmt, fmtSigned } from '../core/formatters';
import {
  buildBankBookEntries,
  buildCashBookEntries,
  buildPartyLedger,
  getOperatingExpenseTotals,
  getPurchaseTotal,
  getSaleNetAmount,
  getSalePendingAmount,
} from '../core/ledger';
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

  const {
    totalExpenses,
    totalRecoverable: totalExpRec,
    operatingCost: tillDateOperatingCost,
  } = getOperatingExpenseTotals(db);

  const bankClosingBalance =
    Number(db.bookOpening.bank || 0) +
    buildBankBookEntries(db).reduce((sum, e) => sum + e.credit - e.debit, 0);
  const cashClosingBalance =
    Number(db.bookOpening.cash || 0) +
    buildCashBookEntries(db).reduce((sum, e) => sum + e.credit - e.debit, 0);
  const partyLedger = buildPartyLedger(db);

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
  const currentYearOperatingExpenses = getOperatingExpenseTotals(db, currentYear).operatingCost;

  const currentYearNetSurplus = currentYearSales - currentYearCOGS - currentYearOperatingExpenses;

  let tillDateCOGS = 0;
  for (const st of stockItems) {
    tillDateCOGS += st.avgCost * st.sold;
  }
  const tillDateProfitLoss = totalSales - tillDateCOGS - tillDateOperatingCost;
  const cashBasisPosition =
    totalReceived +
    partyLedger.totalReceived -
    partyLedger.totalRepaid -
    totalPurchaseCost -
    tillDateOperatingCost;

  const lowStockItems = stockItems.filter((st) => st.inStock > 0 && st.inStock <= 2);
  const outOfStockItems = stockItems.filter((st) => st.inStock <= 0);
  const priceWarningItems = stockItems.filter((st) => st.floorAboveCeiling);

  const collectionPct = totalSales > 0 ? ((totalReceived / totalSales) * 100).toFixed(1) : '100.0';
  const salesProfit = totalSales - tillDateCOGS;
  const salesProfitPct = totalSales > 0 ? (salesProfit / totalSales) * 100 : 0;
  const stockProfitPct =
    stockTotals.totalSalableValue > 0
      ? (stockTotals.expectedProfit / stockTotals.totalSalableValue) * 100
      : 0;

  const kpis = [
    {
      label: 'Total Sales Billed',
      val: fmt(totalSales),
      badge: `${salesProfitPct.toFixed(1)}% profit`,
      badgePositive: salesProfitPct >= 0,
      sub: `${db.sales.length} bills · Gross profit: ${fmt(salesProfit)}`,
      icon: Receipt,
      iconBg: 'bg-blue-50 text-blue-600',
      accent: 'border-t-blue-600',
      tab: 'sales' as TabId,
    },
    {
      label: 'Collections Received',
      val: fmt(totalReceived),
      sub: `${collectionPct}% realization rate`,
      icon: Banknote,
      iconBg: 'bg-emerald-50 text-emerald-600',
      accent: 'border-t-emerald-600',
      text: 'text-emerald-700',
      tab: 'bankbook' as TabId,
    },
    {
      label: 'Total Receivable (Pending)',
      val: fmt(totalReceivable),
      sub: `${pendingBillsCount} customer bills outstanding`,
      icon: Clock,
      iconBg: 'bg-rose-50 text-rose-600',
      accent: 'border-t-rose-500',
      text: totalReceivable > 0 ? 'text-rose-700' : 'text-slate-900',
      tab: 'receivables' as TabId,
    },
    {
      label: 'Total Purchases (Incl. GST)',
      val: fmt(totalPurchaseCost),
      sub: `Input GST credit: ${fmt(totalInputGst)}`,
      icon: ShoppingBag,
      iconBg: 'bg-indigo-50 text-indigo-600',
      accent: 'border-t-indigo-600',
      tab: 'purchases' as TabId,
    },
    {
      label: 'Total Expenses & Rent',
      val: fmt(totalExpenses),
      sub: `Deposits/recoverable: ${fmt(totalExpRec)}`,
      icon: Wallet,
      iconBg: 'bg-rose-50 text-rose-600',
      accent: 'border-t-rose-500',
      tab: 'expenses' as TabId,
    },
    {
      label: 'Stock in Hand (Purchase Cost)',
      val: fmt(stockTotals.totalPurchaseValue),
      sub: `${stockTotals.totalQtyInHand} pcs across ${stockItems.length} varieties`,
      icon: Layers,
      iconBg: 'bg-slate-100 text-slate-700',
      accent: 'border-t-slate-700',
      tab: 'pricing' as TabId,
    },
    {
      label: 'Stock Salable Value (Our Price)',
      val: fmt(stockTotals.totalSalableValue),
      badge: `${stockProfitPct.toFixed(1)}% profit`,
      badgePositive: stockProfitPct >= 0,
      sub: `Expected margin: ${fmt(stockTotals.expectedProfit)}`,
      icon: PackageCheck,
      iconBg: 'bg-emerald-50 text-emerald-600',
      accent: 'border-t-emerald-600',
      text: 'text-emerald-700',
      tab: 'pricing' as TabId,
    },
    {
      label: `${currentYear} Net Surplus / (Deficit)`,
      val: fmtSigned(currentYearNetSurplus),
      sub: 'Net sales less COGS & operating cost',
      icon: currentYearNetSurplus >= 0 ? TrendingUp : Percent,
      iconBg:
        currentYearNetSurplus >= 0
          ? 'bg-emerald-50 text-emerald-600'
          : 'bg-rose-50 text-rose-600',
      accent: currentYearNetSurplus >= 0 ? 'border-t-emerald-600' : 'border-t-rose-600',
      text: currentYearNetSurplus >= 0 ? 'text-emerald-700' : 'text-rose-700',
      tab: 'monthly' as TabId,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Quick Actions & Daily Counter Bar */}
      <div className="ui-card p-3.5 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 bg-gradient-to-r from-white via-white to-slate-50/80">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-blue-600">
                Daily Billing Desk
              </span>
              <span className="text-xs text-slate-300">•</span>
              <span className="text-[11px] sm:text-xs font-mono-code font-medium text-slate-500">{today}</span>
            </div>
            <div className="text-xs sm:text-base font-semibold text-slate-800 mt-0.5">
              Today&apos;s Counter:{' '}
              <span className="font-bold text-slate-900">{todayBills} bills</span> ·{' '}
              <span className="font-extrabold text-emerald-700 tabular-nums">
                {fmt(todaySales)}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => onNavigate?.('sales')}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 rounded-lg bg-[#1A56DB] hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
          >
            <Receipt className="w-3.5 h-3.5" /> + New Bill
          </button>
          <button
            type="button"
            onClick={() => onNavigate?.('purchases')}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold transition cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-blue-600" /> + Purchase
          </button>
          <button
            type="button"
            onClick={() => setMultiLabelOpen(true)}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 rounded-lg border border-amber-300 bg-amber-50/80 hover:bg-amber-100 text-amber-950 text-xs font-bold transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-amber-700" /> Labels
          </button>
          {pendingBillsCount > 0 ? (
            <button
              type="button"
              onClick={() => onNavigate?.('receivables')}
              className="flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-bold transition cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5 text-rose-600" /> {pendingBillsCount} Dues
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate?.('pricing')}
              className="flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold sm:hidden cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-slate-500" /> Inventory
            </button>
          )}
        </div>
      </div>

      {/* 8-Card Executive Financial Grid (Optimized for Mobile 2-Cols) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div
              key={k.label}
              onClick={() => onNavigate?.(k.tab)}
              className={`group ui-card border-t-3 ${k.accent} p-3 sm:p-4 hover:border-slate-300 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between`}
            >
              <div className="flex items-start justify-between gap-1.5 mb-1 sm:mb-2">
                <h4 className="text-[11px] sm:text-xs font-semibold text-slate-500 leading-tight line-clamp-2">{k.label}</h4>
                <div
                  className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shrink-0 ${k.iconBg}`}
                >
                  <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                </div>
              </div>
              <div>
                <div className="flex flex-wrap items-baseline gap-1.5">
                  <span
                    className={`text-sm sm:text-xl font-extrabold tracking-tight tabular-nums ${
                      k.text || 'text-slate-900'
                    }`}
                  >
                    {k.val}
                  </span>
                  {'badge' in k && k.badge && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
                        k.badgePositive
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {k.badge}
                    </span>
                  )}
                </div>
                {k.sub && (
                  <div className="flex items-center justify-between mt-1 sm:mt-1.5 pt-1 sm:pt-1.5 border-t border-slate-100 text-[10px] sm:text-[11px] text-slate-500">
                    <span className="truncate">{k.sub}</span>
                    <ArrowUpRight className="w-3 h-3 text-slate-300 group-hover:text-blue-600 transition-colors shrink-0 hidden sm:inline" />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Actionable Shop Alerts */}
      {(lowStockItems.length > 0 || outOfStockItems.length > 0 || priceWarningItems.length > 0) && (
        <div className="ui-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              Inventory & Pricing Alerts
            </h3>
            <button
              type="button"
              onClick={() => onNavigate?.('pricing')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
            >
              Open Stock & Prices →
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {outOfStockItems.length > 0 && (
              <div
                onClick={() => onNavigate?.('pricing')}
                className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200/80 text-rose-950 cursor-pointer hover:bg-rose-100/70 transition"
              >
                <div className="font-bold flex items-center justify-between mb-1 text-rose-800">
                  <span className="flex items-center gap-1.5">
                    <PackageX className="w-4 h-4" /> Out of Stock
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-rose-200/70 text-[10px] font-extrabold">
                    {outOfStockItems.length} items
                  </span>
                </div>
                <div className="text-slate-700 line-clamp-2 leading-relaxed">
                  {outOfStockItems.map((i) => i.item).join(', ')}
                </div>
              </div>
            )}
            {lowStockItems.length > 0 && (
              <div
                onClick={() => onNavigate?.('pricing')}
                className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80 text-amber-950 cursor-pointer hover:bg-amber-100/70 transition"
              >
                <div className="font-bold flex items-center justify-between mb-1 text-amber-900">
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-4 h-4" /> Low Stock (≤ 2 pcs)
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-200/70 text-[10px] font-extrabold">
                    {lowStockItems.length} items
                  </span>
                </div>
                <div className="text-slate-700 line-clamp-2 leading-relaxed">
                  {lowStockItems.map((i) => `${i.item} (${i.inStock})`).join(', ')}
                </div>
              </div>
            )}
            {priceWarningItems.length > 0 && (
              <div
                onClick={() => onNavigate?.('pricing')}
                className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 cursor-pointer hover:bg-slate-100 transition"
              >
                <div className="font-bold flex items-center justify-between mb-1 text-rose-700">
                  <span className="flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" /> Online Price Warnings
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-extrabold">
                    {priceWarningItems.length}
                  </span>
                </div>
                <div className="text-slate-600 line-clamp-2 leading-relaxed">
                  {priceWarningItems.map((i) => i.item).join(', ')}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Business Overview Ledger Matrix */}
      <div className="ui-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Business Overview & Ledger Matrix</h3>
            <p className="text-xs text-slate-500">
              Consolidated cumulative position across sales, wholesale purchases, expenses, and inventory valuation
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Card 1: Sales & Collections */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-2.5 mb-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700">
                  Sales & Collections Summary
                </h4>
                <span className="w-2 h-2 rounded-full bg-blue-600" />
              </div>
              <dl className="space-y-2.5 text-xs tabular-nums">
                <div className="flex items-center justify-between py-1 border-b border-slate-100">
                  <dt className="text-slate-600 font-medium">Total Sales Billed</dt>
                  <dd className="flex items-center gap-1.5 font-bold text-slate-900 text-sm">
                    <span>{fmt(totalSales)}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        salesProfitPct >= 0
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {salesProfitPct.toFixed(1)}% profit
                    </span>
                  </dd>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-slate-100">
                  <dt className="text-slate-600 font-medium">Collections Received</dt>
                  <dd className="font-bold text-emerald-700 text-sm">{fmt(totalReceived)}</dd>
                </div>
                <div className="flex items-center justify-between py-1">
                  <dt className="text-slate-600 font-medium">Market Receivables (Pending)</dt>
                  <dd className="font-extrabold text-rose-700 text-sm">{fmt(totalReceivable)}</dd>
                </div>
              </dl>
            </div>
            <div className="mt-4 pt-2.5 border-t border-slate-200/70 flex items-center justify-between text-[11px] text-slate-500">
              <span>Collection Realization</span>
              <span className="font-bold text-slate-800">{collectionPct}%</span>
            </div>
          </div>

          {/* Card 2: Purchases, Expenses & GST */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-2.5 mb-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-rose-700">
                  Purchases, Expenses & GST
                </h4>
                <span className="w-2 h-2 rounded-full bg-rose-500" />
              </div>
              <dl className="space-y-2 text-xs tabular-nums">
                <div className="flex items-center justify-between py-1 border-b border-slate-100">
                  <dt className="text-slate-600 font-medium">Total Purchases (Incl. GST)</dt>
                  <dd className="font-bold text-slate-900">{fmt(totalPurchaseCost)}</dd>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-slate-100">
                  <dt className="text-slate-600 font-medium">Input GST Credit</dt>
                  <dd className="font-semibold text-slate-800">{fmt(totalInputGst)}</dd>
                </div>
                <div className="flex items-center justify-between py-1 border-b border-slate-100">
                  <dt className="text-slate-600 font-medium">Total Expenses Paid</dt>
                  <dd className="font-bold text-rose-700">{fmt(totalExpenses)}</dd>
                </div>
                <div className="flex items-center justify-between py-1">
                  <dt className="text-slate-600 font-medium">Receivables / Deposits</dt>
                  <dd className="font-extrabold text-amber-800">{fmt(totalExpRec)}</dd>
                </div>
              </dl>
            </div>
            <div className="mt-4 pt-2.5 border-t border-slate-200/70 flex items-center justify-between text-[11px] text-slate-500">
              <span>Net Operating Outflow</span>
              <span className="font-bold text-rose-700">{fmt(tillDateOperatingCost)}</span>
            </div>
          </div>

          {/* Card 3: Samiksha Account, Operating Cost & Stock */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-2.5 mb-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800">
                  Samiksha Account & Stock Valuation
                </h4>
                <span className="w-2 h-2 rounded-full bg-amber-500" />
              </div>
              <dl className="space-y-1.5 text-xs tabular-nums">
                <div className="flex items-center justify-between py-0.5 border-b border-slate-100">
                  <dt className="text-slate-600 font-medium">Samiksha Bank Balance</dt>
                  <dd
                    className={`font-bold ${
                      bankClosingBalance >= 0 ? 'text-blue-700' : 'text-rose-700'
                    }`}
                  >
                    {fmtSigned(bankClosingBalance)}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-0.5 border-b border-slate-100">
                  <dt className="text-slate-600 font-medium">Cash Book Balance</dt>
                  <dd
                    className={`font-bold ${
                      cashClosingBalance >= 0 ? 'text-slate-900' : 'text-rose-700'
                    }`}
                  >
                    {fmtSigned(cashClosingBalance)}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-0.5 border-b border-slate-100">
                  <dt className="text-slate-600 font-medium">Net Loan Balance (To Pay)</dt>
                  <dd className="font-bold text-amber-800">{fmt(partyLedger.totalBalance)}</dd>
                </div>
                <div className="flex items-center justify-between py-0.5 border-b border-slate-100">
                  <dt className="text-slate-600 font-medium">Operating Cost (All Expenses)</dt>
                  <dd className="font-bold text-rose-700">{fmt(tillDateOperatingCost)}</dd>
                </div>
                <div className="flex items-center justify-between py-0.5 border-b border-slate-100">
                  <dt className="text-slate-600 font-medium">Cost of Goods Sold (COGS)</dt>
                  <dd className="font-semibold text-slate-800">{fmt(tillDateCOGS)}</dd>
                </div>
                <div className="flex items-center justify-between py-0.5 border-b border-slate-100">
                  <dt className="text-slate-600 font-medium">Profit / Loss (Sales - COGS - Op.)</dt>
                  <dd
                    className={`font-extrabold ${
                      tillDateProfitLoss >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {tillDateProfitLoss >= 0 ? 'Profit ' : 'Loss '}
                    {fmt(Math.abs(tillDateProfitLoss))}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-0.5 border-b border-slate-100">
                  <dt className="text-slate-600 font-medium">
                    Cash Position (Collections + Loan - Exp.)
                  </dt>
                  <dd
                    className={`font-bold ${
                      cashBasisPosition >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {fmtSigned(cashBasisPosition)}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-0.5 border-b border-slate-100">
                  <dt className="text-slate-600 font-medium">Stock in Hand (Purchase Cost)</dt>
                  <dd className="font-bold text-slate-900">{fmt(stockTotals.totalPurchaseValue)}</dd>
                </div>
                <div className="flex items-center justify-between py-0.5">
                  <dt className="text-slate-600 font-medium">Stock Salable Value (Sale Price)</dt>
                  <dd className="flex items-center gap-1.5 font-extrabold text-emerald-700">
                    <span>{fmt(stockTotals.totalSalableValue)}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        stockProfitPct >= 0
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {stockProfitPct.toFixed(1)}% profit
                    </span>
                  </dd>
                </div>
              </dl>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-200/70 flex items-center justify-between text-[11px] text-slate-500">
              <span>Active Inventory Catalog</span>
              <span className="font-bold text-slate-800">
                {stockItems.length} Varieties ({stockTotals.totalQtyInHand} pcs)
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
