import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Percent,
  Sparkles,
  Tag,
  Undo2,
  X,
} from 'lucide-react';
import type { StockItemSummary } from '../core/ledger';
import { charm9 } from '../core/pricing';
import { fmt } from '../core/formatters';

interface ClearanceModalProps {
  selectedItems: StockItemSummary[];
  onClose: () => void;
  onApply: (
    items: {
      itemKey: string;
      originalSalePrice: number;
      clearancePrice: number;
      discountPct: number;
    }[]
  ) => Promise<void>;
  onRevert?: (itemKeys: string[]) => Promise<void>;
}

const PRESET_DISCOUNTS = [10, 15, 20, 25, 30, 40, 50];

export const ClearanceModal: React.FC<ClearanceModalProps> = ({
  selectedItems,
  onClose,
  onApply,
  onRevert,
}) => {
  const [discountType, setDiscountType] = useState<'percent' | 'flat'>('percent');
  const [discountVal, setDiscountVal] = useState<number>(20);
  const [useCharm9, setUseCharm9] = useState<boolean>(true);
  const [customPriceOverrides, setCustomPriceOverrides] = useState<Record<string, number>>({});
  const [isApplying, setIsApplying] = useState<boolean>(false);

  // Compute calculated values for each selected item
  const previewItems = useMemo(() => {
    return selectedItems.map((item) => {
      // Baseline sale price is originalSalePrice if already on clearance, otherwise current ourPrice
      const baseSalePrice =
        item.isClearance && item.originalSalePrice && item.originalSalePrice > 0
          ? item.originalSalePrice
          : item.ourPrice;

      let clearancePrice = baseSalePrice;
      let effectivePct = 0;

      if (customPriceOverrides[item.item] !== undefined) {
        clearancePrice = customPriceOverrides[item.item];
        effectivePct =
          baseSalePrice > 0
            ? Math.round(((baseSalePrice - clearancePrice) / baseSalePrice) * 100)
            : 0;
      } else {
        if (discountType === 'percent') {
          const pct = Math.max(0, Math.min(95, Number(discountVal) || 0));
          const discounted = baseSalePrice * (1 - pct / 100);
          clearancePrice = useCharm9
            ? Math.min(baseSalePrice, charm9(discounted, 19))
            : Math.max(1, Math.round(discounted));
          effectivePct =
            baseSalePrice > 0
              ? Math.round(((baseSalePrice - clearancePrice) / baseSalePrice) * 100)
              : pct;
        } else {
          const flat = Math.max(0, Number(discountVal) || 0);
          const discounted = Math.max(1, baseSalePrice - flat);
          clearancePrice = useCharm9
            ? Math.min(baseSalePrice, charm9(discounted, 19))
            : Math.max(1, Math.round(discounted));
          effectivePct =
            baseSalePrice > 0
              ? Math.round(((baseSalePrice - clearancePrice) / baseSalePrice) * 100)
              : 0;
        }
      }

      // Profit & margin based on Landed Cost (avgCost)
      const avgCost = item.avgCost || 0;
      const profit = clearancePrice - avgCost;
      const marginPct = clearancePrice > 0 ? (profit / clearancePrice) * 100 : 0;
      const isBelowCost = avgCost > 0 && clearancePrice < avgCost;

      return {
        item,
        baseSalePrice,
        clearancePrice,
        effectivePct,
        profit,
        marginPct,
        isBelowCost,
      };
    });
  }, [selectedItems, discountType, discountVal, useCharm9, customPriceOverrides]);

  const belowCostCount = previewItems.filter((p) => p.isBelowCost).length;
  const anyAlreadyClearance = selectedItems.some((it) => it.isClearance);

  const handleApply = async () => {
    setIsApplying(true);
    try {
      const payload = previewItems.map((p) => ({
        itemKey: p.item.item,
        originalSalePrice: p.baseSalePrice,
        clearancePrice: p.clearancePrice,
        discountPct: p.effectivePct,
      }));
      await onApply(payload);
      onClose();
    } finally {
      setIsApplying(false);
    }
  };

  const handleRevertSelected = async () => {
    if (!onRevert) return;
    setIsApplying(true);
    try {
      await onRevert(selectedItems.map((it) => it.item));
      onClose();
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-gradient-to-r from-amber-500/10 via-rose-500/5 to-transparent">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-300 text-amber-700 flex items-center justify-center shadow-2xs">
              <Sparkles className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">Set Sale Clearance Price</h3>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                  {selectedItems.length} {selectedItems.length === 1 ? 'item' : 'items'} selected
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Discount is applied directly to the active <strong>Sale Price</strong>. Original sale
                prices are preserved for easy adjustments or 1-click revert.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Controls Section */}
        <div className="p-4 sm:p-5 bg-slate-50/70 border-b border-slate-200 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4 items-center">
            {/* Discount Type Toggle */}
            <div className="md:col-span-4 flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200 shadow-2xs">
              <button
                type="button"
                onClick={() => {
                  setDiscountType('percent');
                  if (discountVal > 90) setDiscountVal(20);
                }}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  discountType === 'percent'
                    ? '!bg-amber-600 !text-white shadow-2xs'
                    : '!bg-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Percent className="w-3.5 h-3.5" />
                Percentage Discount
              </button>
              <button
                type="button"
                onClick={() => {
                  setDiscountType('flat');
                  if (discountVal > 500) setDiscountVal(50);
                }}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  discountType === 'flat'
                    ? '!bg-amber-600 !text-white shadow-2xs'
                    : '!bg-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Tag className="w-3.5 h-3.5" />
                Flat ₹ Discount
              </button>
            </div>

            {/* Discount Value Input */}
            <div className="md:col-span-4 flex items-center gap-2">
              <label className="text-xs font-medium text-slate-700 shrink-0">
                {discountType === 'percent' ? 'Discount %:' : 'Discount Amount:'}
              </label>
              <div className="relative flex-1">
                <input
                  type="number"
                  min="0"
                  max={discountType === 'percent' ? '90' : '99999'}
                  value={discountVal || ''}
                  onChange={(e) => setDiscountVal(Number(e.target.value) || 0)}
                  placeholder="0"
                  className="w-full text-sm font-semibold rounded-lg border border-slate-300 bg-white py-1.5 px-3 pr-8 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                  {discountType === 'percent' ? '%' : '₹'}
                </span>
              </div>
            </div>

            {/* Round to charm 9 toggle */}
            <div className="md:col-span-4 flex items-center justify-end">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={useCharm9}
                  onChange={(e) => setUseCharm9(e.target.checked)}
                  className="rounded border-slate-300 text-amber-600 focus:ring-amber-500 w-4 h-4"
                />
                <span className="font-medium">Charm 9 retail price (e.g. ₹89, ₹99)</span>
              </label>
            </div>
          </div>

          {/* Preset Quick Chips (only for percent) */}
          {discountType === 'percent' && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] font-medium text-slate-500 mr-1">Quick Presets:</span>
              {PRESET_DISCOUNTS.map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setDiscountVal(pct)}
                  className={`text-xs px-2.5 py-1 rounded-lg font-semibold transition-colors border ${
                    discountVal === pct
                      ? 'bg-amber-100 border-amber-300 text-amber-900 shadow-2xs'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {pct}% OFF
                </button>
              ))}
            </div>
          )}

          {/* Below cost alert warning */}
          {belowCostCount > 0 && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-800 text-xs">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                <strong>Caution:</strong> {belowCostCount}{' '}
                {belowCostCount === 1 ? 'item has' : 'items have'} clearance price below landed
                cost. Review the highlighted items below before applying.
              </span>
            </div>
          )}
        </div>

        {/* Item Preview Table */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 max-h-[46vh]">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-100/80 sticky top-0 z-10 text-[11px] uppercase tracking-wider text-slate-600 font-bold border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3">Item & Category</th>
                <th className="py-2.5 px-3 text-right">In Stock</th>
                <th className="py-2.5 px-3 text-right">Landed Cost</th>
                <th className="py-2.5 px-3 text-right">Retail MRP</th>
                <th className="py-2.5 px-3 text-right">Current Sale Price</th>
                <th className="py-2.5 px-3 text-center">Discount</th>
                <th className="py-2.5 px-3 text-right">New Clearance Price</th>
                <th className="py-2.5 px-3 text-right">Unit Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {previewItems.map((p) => {
                const alreadyOnClearance = p.item.isClearance;
                return (
                  <tr
                    key={p.item.item}
                    className={`hover:bg-slate-50/80 transition-colors ${
                      p.isBelowCost ? 'bg-rose-50/40' : ''
                    }`}
                  >
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                        {p.item.item}
                        {alreadyOnClearance && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-sm bg-amber-100 text-amber-800">
                            Currently Clearance
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">{p.item.category}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-slate-700">
                      {p.item.inStock} pcs
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-600 font-medium">
                      {fmt(p.item.avgCost)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-500 line-through">
                      {fmt(p.item.mrp)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <span className="font-semibold text-slate-800">
                        {fmt(p.baseSalePrice)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                        -{p.effectivePct}%
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <span className="text-slate-400 font-normal">
                          <ArrowRight className="w-3 h-3 inline" />
                        </span>
                        <input
                          type="number"
                          value={p.clearancePrice}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 0;
                            setCustomPriceOverrides((prev) => ({
                              ...prev,
                              [p.item.item]: val,
                            }));
                          }}
                          className="w-20 text-right font-bold text-sm text-amber-700 rounded-md border border-slate-300 py-0.5 px-1.5 focus:outline-none focus:ring-1 focus:ring-amber-500 bg-white"
                        />
                      </div>
                      {p.isBelowCost && (
                        <div className="text-[10px] font-semibold text-rose-600 mt-0.5">
                          Cost: {fmt(p.item.avgCost)}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <span
                        className={`font-semibold text-xs ${
                          p.marginPct < 0
                            ? 'text-rose-600'
                            : p.marginPct < 15
                            ? 'text-amber-600'
                            : 'text-emerald-600'
                        }`}
                      >
                        {p.marginPct.toFixed(0)}%
                      </span>
                      <div className="text-[10px] text-slate-400">
                        +{fmt(p.profit)}/pc
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/90 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-slate-500 text-center sm:text-left">
            Clearance price becomes active across billing, barcode labels, and valuation.
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            {anyAlreadyClearance && onRevert && (
              <button
                type="button"
                onClick={handleRevertSelected}
                disabled={isApplying}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl flex items-center gap-1.5 transition-colors shadow-2xs"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Revert to Original Price
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              disabled={isApplying}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              disabled={isApplying || previewItems.length === 0}
              className="px-5 py-2 text-xs font-bold text-white bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-700 hover:to-amber-600 rounded-xl shadow-sm flex items-center gap-1.5 transition-all disabled:opacity-50"
            >
              {isApplying ? (
                <>Applying...</>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  Apply Clearance ({previewItems.length})
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
