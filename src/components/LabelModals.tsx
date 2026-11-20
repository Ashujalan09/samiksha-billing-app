import React, { useMemo, useState } from 'react';
import { Printer, Tags, X } from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { fmt } from '../core/formatters';

const StickerCard: React.FC<{
  shopName: string;
  mobile: string;
  item: string;
  category: string;
  mrp: number;
  ourPrice: number;
  compact?: boolean;
  isClearance?: boolean;
  clearanceDiscountPct?: number;
  originalSalePrice?: number;
}> = ({
  shopName,
  mobile,
  item,
  category,
  mrp,
  ourPrice,
  compact,
  isClearance,
  clearanceDiscountPct,
  originalSalePrice,
}) => (
  <div
    className={`border border-slate-900 bg-white text-center font-sans ${
      compact ? 'p-1 text-[8px]' : 'p-2.5 w-52 mx-auto rounded-xs shadow-2xs print:shadow-none'
    }`}
  >
    <div className={`font-extrabold ${compact ? 'text-[8px]' : 'text-xs'}`}>{shopName}</div>
    <div className={`text-slate-500 ${compact ? 'text-[7px]' : 'text-[10px]'}`}>Mundhwa, Pune</div>
    <div className={`font-bold text-slate-900 ${compact ? 'text-[7px]' : 'text-[10px]'}`}>
      Mobile: {mobile}
    </div>
    <hr className="my-1 border-slate-300" />
    {isClearance && (
      <div
        className={`bg-slate-950 text-white font-black uppercase tracking-wider ${
          compact ? 'text-[6px] py-0.2 px-0.5 mb-0.5 rounded-2xs' : 'text-[9px] py-0.5 px-1 rounded-2xs mb-1'
        }`}
      >
        CLEARANCE SALE {clearanceDiscountPct ? `· ${clearanceDiscountPct}% OFF` : ''}
      </div>
    )}
    <div className={`font-extrabold ${compact ? 'text-[9px]' : 'text-sm'}`}>{item}</div>
    <div className={`text-slate-500 ${compact ? 'text-[7px]' : 'text-[10px]'}`}>{category}</div>
    <div
      className={`flex items-center justify-center gap-1.5 line-through text-slate-400 ${
        compact ? 'text-[7px]' : 'text-xs'
      }`}
    >
      <span>MRP {fmt(mrp)}</span>
      {isClearance && originalSalePrice && originalSalePrice > ourPrice && (
        <span className="text-slate-500 font-semibold">
          Was: {fmt(originalSalePrice).replace(/\.00$/, '')}
        </span>
      )}
    </div>
    <div className={`font-black leading-tight tabular-nums ${compact ? 'text-sm' : 'text-3xl'}`}>
      {fmt(ourPrice).replace(/\.00$/, '')}
    </div>
    {isClearance ? (
      <div
        className={`font-black uppercase tracking-tight text-slate-950 ${
          compact ? 'text-[7px]' : 'text-[10px]'
        }`}
      >
        CLEARANCE PRICE - FIXED PRICE
      </div>
    ) : (
      <div className={`${compact ? 'text-[7px]' : 'text-[10px] font-medium text-slate-600'}`}>
        Our Price - Fixed Price
      </div>
    )}
  </div>
);

