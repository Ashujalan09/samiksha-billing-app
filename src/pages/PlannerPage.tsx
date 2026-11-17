import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { fmt } from '../core/formatters';
import { getMRPFromAvgCost } from '../core/pricing';

const PLANNER_CATS = [
  { label: 'Saree', rate: 550, mult: 1.85 },
  { label: 'Kurti', rate: 250, mult: 1.95 },
  { label: 'Dress Material', rate: 350, mult: 1.95 },
  { label: 'Tops', rate: 220, mult: 2.0 },
  { label: 'Jeans', rate: 380, mult: 1.9 },
  { label: 'Leggings', rate: 140, mult: 2.1 },
  { label: 'Suits', rate: 750, mult: 1.8 },
  { label: 'Inner Wear', rate: 80, mult: 2.25 },
  { label: 'Night Wear', rate: 320, mult: 1.95 },
  { label: 'Handkerchief', rate: 25, mult: 2.3 },
  { label: 'Towel', rate: 60, mult: 2.2 },
];

export const PlannerPage: React.FC = () => {
  const { db, stockItems, addMarketItem, deleteMarketItem } = useBilling();
  const [selectedCats, setSelectedCats] = useState<string[]>(['Dress Material']);
  const [budget, setBudget] = useState(25000);
  const [rate, setRate] = useState(350);
  const [gst, setGst] = useState(5);
  const [mult, setMult] = useState(1.95);
  const [roundMode, setRoundMode] = useState<'99' | '50' | '10'>('99');

  const toggleCat = (cat: string) => {
    const next = selectedCats.includes(cat)
      ? selectedCats.filter((c) => c !== cat)
      : [...selectedCats, cat];
    setSelectedCats(next);
    if (next.length > 0) {
      const matched = PLANNER_CATS.filter((c) => next.includes(c.label));
      setRate(Math.round(matched.reduce((s, c) => s + c.rate, 0) / matched.length));
      setMult(Number((matched.reduce((s, c) => s + c.mult, 0) / matched.length).toFixed(2)));
    }
  };

  const landedUnit = rate * (1 + gst / 100);
  const suggestedQty = landedUnit > 0 ? Math.floor(budget / landedUnit) : 0;
  const rawTag = landedUnit * mult;
  const roundedTag =
    roundMode === '99'
      ? Math.ceil(rawTag / 50) * 50 - 1
      : Math.ceil(rawTag / Number(roundMode)) * Number(roundMode);
  const netProfitUnit = roundedTag - landedUnit;
  const grossMargin = roundedTag > 0 ? ((netProfitUnit / roundedTag) * 100).toFixed(1) : '0';

  const handleAddWatchlist = () => {
    const cat = prompt('Enter Collection Category (e.g. Saree, Kurti, Inner Wear):');
    if (!cat) return;
    const variety = prompt('Enter Product / Variety Name:');
    if (!variety) return;
    const wholesaleRange = prompt('Wholesale Price Range:', '₹300 – ₹600') || '₹300 – ₹600';
    void addMarketItem({
      cat: cat.trim(),
      variety: variety.trim(),
      marketStatus: 'Verified Available in Indian Wholesale Market',
      wholesaleRange,
    });
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl p-5 shadow-xs border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h3 className="text-base font-bold text-slate-900">
            Wholesale Purchase Budget & Margin Calculator
          </h3>
          <button
            type="button"
            onClick={() =>
              setSelectedCats(
                selectedCats.length === PLANNER_CATS.length
                  ? []
                  : PLANNER_CATS.map((c) => c.label)
              )
            }
            className="px-3 py-1 rounded border border-slate-300 text-xs font-semibold cursor-pointer"
          >
            {selectedCats.length === PLANNER_CATS.length ? 'Unselect All' : '✔ Select All'}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
          {PLANNER_CATS.map((c) => (
            <label key={c.label} className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={selectedCats.includes(c.label)}
                onChange={() => toggleCat(c.label)}
                className="accent-blue-600"
              />
              {c.label}
            </label>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Total Budget (₹)</label>
            <input
              type="number"
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value || 0))}
              className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Avg Cost / Unit (₹)</label>
            <input
              type="number"
              value={rate}
              onChange={(e) => setRate(Number(e.target.value || 0))}
              className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Purchase GST (%)</label>
            <input
              type="number"
              value={gst}
              onChange={(e) => setGst(Number(e.target.value || 0))}
              className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Retail Multiplier</label>
            <input
              type="number"
              step="0.05"
              value={mult}
              onChange={(e) => setMult(Number(e.target.value || 1))}
              className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Tag Ending</label>
            <select
              value={roundMode}
              onChange={(e) => setRoundMode(e.target.value as '99' | '50' | '10')}
              className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
            >
              <option value="99">₹X99 / ₹X49</option>
              <option value="50">Nearest ₹50</option>
              <option value="10">Nearest ₹10</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 bg-amber-50 border border-amber-200 rounded-lg p-4">
          <div>
            <div className="text-[11px] text-slate-500">Categories</div>
            <div className="text-base font-bold text-slate-900">{selectedCats.length} Selected</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Avg Landed / Unit</div>
            <div className="text-base font-bold">{fmt(landedUnit)}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Units on Budget</div>
            <div className="text-lg font-extrabold text-slate-900">{suggestedQty} Pcs</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Avg Retail Tag</div>
            <div className="text-lg font-extrabold text-rose-700">{fmt(roundedTag)}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Gross Margin</div>
            <div className="text-base font-bold text-emerald-700">{grossMargin}%</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Projected Lot Profit</div>
            <div className="text-base font-bold text-emerald-700">
              {fmt(netProfitUnit * suggestedQty)}
            </div>
          </div>
        </div>
      </div>

      {/* Live Market Catalog */}
      <div className="bg-white rounded-xl p-5 shadow-xs border border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h3 className="text-base font-bold text-slate-900">
            Live Market Product Catalog & Availability Tracker
          </h3>
          <button
            type="button"
            onClick={handleAddWatchlist}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Watchlist Product
          </button>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-xs">
            <thead className="bg-[#F8FAFC] text-slate-600">
              <tr>
                <th className="p-2.5 text-left">Category</th>
                <th className="p-2.5 text-left">Product / Variety</th>
                <th className="p-2.5 text-left">Market Availability</th>
                <th className="p-2.5 text-left">Shop Stock Status</th>
                <th className="p-2.5 text-right">Wholesale Range</th>
                <th className="p-2.5 text-right">Recommended MRP</th>
                <th className="p-2.5 text-left">Action</th>
              </tr>
            </thead>
            <tbody>
              {db.marketCatalog.map((m, idx) => {
                const kws = m.variety
                  .toLowerCase()
                  .replace(/[()]/g, '')
                  .split(/\s+/)
                  .filter((w) => w.length > 3 && !['saree', 'wear', 'cotton', 'sets', 'with'].includes(w));
                const matched = stockItems.filter(
                  (st) =>
                    st.item.toLowerCase().includes(m.variety.toLowerCase()) ||
                    kws.some((kw) => st.item.toLowerCase().includes(kw))
                );
                const totalStock = matched.reduce((s, st) => s + Math.max(0, st.inStock), 0);
                const recMrp =
                  matched.length > 0
                    ? matched[0].mrp
                    : getMRPFromAvgCost(300, m.cat, m.variety, db.pricingSettings, db.onlineRef);

                return (
                  <tr key={m.id || idx} className="border-t border-slate-100">
                    <td className="p-2.5 font-bold">{m.cat}</td>
                    <td className="p-2.5">{m.variety}</td>
                    <td className="p-2.5 text-blue-700 font-semibold">✓ {m.marketStatus}</td>
                    <td className="p-2.5">
                      {matched.length > 0 && totalStock > 0 ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-semibold">
                          In Stock ({totalStock} pcs)
                        </span>
                      ) : matched.length > 0 ? (
                        <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-semibold">
                          Out of Stock
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-semibold">
                          Not Stocked
                        </span>
                      )}
                    </td>
                    <td className="p-2.5 text-right">{m.wholesaleRange}</td>
                    <td className="p-2.5 text-right font-bold text-slate-900">{fmt(recMrp)}</td>
                    <td className="p-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm('Remove from Market Watchlist?')) {
                            void deleteMarketItem(m, idx);
                          }
                        }}
                        className="p-1 text-rose-700 hover:bg-rose-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
