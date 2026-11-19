import React, { useMemo, useState } from 'react';
import { AlertTriangle, Edit2, Info, LayoutGrid, List, Printer, Search, Tags } from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { fmt } from '../core/formatters';

type StockFilter = 'all' | 'low' | 'warning' | 'custom';

export const StockPricesPage: React.FC = () => {
  const {
    stockItems,
    stockTotals,
    setCustomMrp,
    setOnlineRef,
    setLabelToPrint,
    setMultiLabelOpen,
    notify,
  } = useBilling();
  const [search, setSearch] = useState('');
  const [filterChip, setFilterChip] = useState<StockFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [mobileView, setMobileView] = useState<'cards' | 'table'>('cards');

  const categories = useMemo(
    () =>
      Array.from(new Set(stockItems.map((st) => (st.category || '').trim()).filter(Boolean))).sort(),
    [stockItems]
  );

  const counts = useMemo(
    () => ({
      all: stockItems.length,
      low: stockItems.filter((st) => st.inStock <= 2).length,
      warning: stockItems.filter((st) => st.floorAboveCeiling).length,
      custom: stockItems.filter((st) => st.isCustomMrp).length,
    }),
    [stockItems]
  );

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return stockItems.filter((st) => {
      if (categoryFilter !== 'ALL' && (st.category || '').trim() !== categoryFilter) return false;
      if (filterChip === 'low' && st.inStock > 2) return false;
      if (filterChip === 'warning' && !st.floorAboveCeiling) return false;
      if (filterChip === 'custom' && !st.isCustomMrp) return false;
      if (q && !st.item.toLowerCase().includes(q) && !st.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [stockItems, search, filterChip, categoryFilter]);

  const handleEditMrp = async (itemKey: string, currentMrp: number) => {
    const val = prompt(
      `Enter new Retail Selling Price (MRP) for "${itemKey}" (leave blank to reset to formula):`,
      String(currentMrp)
    );
    if (val === null) return;
    if (val.trim() === '') {
      await setCustomMrp(itemKey, null);
      notify(`Reset MRP for ${itemKey} to formula`, 'info');
      return;
    }
    const num = Number(val);
    if (!Number.isNaN(num) && num > 0) {
      await setCustomMrp(itemKey, num);
      notify(`Updated MRP for ${itemKey} to ${fmt(num)}`);
    }
  };

  return (
    <div className="space-y-4">
      {/* 3 Stock Valuation Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="ui-card border-t-3 border-t-blue-600 p-4">
          <div className="text-xs font-semibold text-slate-500">
            Total Stock in Hand (Purchase Price)
          </div>
          <div className="text-xl font-extrabold text-slate-900 mt-1 tabular-nums">
            {fmt(stockTotals.totalPurchaseValue)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {stockTotals.totalQtyInHand} pcs across {stockItems.length} varieties
          </div>
        </div>
        <div className="ui-card border-t-3 border-t-emerald-600 p-4">
          <div className="text-xs font-semibold text-slate-500">
            Total Stock Salable Value (Sale Price)
          </div>
          <div className="text-xl font-extrabold text-emerald-700 mt-1 tabular-nums">
            {fmt(stockTotals.totalSalableValue)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            At Our Price · Expected profit:{' '}
            <strong className="text-emerald-700">{fmt(stockTotals.expectedProfit)}</strong>
          </div>
        </div>
        <div className="ui-card border-t-3 border-t-amber-500 p-4">
          <div className="text-xs font-semibold text-slate-500">Stock Value at MRP</div>
          <div className="text-xl font-extrabold text-slate-900 mt-1 tabular-nums">
            {fmt(stockTotals.totalMrpValue)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">At Printed Retail Tag MRP</div>
        </div>
      </div>

      {/* Market-Checked Pricing Info Banner */}
      <div className="ui-card px-4 py-3 bg-slate-50/70 flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
        <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
        <div>
          <strong className="text-slate-900">Market-Checked Pricing Engine:</strong> Our Price is
          capped at <strong className="text-slate-800">Online Price × 1.15</strong> (Sarees × 1.20)
          and floored at <strong className="text-slate-800">25% minimum margin</strong>. Blank =
          built-in reference, <code className="font-mono-code bg-white px-1 rounded border">0</code>{' '}
          = no online ceiling, dark border = custom online price saved.
        </div>
      </div>

      {/* Stock & Prices Table Card */}
      <div className="ui-card p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Stock Register & Retail Market Selling Prices
            </h3>
            <p className="text-xs text-slate-500">
              Showing {filtered.length} of {stockItems.length} stock varieties
            </p>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
            <div className="relative w-full sm:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search item or category..."
                className="ui-input !pl-10 w-full text-xs"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="ui-input w-full sm:w-44 text-xs font-medium"
            >
              <option value="ALL">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setMultiLabelOpen(true)}
              className="w-full sm:w-auto justify-center inline-flex items-center gap-1.5 px-3.5 py-2.5 sm:py-2 rounded-lg bg-[#161D2E] hover:bg-slate-800 text-white text-xs font-bold shadow-2xs transition cursor-pointer min-h-[40px] sm:min-h-0 shrink-0"
            >
              <Tags className="w-3.5 h-3.5" /> Multi-Item Labels
            </button>
          </div>
        </div>

        {/* Filter Chips & Mobile View Switch */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
          <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1 touch-pan-x text-xs">
            {[
              { id: 'all' as StockFilter, label: `All (${counts.all})` },
              { id: 'low' as StockFilter, label: `Low Stock (${counts.low})` },
              { id: 'warning' as StockFilter, label: `Price Alert (${counts.warning})` },
              { id: 'custom' as StockFilter, label: `Custom MRP (${counts.custom})` },
            ].map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilterChip(chip.id)}
                className={`px-3 py-1.5 rounded-full font-semibold border transition cursor-pointer whitespace-nowrap shrink-0 text-xs ${
                  filterChip === chip.id
                    ? 'bg-[#1A56DB] text-white border-[#1A56DB] shadow-2xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* View Toggle on Mobile */}
          <div className="flex sm:hidden items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 shrink-0">
            <button
              type="button"
              onClick={() => setMobileView('cards')}
              className={`p-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                mobileView === 'cards' ? 'bg-white shadow-2xs text-blue-700' : 'text-slate-500'
              }`}
              title="Card View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setMobileView('table')}
              className={`p-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                mobileView === 'table' ? 'bg-white shadow-2xs text-blue-700' : 'text-slate-500'
              }`}
              title="Table View"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Responsive Cards View */}
        {mobileView === 'cards' && (
          <div className="sm:hidden space-y-3">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-slate-500 bg-white border border-slate-200 rounded-xl text-xs">
                No matching stock items found.
              </div>
            ) : (
              filtered.map((st, idx) => (
                <div
                  key={st.item}
                  className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-[10px] font-bold text-slate-400 font-mono-code shrink-0">
                          #{idx + 1}
                        </span>
                        <h4 className="font-bold text-slate-900 text-sm truncate">{st.item}</h4>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{st.category}</div>
                    </div>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold shrink-0 ${
                        st.inStock <= 2
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-emerald-50 text-emerald-800 border border-emerald-200/60'
                      }`}
                    >
                      {st.inStock} pcs
                    </span>
                  </div>

                  {/* Pricing Grid */}
                  <div className="grid grid-cols-2 gap-2 bg-slate-50/90 border border-slate-100 p-2.5 rounded-lg text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">
                        Our Price
                      </span>
                      <span className="text-base font-extrabold text-emerald-800 tabular-nums">
                        {fmt(st.ourPrice)}
                      </span>
                      <div className="text-[10px] text-emerald-700 font-medium">
                        Profit: {fmt(st.profitUnit)} ({st.marginPct.toFixed(0)}%)
                      </div>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">
                        Retail MRP
                      </span>
                      <span className="text-sm font-bold text-slate-900 tabular-nums">
                        {fmt(st.mrp)}
                      </span>
                      <div className="text-[10px] text-slate-500">
                        Cost: {fmt(st.avgCost)}
                      </div>
                    </div>
                  </div>

                  {/* Actions & Online Ref */}
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-slate-500">Online:</span>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        defaultValue={st.onlineRef > 0 || st.onlineCustom ? st.onlineRef : ''}
                        placeholder="0"
                        onFocus={(e) => e.target.select()}
                        onBlur={async (e) => {
                          const v = e.target.value.trim();
                          await setOnlineRef(
                            st.item,
                            v === '' ? null : Math.max(0, Number(v) || 0)
                          );
                        }}
                        className={`w-16 px-2 py-1 text-right rounded-md bg-white text-xs tabular-nums ${
                          st.onlineCustom
                            ? 'border-2 border-slate-900 font-bold'
                            : 'border border-slate-300'
                        }`}
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setLabelToPrint({
                            item: st.item,
                            category: st.category,
                            mrp: st.mrp,
                            ourPrice: st.ourPrice,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 text-xs font-bold cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5 text-amber-700" /> Label
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleEditMrp(st.item, st.mrp)}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                        title="Edit MRP"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        <div className={`overflow-auto max-h-[68vh] border border-slate-200 rounded-xl ${mobileView === 'cards' ? 'hidden sm:block' : 'block'}`}>
          <table className="ui-table">
            <thead className="sticky top-0 z-10 shadow-2xs">
              <tr>
                <th className="text-center bg-slate-100">Sr</th>
                <th className="text-left">Item Name</th>
                <th className="text-left">Category</th>
                <th className="text-right">Bought</th>
                <th className="text-right">Sold</th>
                <th className="text-right">Stock</th>
                <th className="text-right">Landed Cost</th>
                <th className="text-right bg-amber-50/90 text-amber-900">Retail MRP</th>
                <th className="text-right bg-emerald-50/90 text-emerald-900">Our Price</th>
                <th className="text-right">Profit/Unit</th>
                <th className="text-right">Margin %</th>
                <th className="text-right">Stock Value</th>
                <th className="text-right bg-sky-50/90 text-sky-900">Online Price ₹</th>
                <th className="text-left">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={14} className="p-8 text-center text-slate-500">
                    No matching stock items found.
                  </td>
                </tr>
              ) : (
                filtered.map((st, idx) => (
                  <tr key={st.item}>
                    <td className="text-center font-mono-code font-bold text-slate-500 bg-slate-50/60">
                      {idx + 1}
                    </td>
                    <td className="font-bold text-slate-900">{st.item}</td>
                    <td className="text-slate-600">{st.category}</td>
                    <td className="text-right text-slate-600">{st.bought}</td>
                    <td className="text-right text-slate-600">{st.sold}</td>
                    <td className="text-right">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          st.inStock <= 2
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-emerald-50 text-emerald-800 border border-emerald-200/60'
                        }`}
                      >
                        {st.inStock}
                      </span>
                    </td>
                    <td className="text-right text-slate-700">{fmt(st.avgCost)}</td>
                    <td className="text-right font-bold bg-amber-50/50 text-slate-900">
                      {fmt(st.mrp)}
                      {st.isCustomMrp && (
                        <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-200/80 text-amber-950 text-[10px] font-extrabold">
                          MRP
                        </span>
                      )}
                    </td>
                    <td className="text-right font-extrabold bg-emerald-50/50 text-emerald-800">
                      {fmt(st.ourPrice)}
                    </td>
                    <td className="text-right font-semibold text-emerald-700">
                      {fmt(st.profitUnit)}
                    </td>
                    <td className="text-right text-slate-600">{st.marginPct.toFixed(1)}%</td>
                    <td className="text-right font-bold text-slate-900">{fmt(st.stockVal)}</td>
                    <td className="text-right bg-sky-50/40 min-w-[130px]">
                      <input
                        type="number"
                        min={0}
                        step={1}
                        defaultValue={st.onlineRef > 0 || st.onlineCustom ? st.onlineRef : ''}
                        placeholder="0"
                        onFocus={(e) => e.target.select()}
                        onBlur={async (e) => {
                          const v = e.target.value.trim();
                          await setOnlineRef(
                            st.item,
                            v === '' ? null : Math.max(0, Number(v) || 0)
                          );
                        }}
                        className={`w-20 px-2 py-1 text-right rounded-md bg-white text-xs tabular-nums ${
                          st.onlineCustom
                            ? 'border-2 border-slate-900 font-bold'
                            : 'border border-slate-300'
                        }`}
                      />
                      {st.floorAboveCeiling && (
                        <div className="flex items-center justify-end gap-1 text-[10px] text-rose-700 font-bold mt-1">
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          <span>Floor &gt; Ceiling</span>
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() =>
                          setLabelToPrint({
                            item: st.item,
                            category: st.category,
                            mrp: st.mrp,
                            ourPrice: st.ourPrice,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 font-bold cursor-pointer"
                      >
                        <Printer className="w-3 h-3 text-amber-700" /> Print Label
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleEditMrp(st.item, st.mrp)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-700 font-semibold cursor-pointer"
                      >
                        <Edit2 className="w-3 h-3" /> Edit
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
