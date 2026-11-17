import React, { useMemo, useState } from 'react';
import { AlertTriangle, Edit2, Printer, Search, Tags } from 'lucide-react';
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
      {/* 3 Stock Totals Boxes */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white rounded-xl p-4 shadow-xs border border-slate-200 border-l-4 border-l-blue-600">
          <div className="text-xs font-semibold text-slate-500">
            Total Stock in Hand (Purchase Price)
          </div>
          <div className="text-xl font-extrabold text-slate-900">
            {fmt(stockTotals.totalPurchaseValue)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {stockTotals.totalQtyInHand} pcs in stock
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-xs border border-slate-200 border-l-4 border-l-emerald-600">
          <div className="text-xs font-semibold text-slate-500">
            Total Stock Salable Value (Sale Price)
          </div>
          <div className="text-xl font-extrabold text-emerald-700">
            {fmt(stockTotals.totalSalableValue)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            At Our Price · Expected profit: {fmt(stockTotals.expectedProfit)}
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-xs border border-slate-200 border-l-4 border-l-amber-500">
          <div className="text-xs font-semibold text-slate-500">Stock Value at MRP</div>
          <div className="text-xl font-extrabold text-slate-900">
            {fmt(stockTotals.totalMrpValue)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">At Retail MRP</div>
        </div>
      </div>

      {/* Market-Checked Pricing Info */}
      <div className="bg-white rounded-xl p-3.5 shadow-xs border border-slate-200 border-l-4 border-l-slate-900 text-xs text-slate-700 leading-relaxed">
        <strong>Market-Checked Pricing:</strong> Our Price is capped at{' '}
        <strong>Online Price × 1.15</strong> (Sarees × 1.20) and floored at{' '}
        <strong>25% margin</strong>. Blank = built-in default, <code>0</code> = no online limit,
        dark border = custom price saved.
      </div>

      {/* Stock & Prices Table */}
      <div className="bg-white rounded-xl p-5 shadow-xs border border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <h3 className="text-base font-bold text-slate-900">
            Stock Register & Retail Market Selling Prices
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search item or category..."
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg w-52"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
            >
              <Tags className="w-3.5 h-3.5" /> Multi-Item Labels (A4)
            </button>
          </div>
        </div>

        {/* Filter Chips */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {[
            { id: 'all' as StockFilter, label: `All (${counts.all})` },
            { id: 'low' as StockFilter, label: `Low Stock ≤ 2 (${counts.low})` },
            { id: 'warning' as StockFilter, label: `⚠ Price Warnings (${counts.warning})` },
            { id: 'custom' as StockFilter, label: `Custom MRP (${counts.custom})` },
          ].map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setFilterChip(chip.id)}
              className={`px-3 py-1 rounded-full font-semibold border transition cursor-pointer ${
                filterChip === chip.id
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        <div className="overflow-auto max-h-[65vh] border border-slate-200 rounded-lg">
          <table className="w-full text-xs">
            <thead className="bg-[#F8FAFC] text-slate-600 sticky top-0 z-10 shadow-2xs">
              <tr>
                <th className="p-2 text-center bg-amber-100">Sr</th>
                <th className="p-2 text-left">Item Name</th>
                <th className="p-2 text-left">Category</th>
                <th className="p-2 text-right">Bought</th>
                <th className="p-2 text-right">Sold</th>
                <th className="p-2 text-right">Stock</th>
                <th className="p-2 text-right">Landed Cost</th>
                <th className="p-2 text-right bg-amber-50">Retail MRP</th>
                <th className="p-2 text-right bg-emerald-50">Our Price</th>
                <th className="p-2 text-right">Profit/Unit</th>
                <th className="p-2 text-right">Margin %</th>
                <th className="p-2 text-right">Stock Value</th>
                <th className="p-2 text-right bg-sky-50">Online Price ₹</th>
                <th className="p-2 text-left">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={14} className="p-6 text-center text-slate-500">
                    No matching stock items.
                  </td>
                </tr>
              ) : (
                filtered.map((st, idx) => (
                  <tr key={st.item} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="p-2 text-center font-bold bg-amber-50">{idx + 1}</td>
                    <td className="p-2 font-bold">{st.item}</td>
                    <td className="p-2">{st.category}</td>
                    <td className="p-2 text-right">{st.bought}</td>
                    <td className="p-2 text-right">{st.sold}</td>
                    <td className="p-2 text-right">
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold ${
                          st.inStock <= 2
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-emerald-50 text-emerald-800'
                        }`}
                      >
                        {st.inStock}
                      </span>
                    </td>
                    <td className="p-2 text-right">{fmt(st.avgCost)}</td>
                    <td className="p-2 text-right font-bold bg-amber-50 text-slate-900">
                      {fmt(st.mrp)}
                      {st.isCustomMrp && (
                        <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-200 text-[10px]">
                          MRP
                        </span>
                      )}
                    </td>
                    <td className="p-2 text-right font-extrabold bg-emerald-50">
                      {fmt(st.ourPrice)}
                    </td>
                    <td className="p-2 text-right font-semibold text-emerald-700">
                      {fmt(st.profitUnit)}
                    </td>
                    <td className="p-2 text-right">{st.marginPct.toFixed(1)}%</td>
                    <td className="p-2 text-right font-bold">{fmt(st.stockVal)}</td>
                    <td className="p-2 text-right bg-sky-50 min-w-[130px]">
                      <input
                        type="number"
                        min={0}
                        step={1}
                        defaultValue={st.onlineRef > 0 || st.onlineCustom ? st.onlineRef : ''}
                        placeholder="none"
                        onBlur={async (e) => {
                          const v = e.target.value.trim();
                          await setOnlineRef(
                            st.item,
                            v === '' ? null : Math.max(0, Number(v) || 0)
                          );
                        }}
                        className={`w-20 px-2 py-1 text-right rounded bg-white ${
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
                    <td className="p-2 whitespace-nowrap space-x-1">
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
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-100 border border-amber-400 text-amber-950 font-bold cursor-pointer"
                      >
                        <Printer className="w-3 h-3" /> Print Label
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleEditMrp(st.item, st.mrp)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-blue-200 bg-blue-50 text-blue-700 font-semibold cursor-pointer"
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