export const LabelModals: React.FC = () => {
  const {
    db,
    stockItems,
    labelToPrint,
    setLabelToPrint,
    multiLabelOpen,
    setMultiLabelOpen,
  } = useBilling();

  const [printMode, setPrintMode] = useState<'thermal' | 'a4' | null>(null);
  const [thermalQty, setThermalQty] = useState(1);
  const [search, setSearch] = useState('');
  const [qtyMap, setQtyMap] = useState<Record<string, number>>({});
  const [multiPrinting, setMultiPrinting] = useState<'a4' | 'thermal' | null>(null);

  const filteredItems = useMemo(() => {
    const q = search.toLowerCase().trim();
    const sorted = [...stockItems].sort((a, b) => a.item.localeCompare(b.item));
    if (!q) return sorted;
    return sorted.filter(
      (it) => it.item.toLowerCase().includes(q) || it.category.toLowerCase().includes(q)
    );
  }, [stockItems, search]);

  const selectedEntries = useMemo(
    () =>
      stockItems
        .filter((it) => (qtyMap[it.item] || 0) > 0)
        .map((it) => ({ ...it, qty: qtyMap[it.item] || 0 })),
    [stockItems, qtyMap]
  );

  const totalStickers = selectedEntries.reduce((s, e) => s + e.qty, 0);
  const totalPages = totalStickers > 0 ? Math.ceil(totalStickers / 32) : 0;

  if (printMode && labelToPrint) {
    const count = printMode === 'a4' ? 32 : Math.max(1, thermalQty);
    return (
      <div className="fixed inset-0 z-50 bg-white overflow-y-auto p-4">
        {printMode === 'thermal' && (
          <style>{`@media print { @page { size: 54mm 40mm; margin: 1mm; } }`}</style>
        )}
        <div className="no-print flex justify-between items-center mb-4 border-b border-slate-200 pb-3">
          <span className="font-bold text-sm text-slate-900">
            {printMode === 'a4'
              ? 'A4 Sheet (32 Labels)'
              : `Thermal Label Roll (${count} label${count === 1 ? '' : 's'} · 54×40mm)`}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-1.5 rounded-lg bg-[#1A56DB] hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
            >
              Print Now
            </button>
            <button
              type="button"
              onClick={() => setPrintMode(null)}
              className="px-4 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
            >
              Back
            </button>
          </div>
        </div>
        <div
          className={
            printMode === 'a4'
              ? 'grid grid-cols-8 gap-1.5'
              : 'flex flex-col items-center gap-4 print:gap-0'
          }
        >
          {Array.from({ length: count }).map((_, i) => (
            <div
              key={i}
              className={printMode === 'thermal' ? 'print:break-after-page' : ''}
            >
              <StickerCard
                shopName={db.shopProps.shopName}
                mobile={db.shopProps.mobile}
                item={labelToPrint.item}
                category={labelToPrint.category}
                mrp={labelToPrint.mrp}
                ourPrice={labelToPrint.ourPrice}
                compact={printMode === 'a4'}
                isClearance={labelToPrint.isClearance}
                clearanceDiscountPct={labelToPrint.clearanceDiscountPct}
                originalSalePrice={labelToPrint.originalSalePrice}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (multiPrinting) {
    const expanded = selectedEntries.flatMap((e) =>
      Array.from({ length: e.qty }, () => e)
    );
    const isThermal = multiPrinting === 'thermal';
    return (
      <div className="fixed inset-0 z-50 bg-white overflow-y-auto p-4">
        {isThermal && (
          <style>{`@media print { @page { size: 54mm 40mm; margin: 1mm; } }`}</style>
        )}
        <div className="no-print flex justify-between items-center mb-4 border-b border-slate-200 pb-3">
          <span className="font-bold text-sm text-slate-900">
            {isThermal
              ? `Thermal Roll Labels (${totalStickers} stickers · 54×40mm)`
              : `Collective A4 Labels (${totalStickers} stickers · ${totalPages} page${
                  totalPages === 1 ? '' : 's'
                })`}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-1.5 rounded-lg bg-[#1A56DB] hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
            >
              Print Now
            </button>
            <button
              type="button"
              onClick={() => setMultiPrinting(null)}
              className="px-4 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
            >
              Back
            </button>
          </div>
        </div>
        <div
          className={
            isThermal
              ? 'flex flex-col items-center gap-4 print:gap-0'
              : 'grid grid-cols-8 gap-1.5'
          }
        >
          {expanded.map((e, i) => (
            <div key={i} className={isThermal ? 'print:break-after-page' : ''}>
              <StickerCard
                shopName={db.shopProps.shopName}
                mobile={db.shopProps.mobile}
                item={e.item}
                category={e.category}
                mrp={e.mrp}
                ourPrice={e.ourPrice}
                compact={!isThermal}
                isClearance={e.isClearance}
                clearanceDiscountPct={e.clearanceDiscountPct}
                originalSalePrice={e.originalSalePrice}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      {labelToPrint && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 text-center shadow-2xl border border-slate-200">
            <div className="flex justify-between items-center mb-3 border-b border-slate-100 pb-2.5">
              <h3 className="font-bold text-base text-slate-900">Print Label — Preview</h3>
              <button
                type="button"
                onClick={() => setLabelToPrint(null)}
                className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-2">
              <StickerCard
                shopName={db.shopProps.shopName}
                mobile={db.shopProps.mobile}
                item={labelToPrint.item}
                category={labelToPrint.category}
                mrp={labelToPrint.mrp}
                ourPrice={labelToPrint.ourPrice}
                isClearance={labelToPrint.isClearance}
                clearanceDiscountPct={labelToPrint.clearanceDiscountPct}
                originalSalePrice={labelToPrint.originalSalePrice}
              />
            </div>

            <p className="text-xs text-slate-500 my-3">
              Thermal = 1 label per roll sticker (54×40mm). A4 = 32 labels on one sheet (8×4).
            </p>

            <div className="flex items-center justify-center gap-2 my-3 text-xs">
              <label className="font-semibold text-slate-600">Thermal Qty:</label>
              <input
                type="number"
                min={1}
                max={100}
                placeholder="0"
                value={thermalQty === 0 ? '' : thermalQty}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setThermalQty(Math.max(1, Number(e.target.value || 1)))}
                className="w-16 px-2 py-1 text-center font-bold border border-slate-300 rounded-lg tabular-nums"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1 w-full">
              <button
                type="button"
                onClick={() => setPrintMode('thermal')}
                className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl sm:rounded-lg bg-[#1A56DB] hover:bg-blue-700 text-white text-xs font-bold cursor-pointer min-h-[42px] sm:min-h-0 text-center"
              >
                Print - Thermal ({thermalQty} Label{thermalQty === 1 ? '' : 's'})
              </button>
              <button
                type="button"
                onClick={() => setPrintMode('a4')}
                className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl sm:rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-xs font-bold cursor-pointer min-h-[42px] sm:min-h-0 text-center"
              >
                Print - A4 Sheet (32 Labels)
              </button>
              <button
                type="button"
                onClick={() => {
                  setLabelToPrint(null);
                  setMultiLabelOpen(true);
                }}
                className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl sm:rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 text-xs font-bold cursor-pointer min-h-[42px] sm:min-h-0 text-center"
              >
                Multi-Item Labels
              </button>
            </div>
          </div>
        </div>
      )}

      {multiLabelOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-4xl w-full p-5 my-4 shadow-2xl border border-slate-200">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
                  <Tags className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">
                    Multi-Item Labels — Choose Qty per Item
                  </h3>
                  <p className="text-xs text-slate-500">
                    A4 = 8 columns × 4 rows (32 labels/page) · Thermal Roll = 1 sticker per label (54×40mm)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMultiLabelOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2 mb-3.5">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search item (e.g. Saree, 3 PCs Heavy)"
                className="ui-input flex-1 min-w-[200px]"
              />
              <button
                type="button"
                onClick={() => {
                  const next: Record<string, number> = {};
                  stockItems.forEach((it) => {
                    next[it.item] = 1;
                  });
                  setQtyMap(next);
                }}
                className="px-3.5 py-2 rounded-lg bg-[#161D2E] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                All Items (1 Each)
              </button>
              <button
                type="button"
                onClick={() => setQtyMap({})}
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold cursor-pointer"
              >
                Clear All
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2 max-h-96 overflow-y-auto border border-slate-200 rounded-xl">
                <table className="ui-table">
                  <thead className="sticky top-0 z-10">
                    <tr>
                      <th className="text-left">Item</th>
                      <th className="text-left">Category</th>
                      <th className="text-right">MRP</th>
                      <th className="text-right">Our Price</th>
                      <th className="text-center">Stickers</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredItems.map((it) => (
                      <tr key={it.item}>
                        <td className="font-semibold text-slate-900">{it.item}</td>
                        <td className="text-slate-600">{it.category}</td>
                        <td className="text-right">{fmt(it.mrp)}</td>
                        <td className="text-right">
                          <div className={`font-bold ${it.isClearance ? 'text-amber-700' : 'text-emerald-700'}`}>
                            {fmt(it.ourPrice)}
                          </div>
                          {it.isClearance && (
                            <span className="inline-block text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 border border-amber-200">
                              Clearance -{it.clearanceDiscountPct}%
                            </span>
                          )}
                        </td>
                        <td className="text-center">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            placeholder="0"
                            value={qtyMap[it.item] === 0 || !qtyMap[it.item] ? '' : qtyMap[it.item]}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) =>
                              setQtyMap({
                                ...qtyMap,
                                [it.item]: Math.max(0, Math.min(100, Number(e.target.value || 0))),
                              })
                            }
                            className="w-16 px-2 py-1 text-center font-bold border border-slate-300 rounded-lg tabular-nums"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/80 flex flex-col">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-500 mb-2.5">
                  Selected Print Queue
                </h4>
                <div className="flex-1 max-h-72 overflow-y-auto text-xs space-y-1.5">
                  {selectedEntries.length === 0 ? (
                    <p className="text-slate-400 py-4 text-center">No items selected yet.</p>
                  ) : (
                    selectedEntries.map((e) => (
                      <div
                        key={e.item}
                        className="flex justify-between items-center border-b border-slate-200/80 pb-1.5"
                      >
                        <div className="flex items-center gap-1.5 truncate pr-2 min-w-0">
                          <span className="font-semibold text-slate-800 truncate">{e.item}</span>
                          {e.isClearance && (
                            <span className="shrink-0 text-[9px] font-bold px-1 rounded bg-amber-100 text-amber-800 border border-amber-200">
                              Clearance
                            </span>
                          )}
                        </div>
                        <span className="whitespace-nowrap font-mono-code font-bold text-slate-900">
                          {e.qty}×{' '}
                          <button
                            type="button"
                            onClick={() => setQtyMap({ ...qtyMap, [e.item]: 0 })}
                            className="ml-1 text-rose-600 hover:text-rose-800 font-bold cursor-pointer"
                          >
                            ✕
                          </button>
                        </span>
                      </div>
                    ))
                  )}
                </div>
                <div className="border-t border-slate-200 pt-2.5 mt-2 font-bold text-xs text-slate-900">
                  Total: {totalStickers} stickers ({totalPages} A4 page
                  {totalPages === 1 ? '' : 's'})
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 mt-4 pt-3 border-t border-slate-100">
              <button
                type="button"
                disabled={totalStickers === 0}
                onClick={() => setMultiPrinting('thermal')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1A56DB] hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Print Thermal Roll
              </button>
              <button
                type="button"
                disabled={totalStickers === 0}
                onClick={() => setMultiPrinting('a4')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#161D2E] hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Print Collective A4
              </button>
              <button
                type="button"
                onClick={() => setMultiLabelOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
