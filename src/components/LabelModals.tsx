import React, { useMemo, useState } from 'react';
import { Printer, X } from 'lucide-react';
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
}> = ({ shopName, mobile, item, category, mrp, ourPrice, compact }) => (
  <div
    className={`border border-slate-900 bg-white text-center font-sans ${
      compact ? 'p-1 text-[8px]' : 'p-2 w-52 mx-auto'
    }`}
  >
    <div className={`font-extrabold ${compact ? 'text-[8px]' : 'text-xs'}`}>{shopName}</div>
    <div className={`text-slate-500 ${compact ? 'text-[7px]' : 'text-[10px]'}`}>Mundhwa, Pune</div>
    <div className={`font-bold text-slate-900 ${compact ? 'text-[7px]' : 'text-[10px]'}`}>
      Mobile: {mobile}
    </div>
    <hr className="my-1 border-slate-300" />
    <div className={`font-extrabold ${compact ? 'text-[9px]' : 'text-sm'}`}>{item}</div>
    <div className={`text-slate-500 ${compact ? 'text-[7px]' : 'text-[10px]'}`}>{category}</div>
    <div className={`line-through text-slate-400 ${compact ? 'text-[7px]' : 'text-xs'}`}>
      MRP {fmt(mrp)}
    </div>
    <div className={`font-black leading-tight ${compact ? 'text-sm' : 'text-3xl'}`}>
      {fmt(ourPrice).replace(/\.00$/, '')}
    </div>
    <div className={`${compact ? 'text-[7px]' : 'text-[10px]'}`}>Our Price - Fixed Price</div>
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
        <div className="no-print flex justify-between items-center mb-4 border-b pb-3">
          <span className="font-bold text-sm">
            {printMode === 'a4'
              ? 'A4 Sheet (32 Labels)'
              : `Thermal Label Roll (${count} label${count === 1 ? '' : 's'} · 54×40mm)`}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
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
        <div className="no-print flex justify-between items-center mb-4 border-b pb-3">
          <span className="font-bold text-sm">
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
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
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
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 text-center shadow-2xl">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-bold text-base">Print Label — Preview</h3>
              <button
                type="button"
                onClick={() => setLabelToPrint(null)}
                className="p-1 rounded hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <StickerCard
              shopName={db.shopProps.shopName}
              mobile={db.shopProps.mobile}
              item={labelToPrint.item}
              category={labelToPrint.category}
              mrp={labelToPrint.mrp}
              ourPrice={labelToPrint.ourPrice}
            />

            <p className="text-xs text-slate-500 my-3">
              Thermal = 1 label (58mm). A4 = 32 labels on one A4 sheet (8 columns × 4 rows).
            </p>

            <div className="flex items-center justify-center gap-2 my-3 text-xs">
              <label className="font-semibold text-slate-600">Thermal Qty:</label>
              <input
                type="number"
                min={1}
                max={100}
                value={thermalQty}
                onChange={(e) => setThermalQty(Math.max(1, Number(e.target.value || 1)))}
                className="w-16 px-2 py-1 text-center font-bold border border-slate-300 rounded"
              />
            </div>

            <div className="flex flex-wrap gap-2 justify-center">
              <button
                type="button"
                onClick={() => setPrintMode('thermal')}
                className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
              >
                Print - Thermal ({thermalQty} Label{thermalQty === 1 ? '' : 's'})
              </button>
              <button
                type="button"
                onClick={() => setPrintMode('a4')}
                className="px-3 py-2 rounded-lg border border-slate-900 text-slate-900 text-xs font-bold cursor-pointer"
              >
                Print - A4 Sheet (32 Labels)
              </button>
              <button
                type="button"
                onClick={() => {
                  setLabelToPrint(null);
                  setMultiLabelOpen(true);
                }}
                className="px-3 py-2 rounded-lg bg-amber-100 border border-amber-300 text-amber-950 text-xs font-bold cursor-pointer"
              >
                🏷️ Multi-Item Labels
              </button>
            </div>
          </div>
        </div>
      )}

      {multiLabelOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-4xl w-full p-5 my-4 shadow-2xl">
            <div className="flex justify-between items-center mb-2">
              <h3 className="font-bold text-base">
                🏷️ Multi-Item Labels — Choose Qty per Item
              </h3>
              <button
                type="button"
                onClick={() => setMultiLabelOpen(false)}
                className="p-1 rounded hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500 mb-3">
              A4 = 8 columns × 4 rows = 32 labels per page. Thermal Roll = 1 sticker per label
              (54×40mm).
            </p>

            <div className="flex flex-wrap gap-2 mb-3">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search item (e.g. Saree, 3 PCs Heavy)"
                className="flex-1 min-w-[200px] px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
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
                className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer"
              >
                All Items (1 Each)
              </button>
              <button
                type="button"
                onClick={() => setQtyMap({})}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
              >
                Clear All
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2 max-h-96 overflow-y-auto border border-slate-200 rounded-lg">
                <table className="w-full text-xs">
                  <thead className="bg-rose-50 sticky top-0">
                    <tr>
                      <th className="p-2 text-left">Item</th>
                      <th className="p-2 text-left">Category</th>
                      <th className="p-2 text-right">MRP</th>
                      <th className="p-2 text-right">Our Price</th>
                      <th className="p-2 text-center">Stickers</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredItems.map((it) => (
                      <tr key={it.item} className="border-t border-slate-100">
                        <td className="p-2 font-semibold">{it.item}</td>
                        <td className="p-2 text-slate-600">{it.category}</td>
                        <td className="p-2 text-right">{fmt(it.mrp)}</td>
                        <td className="p-2 text-right font-bold">{fmt(it.ourPrice)}</td>
                        <td className="p-2 text-center">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={qtyMap[it.item] || 0}
                            onChange={(e) =>
                              setQtyMap({
                                ...qtyMap,
                                [it.item]: Math.max(0, Math.min(100, Number(e.target.value || 0))),
                              })
                            }
                            className="w-16 px-2 py-1 text-center font-bold border border-slate-300 rounded"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="border-2 border-slate-900 rounded-lg p-3 bg-amber-50 flex flex-col">
                <h4 className="font-bold text-xs mb-2">📋 Selected Items</h4>
                <div className="flex-1 max-h-72 overflow-y-auto text-xs space-y-1.5">
                  {selectedEntries.length === 0 ? (
                    <p className="text-slate-500">No items selected yet.</p>
                  ) : (
                    selectedEntries.map((e) => (
                      <div
                        key={e.item}
                        className="flex justify-between items-center border-b border-amber-200 pb-1"
                      >
                        <span className="font-semibold truncate pr-2">{e.item}</span>
                        <span className="whitespace-nowrap">
                          {e.qty}×{' '}
                          <button
                            type="button"
                            onClick={() => setQtyMap({ ...qtyMap, [e.item]: 0 })}
                            className="ml-1 text-rose-700 font-bold cursor-pointer"
                          >
                            ✕
                          </button>
                        </span>
                      </div>
                    ))
                  )}
                </div>
                <div className="border-t border-amber-300 pt-2 mt-2 font-bold text-xs">
                  Total: {totalStickers} stickers ({totalPages} A4 page
                  {totalPages === 1 ? '' : 's'})
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 mt-4">
              <button
                type="button"
                disabled={totalStickers === 0}
                onClick={() => setMultiPrinting('thermal')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Print Thermal Roll
              </button>
              <button
                type="button"
                disabled={totalStickers === 0}
                onClick={() => setMultiPrinting('a4')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Print Collective A4
              </button>
              <button
                type="button"
                onClick={() => setMultiLabelOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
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
