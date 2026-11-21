import React, { useMemo, useState } from 'react';
import { Printer, Tags, X } from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { fmt } from '../core/formatters';

const LABELS_PER_A4_PAGE = 28; // 4 columns × 7 rows = 28 labels of 5cm × 4cm on A4

const StickerCard: React.FC<{
  shopName: string;
  mobile: string;
  item: string;
  category: string;
  mrp: number;
  ourPrice: number;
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
  isClearance,
  clearanceDiscountPct,
  originalSalePrice,
}) => (
  <div
    style={{
      width: '50mm',
      height: '40mm',
      maxWidth: '50mm',
      maxHeight: '40mm',
      boxSizing: 'border-box',
    }}
    className="border border-slate-900 bg-white text-center font-sans px-1.5 py-1 flex flex-col justify-between overflow-hidden mx-auto select-none print:border-slate-900 print:shadow-none shadow-2xs"
  >
    {/* Top Shop Info */}
    <div>
      <div className="font-black text-[10px] leading-tight text-slate-900 uppercase truncate tracking-tight">
        {shopName}
      </div>
      <div className="text-[7.5px] text-slate-600 font-semibold leading-tight flex items-center justify-center gap-1 mt-0.5">
        <span>Mundhwa, Pune</span>
        <span>•</span>
        <span>Mob: {mobile}</span>
      </div>
    </div>

    <hr className="my-0.5 border-t border-slate-900" />

    {/* Clearance Banner if active */}
    {isClearance && (
      <div className="bg-slate-950 text-white font-black uppercase text-[7.5px] tracking-wider py-0.5 px-1 rounded-2xs leading-none my-0.5">
        CLEARANCE SALE {clearanceDiscountPct ? `· ${clearanceDiscountPct}% OFF` : ''}
      </div>
    )}

    {/* Item details */}
    <div className="my-auto py-0.5">
      <div className="font-extrabold text-[11px] leading-tight text-slate-900 truncate">
        {item}
      </div>
      <div className="text-[8px] text-slate-500 font-medium leading-none mt-0.5 truncate">
        {category}
      </div>
    </div>

    {/* Pricing section */}
    <div className="pt-0.5 border-t border-dashed border-slate-300">
      <div className="flex items-center justify-center gap-1.5 leading-none">
        <span className="line-through text-slate-400 text-[8px] font-medium">
          MRP {fmt(mrp)}
        </span>
        {isClearance && originalSalePrice && originalSalePrice > ourPrice && (
          <span className="line-through text-slate-600 text-[8px] font-bold">
            Was: {fmt(originalSalePrice).replace(/\.00$/, '')}
          </span>
        )}
      </div>

      <div className="font-black leading-none tabular-nums text-2xl my-0.5 text-slate-950 tracking-tight">
        {fmt(ourPrice).replace(/\.00$/, '')}
      </div>

      {isClearance ? (
        <div className="font-black uppercase text-[8px] text-slate-950 tracking-tight leading-none">
          CLEARANCE PRICE - FIXED PRICE
        </div>
      ) : (
        <div className="text-[8px] font-bold text-slate-700 leading-none">
          Our Price - Fixed Price
        </div>
      )}
    </div>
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
  const totalPages = totalStickers > 0 ? Math.ceil(totalStickers / LABELS_PER_A4_PAGE) : 0;

  // Single Item Printing Flow
  if (printMode && labelToPrint) {
    const isThermal = printMode === 'thermal';
    const count = isThermal ? Math.max(1, thermalQty) : LABELS_PER_A4_PAGE;

    return (
      <div className="fixed inset-0 z-50 bg-slate-100 overflow-y-auto p-4 print:p-0 print:bg-white">
        <style>{`
          @media print {
            ${
              isThermal
                ? `@page { size: 50mm 40mm; margin: 0; }
                   body { margin: 0 !important; padding: 0 !important; background: white !important; }
                   .print-wrap-thermal { width: 50mm !important; height: 40mm !important; page-break-after: always !important; break-after: page !important; display: flex !important; align-items: center !important; justify-content: center !important; }`
                : `@page { size: A4 portrait; margin: 8.5mm 5mm; }
                   body { margin: 0 !important; padding: 0 !important; background: white !important; }
                   .print-grid-a4 { width: 200mm !important; height: 280mm !important; display: grid !important; grid-template-columns: repeat(4, 50mm) !important; grid-template-rows: repeat(7, 40mm) !important; gap: 0 !important; page-break-after: always !important; break-after: page !important; }`
            }
          }
        `}</style>

        {/* Top Floating Control Bar (Hidden when printing) */}
        <div className="no-print max-w-4xl mx-auto flex flex-wrap justify-between items-center mb-6 bg-white p-3.5 rounded-xl shadow-md border border-slate-200">
          <div>
            <span className="font-bold text-sm text-slate-900 block">
              {isThermal
                ? `Thermal Roll (${count} label${count === 1 ? '' : 's'} · 5 cm × 4 cm / 50×40mm)`
                : 'A4 Sheet (28 Labels · 4×7 Grid · 5 cm × 4 cm per sticker)'}
            </span>
            <span className="text-xs text-slate-500">
              {labelToPrint.item} — {labelToPrint.isClearance ? 'Clearance Label' : 'Standard Label'}
            </span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-lg bg-[#1A56DB] hover:bg-blue-700 text-white text-xs font-bold cursor-pointer shadow-sm flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" /> Print Now
            </button>
            <button
              type="button"
              onClick={() => setPrintMode(null)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer hover:bg-slate-50 bg-white"
            >
              Back
            </button>
          </div>
        </div>

        {/* Preview & Print Container */}
        {isThermal ? (
          <div className="flex flex-col items-center gap-4 print:gap-0 pb-10">
            {Array.from({ length: count }).map((_, i) => (
              <div
                key={i}
                className="print-wrap-thermal print:break-after-page w-[50mm] h-[40mm] flex items-center justify-center"
              >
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
            ))}
          </div>
        ) : (
          <div className="flex justify-center pb-12">
            <div className="print-grid-a4 bg-white border border-slate-300 shadow-xl print:shadow-none print:border-none w-[200mm] grid grid-cols-4">
              {Array.from({ length: count }).map((_, i) => (
                <div key={i} className="w-[50mm] h-[40mm] flex items-center justify-center p-0">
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
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Multi-Item Printing Flow
  if (multiPrinting) {
    const expanded = selectedEntries.flatMap((e) =>
      Array.from({ length: e.qty }, () => e)
    );
    const isThermal = multiPrinting === 'thermal';

    // Chunk into A4 pages of 28 stickers each
    const a4Pages: (typeof expanded)[] = [];
    if (!isThermal) {
      for (let i = 0; i < expanded.length; i += LABELS_PER_A4_PAGE) {
        a4Pages.push(expanded.slice(i, i + LABELS_PER_A4_PAGE));
      }
    }

    return (
      <div className="fixed inset-0 z-50 bg-slate-100 overflow-y-auto p-4 print:p-0 print:bg-white">
        <style>{`
          @media print {
            ${
              isThermal
                ? `@page { size: 50mm 40mm; margin: 0; }
                   body { margin: 0 !important; padding: 0 !important; background: white !important; }
                   .print-wrap-thermal { width: 50mm !important; height: 40mm !important; page-break-after: always !important; break-after: page !important; display: flex !important; align-items: center !important; justify-content: center !important; }`
                : `@page { size: A4 portrait; margin: 8.5mm 5mm; }
                   body { margin: 0 !important; padding: 0 !important; background: white !important; }
                   .print-grid-a4 { width: 200mm !important; height: 280mm !important; display: grid !important; grid-template-columns: repeat(4, 50mm) !important; grid-template-rows: repeat(7, 40mm) !important; gap: 0 !important; page-break-after: always !important; break-after: page !important; }`
            }
          }
        `}</style>

        {/* Top Floating Control Bar */}
        <div className="no-print max-w-4xl mx-auto flex flex-wrap justify-between items-center mb-6 bg-white p-3.5 rounded-xl shadow-md border border-slate-200">
          <div>
            <span className="font-bold text-sm text-slate-900 block">
              {isThermal
                ? `Thermal Roll (${totalStickers} stickers · 5 cm × 4 cm / 50×40mm)`
                : `Collective A4 Sheet (${totalStickers} stickers · ${totalPages} page${
                    totalPages === 1 ? '' : 's'
                  } · 28 labels/page · 5 cm × 4 cm)`}
            </span>
            <span className="text-xs text-slate-500">
              Exact 5 cm × 4 cm sticker dimensions for label rolls and A4 sticker sheets
            </span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-lg bg-[#1A56DB] hover:bg-blue-700 text-white text-xs font-bold cursor-pointer shadow-sm flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" /> Print Now
            </button>
            <button
              type="button"
              onClick={() => setMultiPrinting(null)}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer hover:bg-slate-50 bg-white"
            >
              Back
            </button>
          </div>
        </div>

        {/* Multi-Item Print Container */}
        {isThermal ? (
          <div className="flex flex-col items-center gap-4 print:gap-0 pb-10">
            {expanded.map((e, i) => (
              <div
                key={i}
                className="print-wrap-thermal print:break-after-page w-[50mm] h-[40mm] flex items-center justify-center"
              >
                <StickerCard
                  shopName={db.shopProps.shopName}
                  mobile={db.shopProps.mobile}
                  item={e.item}
                  category={e.category}
                  mrp={e.mrp}
                  ourPrice={e.ourPrice}
                  isClearance={e.isClearance}
                  clearanceDiscountPct={e.clearanceDiscountPct}
                  originalSalePrice={e.originalSalePrice}
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-8 pb-12">
            {a4Pages.map((pageItems, pageIdx) => (
              <div
                key={pageIdx}
                className="print-grid-a4 bg-white border border-slate-300 shadow-xl print:shadow-none print:border-none w-[200mm] grid grid-cols-4"
              >
                {pageItems.map((e, idx) => (
                  <div key={idx} className="w-[50mm] h-[40mm] flex items-center justify-center p-0">
                    <StickerCard
                      shopName={db.shopProps.shopName}
                      mobile={db.shopProps.mobile}
                      item={e.item}
                      category={e.category}
                      mrp={e.mrp}
                      ourPrice={e.ourPrice}
                      isClearance={e.isClearance}
                      clearanceDiscountPct={e.clearanceDiscountPct}
                      originalSalePrice={e.originalSalePrice}
                    />
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      {labelToPrint && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 text-center shadow-2xl border border-slate-200">
            <div className="flex justify-between items-center mb-3 border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="font-bold text-base text-slate-900">Print Label — 5 cm × 4 cm</h3>
                <span className="text-[11px] text-slate-500 font-medium">
                  Standard size (50 mm width × 40 mm height)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setLabelToPrint(null)}
                className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-2 flex justify-center">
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

            <p className="text-xs text-slate-500 my-3 leading-relaxed">
              Thermal = 1 label per 5×4 cm roll sticker. A4 Sheet = 28 labels on one page (4×7 grid).
            </p>

            <div className="flex items-center justify-center gap-2 my-3 text-xs">
              <label className="font-semibold text-slate-600">Thermal Roll Qty:</label>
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
                Print - Thermal ({thermalQty} Sticker{thermalQty === 1 ? '' : 's'})
              </button>
              <button
                type="button"
                onClick={() => setPrintMode('a4')}
                className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl sm:rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-xs font-bold cursor-pointer min-h-[42px] sm:min-h-0 text-center"
              >
                Print - A4 Sheet (28 Labels)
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
                    Multi-Item Labels — 5 cm × 4 cm
                  </h3>
                  <p className="text-xs text-slate-500">
                    A4 Sheet = 4 columns × 7 rows (28 labels/page · 5×4 cm) · Thermal Roll = 1 sticker per label (50×40mm)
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
                      <th className="text-right">Selling Price</th>
                      <th className="text-center">Stickers</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredItems.map((it) => (
                      <tr key={it.item}>
                        <td className="font-semibold text-slate-900">{it.item}</td>
                        <td className="text-slate-600">{it.category}</td>
                        <td className="text-right text-slate-500 line-through">{fmt(it.mrp)}</td>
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
                Print Thermal Roll (5×4 cm)
              </button>
              <button
                type="button"
                disabled={totalStickers === 0}
                onClick={() => setMultiPrinting('a4')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#161D2E] hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Print Collective A4 (5×4 cm)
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
