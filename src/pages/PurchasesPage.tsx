import React, { useEffect, useMemo, useState } from 'react';
import { Edit2, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { fmt, fmtDate } from '../core/formatters';
import {
  distributeOtherCharges,
  getBestSellingRate,
  getMRPFromPurchase,
  getPurchaseLineTotal,
  getPurchaseLineUnitNet,
} from '../core/pricing';
import type { PurchaseItem, PurchaseRecord } from '../types/billing';

export const PurchasesPage: React.FC = () => {
  const {
    db,
    stockItems,
    savePurchase,
    deletePurchase,
    draftPurchasePrefill,
    setDraftPurchasePrefill,
  } = useBilling();

  const today = new Date().toISOString().split('T')[0];
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [date, setDate] = useState(today);
  const [supplier, setSupplier] = useState('');
  const [gstin, setGstin] = useState('');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [otherCharges, setOtherCharges] = useState(0);
  const [items, setItems] = useState<PurchaseItem[]>([
    { item: '', category: '', qty: 1, rate: 0, gstRate: 5, discount: 0 },
  ]);
  const [saving, setSaving] = useState(false);

  const { suppliers, supplierGstinMap } = useMemo(() => {
    const names = new Set<string>();
    const gstMap: Record<string, string> = {};
    db.purchases.forEach((p) => {
      const name = (p.supplier || '').trim();
      if (!name) return;
      names.add(name);
      if (p.gstin && !gstMap[name.toLowerCase()]) {
        gstMap[name.toLowerCase()] = p.gstin.trim().toUpperCase();
      }
    });
    (db.suppliers || []).forEach((s) => {
      const name = (s.name || '').trim();
      if (!name) return;
      names.add(name);
      if (s.gstin) {
        gstMap[name.toLowerCase()] = s.gstin.trim().toUpperCase();
      }
    });
    return { suppliers: Array.from(names), supplierGstinMap: gstMap };
  }, [db.purchases, db.suppliers]);

  useEffect(() => {
    if (draftPurchasePrefill) {
      setSupplier(draftPurchasePrefill.supplier);
      setGstin(draftPurchasePrefill.gstin);
      setDraftPurchasePrefill(null);
    }
  }, [draftPurchasePrefill, setDraftPurchasePrefill]);

  const itemsSubtotal = useMemo(
    () =>
      items.reduce(
        (sum, pi) =>
          sum +
          getPurchaseLineTotal(
            Number(pi.qty || 0),
            Number(pi.rate || 0),
            Number(pi.discount || 0),
            Number(pi.gstRate || 0)
          ),
        0
      ),
    [items]
  );

  const invoiceDraftTotal = useMemo(
    () => itemsSubtotal + Number(otherCharges || 0),
    [itemsSubtotal, otherCharges]
  );

  const allocatedCharges = useMemo(
    () => distributeOtherCharges(items, otherCharges),
    [items, otherCharges]
  );

  const resetForm = () => {
    setEditingId(undefined);
    setDate(today);
    setSupplier('');
    setGstin('');
    setInvoiceNo('');
    setOtherCharges(0);
    setItems([{ item: '', category: '', qty: 1, rate: 0, gstRate: 5, discount: 0 }]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return alert('Add at least one purchase item line.');
    setSaving(true);
    try {
      await savePurchase({
        id: editingId,
        date,
        supplier: supplier.trim(),
        gstin: gstin.trim(),
        invoiceNo: invoiceNo.trim(),
        otherCharges: Number(otherCharges || 0),
        mode: 'Bank',
        items: items.map((pi) => ({
          item: pi.item.trim(),
          category: pi.category.trim(),
          qty: Number(pi.qty),
          rate: Number(pi.rate),
          gstRate: Number(pi.gstRate),
          discount: Number(pi.discount || 0),
        })),
      });
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (p: PurchaseRecord) => {
    setEditingId(p.id);
    setDate(p.date);
    setSupplier(p.supplier);
    setGstin(p.gstin || '');
    setInvoiceNo(p.invoiceNo);
    setOtherCharges(Number(p.otherCharges || 0));
    setItems(
      p.items.map((pi) => ({
        ...pi,
        discount: pi.discount || 0,
      }))
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  let srNo = 0;

  return (
    <div className="space-y-5">
      <div className="ui-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50/80 border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600/10 text-blue-600 flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                {editingId
                  ? `Editing Purchase Invoice: ${invoiceNo} (${supplier})`
                  : 'Add Wholesale Purchase Stock (Multi-Line Entry)'}
              </h3>
              <p className="text-[11px] text-slate-500">
                Total = (Qty × Rate − Discount) + GST on discounted amount · MRP & Our Price auto-computed
              </p>
            </div>
          </div>
          <div className="text-right">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Draft Invoice Total
            </span>
            <div className="flex items-baseline justify-end gap-2">
              {Number(otherCharges || 0) > 0 && (
                <span className="text-xs text-slate-500 tabular-nums font-medium">
                  (Items {fmt(itemsSubtotal)} + Other {fmt(otherCharges)})
                </span>
              )}
              <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                {fmt(invoiceDraftTotal)}
              </span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            <div>
              <label className="ui-label">Invoice Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="ui-input"
              />
            </div>
            <div>
              <label className="ui-label">Supplier Name</label>
              <input
                type="text"
                required
                list="supplierList"
                placeholder="Wholesale vendor name"
                value={supplier}
                onChange={(e) => {
                  const val = e.target.value;
                  setSupplier(val);
                  const matchedGst = supplierGstinMap[val.trim().toLowerCase()];
                  if (matchedGst) setGstin(matchedGst);
                }}
                className="ui-input"
              />
              <datalist id="supplierList">
                {suppliers.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="ui-label">Supplier GSTIN</label>
              <input
                type="text"
                placeholder="Optional 15-digit GSTIN"
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                className="ui-input font-mono-code"
              />
            </div>
            <div>
              <label className="ui-label">Supplier Invoice No</label>
              <input
                type="text"
                required
                placeholder="e.g. INV-102"
                value={invoiceNo}
                onChange={(e) => setInvoiceNo(e.target.value)}
                className="ui-input font-mono-code font-semibold"
              />
            </div>
            <div>
              <label className="ui-label flex items-center justify-between">
                <span>Other Charges (₹)</span>
                <span className="text-[10px] text-slate-400 font-normal">Courier / Freight</span>
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                placeholder="0"
                value={otherCharges === 0 ? '' : otherCharges}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setOtherCharges(e.target.value === '' ? 0 : Number(e.target.value))}
                className="ui-input text-right font-semibold tabular-nums"
                title="Freight, courier, transport or packaging charges. Distributed proportionately across all items."
              />
            </div>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/50">
            <div className="hidden sm:grid sm:grid-cols-12 gap-2 bg-slate-100/80 border-b border-slate-200 px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <div className="col-span-3">Item Name</div>
              <div className="col-span-2">Category</div>
              <div className="col-span-1 text-right">Qty</div>
              <div className="col-span-2 text-right">Rate (1 pc)</div>
              <div className="col-span-1 text-right">GST %</div>
              <div className="col-span-2 text-right">Discount ₹</div>
              <div className="col-span-1" />
            </div>

            <div className="divide-y divide-slate-200/70 p-2.5 sm:p-3 space-y-3 sm:space-y-0">
              {items.map((pi, idx) => (
                <div
                  key={idx}
                  className="bg-white sm:bg-transparent p-3 sm:p-0 rounded-xl sm:rounded-none border sm:border-0 border-slate-200/80 shadow-2xs sm:shadow-none space-y-2 sm:space-y-1.5 pt-3 sm:pt-2.5 first:pt-0"
                >
                  {/* Item Name & Delete Button (Mobile Card Header) */}
                  <div className="space-y-2 sm:space-y-0 sm:grid sm:grid-cols-12 sm:gap-2 sm:items-center">
                    <div className="sm:col-span-3 flex items-center gap-2">
                      <span className="sm:hidden text-[11px] font-bold text-slate-400 font-mono-code shrink-0">
                        #{idx + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <input
                          type="text"
                          required
                          placeholder="Item Name"
                          list="purchaseItemList"
                          value={pi.item}
                          onChange={(e) => {
                            const next = [...items];
                            next[idx] = { ...next[idx], item: e.target.value };
                            setItems(next);
                          }}
                          className="ui-input font-medium"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={items.length === 1}
                        onClick={() => setItems(items.filter((_, i) => i !== idx))}
                        className="sm:hidden p-2 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 active:bg-rose-100 disabled:opacity-20 transition cursor-pointer shrink-0"
                        title="Remove item"
                        aria-label="Remove item"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="sm:col-span-2">
                      <input
                        type="text"
                        required
                        placeholder="Category"
                        value={pi.category}
                        onChange={(e) => {
                          const next = [...items];
                          next[idx] = { ...next[idx], category: e.target.value };
                          setItems(next);
                        }}
                        className="ui-input text-slate-600"
                      />
                    </div>

                    {/* Numeric Inputs (4-Column Grid on Mobile) */}
                    <div className="grid grid-cols-4 sm:contents gap-2 items-center">
                      <div className="sm:col-span-1">
                        <label className="sm:hidden text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                          Qty
                        </label>
                        <input
                          type="number"
                          min={1}
                          required
                          placeholder="0"
                          value={pi.qty === 0 ? '' : pi.qty}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => {
                            const next = [...items];
                            next[idx] = { ...next[idx], qty: e.target.value === '' ? 0 : Number(e.target.value) };
                            setItems(next);
                          }}
                          className="ui-input text-center sm:text-right tabular-nums font-semibold"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="sm:hidden text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                          Rate (₹)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          placeholder="0"
                          value={pi.rate === 0 ? '' : pi.rate}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => {
                            const next = [...items];
                            next[idx] = { ...next[idx], rate: e.target.value === '' ? 0 : Number(e.target.value) };
                            setItems(next);
                          }}
                          className="ui-input text-right tabular-nums font-semibold"
                        />
                      </div>

                      <div className="sm:col-span-1">
                        <label className="sm:hidden text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                          GST%
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          required
                          placeholder="0"
                          value={pi.gstRate === 0 ? '' : pi.gstRate}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => {
                            const next = [...items];
                            next[idx] = { ...next[idx], gstRate: e.target.value === '' ? 0 : Number(e.target.value) };
                            setItems(next);
                          }}
                          className="ui-input text-center sm:text-right tabular-nums"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="sm:hidden text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                          Disc ₹
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          placeholder="0"
                          value={!pi.discount ? '' : pi.discount}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => {
                            const next = [...items];
                            next[idx] = { ...next[idx], discount: e.target.value === '' ? 0 : Number(e.target.value) };
                            setItems(next);
                          }}
                          className="ui-input text-right tabular-nums"
                        />
                      </div>
                    </div>

                    {/* Desktop Remove Button */}
                    <div className="hidden sm:flex sm:col-span-1 justify-center">
                      <button
                        type="button"
                        disabled={items.length === 1}
                        onClick={() => setItems(items.filter((_, i) => i !== idx))}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 disabled:opacity-30 transition cursor-pointer"
                        title="Remove line"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {Number(otherCharges || 0) > 0 && (
                    <div className="px-2.5 py-1.5 text-[11px] bg-blue-50/70 border border-blue-100 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between text-blue-900 gap-1">
                      <span>
                        Allocated other charges: <strong className="font-semibold text-blue-800">{fmt(allocatedCharges[idx] || 0)}</strong>
                        {' '}(+{fmt((allocatedCharges[idx] || 0) / (Number(pi.qty) || 1))}/pc)
                      </span>
                      <span>
                        Line Landed Total: <strong className="font-semibold">{fmt(getPurchaseLineTotal(pi.qty, pi.rate, pi.discount || 0, pi.gstRate) + (allocatedCharges[idx] || 0))}</strong>
                        {' · '}
                        Unit Landed: <strong className="font-bold text-slate-900">{fmt((getPurchaseLineTotal(pi.qty, pi.rate, pi.discount || 0, pi.gstRate) + (allocatedCharges[idx] || 0)) / (Number(pi.qty) || 1))}</strong>
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <datalist id="purchaseItemList">
              {stockItems.map((st) => (
                <option key={st.item} value={st.item} />
              ))}
            </datalist>

            <div className="bg-white border-t border-slate-200 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  setItems([
                    ...items,
                    { item: '', category: '', qty: 1, rate: 0, gstRate: 5, discount: 0 },
                  ])
                }
                className="w-full sm:w-auto justify-center inline-flex items-center gap-1.5 px-3.5 py-2.5 sm:py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-blue-700 transition cursor-pointer min-h-[40px] sm:min-h-0"
              >
                <Plus className="w-3.5 h-3.5" /> Add Another Purchase Line
              </button>
              <span className="text-[11px] text-slate-500 text-center sm:text-right">
                All wholesale purchases are recorded under Bank Book
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto justify-center px-5 py-3 sm:py-2.5 rounded-xl sm:rounded-lg bg-[#1A56DB] hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer min-h-[46px]"
            >
              {saving ? 'Saving...' : editingId ? 'Update Purchase Invoice' : 'Save Purchase Stock'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="w-full sm:w-auto justify-center px-4 py-3 sm:py-2.5 rounded-xl sm:rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700 cursor-pointer min-h-[46px]"
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Purchase Register */}
      <div className="ui-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Purchase Register (Live MRP & Our Price)
            </h3>
            <p className="text-xs text-slate-500">
              Click Edit on any row to update supplier, date, items, qty, rate, or GST
            </p>
          </div>
        </div>

        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th className="text-center bg-slate-100/90">Sr</th>
                <th className="text-left">Date</th>
                <th className="text-left">Supplier</th>
                <th className="text-left">Inv No</th>
                <th className="text-left">Item</th>
                <th className="text-left">Category</th>
                <th className="text-right">Qty</th>
                <th className="text-right">Rate</th>
                <th className="text-right">GST%</th>
                <th className="text-right">Disc</th>
                <th className="text-right">Total Cost</th>
                <th className="text-right">Landed</th>
                <th className="text-right bg-amber-50/80 text-amber-900">MRP</th>
                <th className="text-right bg-emerald-50/80 text-emerald-900">Our Price</th>
                <th className="text-left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {db.purchases.flatMap((p, pIdx) => {
                const pAllocated = distributeOtherCharges(p.items || [], p.otherCharges || 0);
                return (p.items || []).map((pi, piIdx) => {
                  srNo += 1;
                  const disc = Number(pi.discount || 0);
                  const lineBaseTotal = getPurchaseLineTotal(pi.qty, pi.rate, disc, pi.gstRate);
                  const lineOtherCharge = pAllocated[piIdx] || 0;
                  const totalCost = lineBaseTotal + lineOtherCharge;
                  const unitLanded =
                    Number(pi.qty || 1) > 0
                      ? totalCost / Number(pi.qty || 1)
                      : getPurchaseLineUnitNet(pi.rate, pi.qty, disc, pi.gstRate);
                  const mrpVal = getMRPFromPurchase(
                    pi.rate,
                    pi.gstRate,
                    disc,
                    pi.qty,
                    pi.category,
                    pi.item,
                    db.pricingSettings,
                    db.onlineRef
                  );
                  const bestVal = getBestSellingRate(
                    mrpVal,
                    pi.category,
                    pi.item,
                    unitLanded,
                    db.pricingSettings,
                    db.onlineRef
                  );

                  return (
                    <tr key={`${p.id || pIdx}-${piIdx}`}>
                      <td className="text-center font-mono-code font-bold text-slate-500 bg-slate-50/60">
                        {srNo}
                      </td>
                      <td className="whitespace-nowrap text-slate-600">{fmtDate(p.date)}</td>
                      <td className="font-medium text-slate-800">{p.supplier}</td>
                      <td className="font-mono-code font-semibold text-slate-700">{p.invoiceNo}</td>
                      <td className="font-bold text-slate-900">{pi.item}</td>
                      <td className="text-slate-600">{pi.category}</td>
                      <td className="text-right font-semibold">{pi.qty}</td>
                      <td className="text-right">{fmt(pi.rate)}</td>
                      <td className="text-right text-slate-500">{pi.gstRate}%</td>
                      <td className="text-right text-slate-500">{fmt(disc)}</td>
                      <td className="text-right font-bold text-slate-900">
                        <div>{fmt(totalCost)}</div>
                        {lineOtherCharge > 0 && (
                          <div
                            className="text-[10px] font-normal text-blue-600"
                            title={`Includes ${fmt(lineOtherCharge)} allocated other charges`}
                          >
                            +{fmt(lineOtherCharge)} chgs
                          </div>
                        )}
                      </td>
                      <td className="text-right text-slate-700 font-medium">{fmt(unitLanded)}</td>
                      <td className="text-right font-bold bg-amber-50/50 text-amber-950">
                        {fmt(mrpVal)}
                      </td>
                      <td className="text-right font-extrabold bg-emerald-50/50 text-emerald-800">
                        {fmt(bestVal)}
                      </td>
                      <td className="whitespace-nowrap space-x-1">
                        <button
                          type="button"
                          onClick={() => startEdit(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-700 font-semibold cursor-pointer"
                        >
                          <Edit2 className="w-3 h-3" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`Delete purchase invoice ${p.invoiceNo}?`)) {
                              void deletePurchase(p, pIdx);
                            }
                          }}
                          className="inline-flex items-center gap-1 p-1.5 rounded-md border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-700 font-semibold cursor-pointer"
                          title="Delete Purchase Invoice"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  );
                });
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
