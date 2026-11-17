import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Trash2 } from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { fmt, fmtDate } from '../core/formatters';
import {
  getBestSellingRate,
  getMRPFromPurchase,
  getPurchaseLineTotal,
  getPurchaseLineUnitNet,
} from '../core/pricing';
import type { PurchaseItem, PurchaseRecord } from '../types/billing';

export const PurchasesPage: React.FC = () => {
  const { db, stockItems, savePurchase, deletePurchase } = useBilling();

  const today = new Date().toISOString().split('T')[0];
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [date, setDate] = useState(today);
  const [supplier, setSupplier] = useState('');
  const [gstin, setGstin] = useState('');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [items, setItems] = useState<PurchaseItem[]>([
    { item: '', category: '', qty: 1, rate: 0, gstRate: 5, discount: 0 },
  ]);
  const [saving, setSaving] = useState(false);

  const suppliers = useMemo(
    () => Array.from(new Set(db.purchases.map((p) => p.supplier).filter(Boolean))),
    [db.purchases]
  );

  const resetForm = () => {
    setEditingId(undefined);
    setDate(today);
    setSupplier('');
    setGstin('');
    setInvoiceNo('');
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
    setGstin(p.gstin);
    setInvoiceNo(p.invoiceNo);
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
      <div className="bg-white rounded-xl p-5 shadow-xs border border-slate-200">
        <h3 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3 mb-4">
          {editingId
            ? `✏️ Editing Purchase Invoice: ${invoiceNo} (${supplier})`
            : 'Add Wholesale Purchase Stock (Multi-Line Entry)'}
        </h3>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Supplier Name
              </label>
              <input
                type="text"
                required
                list="supplierList"
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <datalist id="supplierList">
                {suppliers.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Supplier GSTIN
              </label>
              <input
                type="text"
                placeholder="Optional GSTIN"
                value={gstin}
                onChange={(e) => setGstin(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Invoice No</label>
              <input
                type="text"
                required
                value={invoiceNo}
                onChange={(e) => setInvoiceNo(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg p-3 bg-slate-50 space-y-2">
            <div className="hidden sm:grid sm:grid-cols-12 gap-2 text-[11px] font-bold text-slate-600 px-1">
              <div className="col-span-3">Item Name</div>
              <div className="col-span-2">Category</div>
              <div className="col-span-1">Qty</div>
              <div className="col-span-2">Rate (1 pc)</div>
              <div className="col-span-1">GST %</div>
              <div className="col-span-2">Discount ₹</div>
              <div className="col-span-1" />
            </div>

            {items.map((pi, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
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
                  className="sm:col-span-3 px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                />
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
                  className="sm:col-span-2 px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                />
                <input
                  type="number"
                  min={1}
                  required
                  placeholder="Qty"
                  value={pi.qty}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...next[idx], qty: Number(e.target.value || 1) };
                    setItems(next);
                  }}
                  className="sm:col-span-1 px-2 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                />
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="Rate"
                  value={pi.rate}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...next[idx], rate: Number(e.target.value || 0) };
                    setItems(next);
                  }}
                  className="sm:col-span-2 px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                />
                <input
                  type="number"
                  step="0.1"
                  required
                  placeholder="GST%"
                  value={pi.gstRate}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...next[idx], gstRate: Number(e.target.value || 0) };
                    setItems(next);
                  }}
                  className="sm:col-span-1 px-2 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                />
                <input
                  type="number"
                  step="0.01"
                  placeholder="Disc ₹"
                  value={pi.discount || 0}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...next[idx], discount: Number(e.target.value || 0) };
                    setItems(next);
                  }}
                  className="sm:col-span-2 px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                />
                <button
                  type="button"
                  onClick={() => setItems(items.filter((_, i) => i !== idx))}
                  className="sm:col-span-1 px-2 py-1.5 rounded-lg bg-rose-100 text-rose-800 text-xs font-bold cursor-pointer"
                >
                  ×
                </button>
              </div>
            ))}

            <datalist id="purchaseItemList">
              {stockItems.map((st) => (
                <option key={st.item} value={st.item} />
              ))}
            </datalist>

            <p className="text-[11px] text-slate-500">
              Total = (Qty × Rate − Discount) + GST on discounted amount. MRP & Our Price are
              calculated automatically.
            </p>
            <button
              type="button"
              onClick={() =>
                setItems([
                  ...items,
                  { item: '', category: '', qty: 1, rate: 0, gstRate: 5, discount: 0 },
                ])
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Another Purchase Line
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
            >
              {saving ? 'Saving...' : editingId ? 'Update Purchase Invoice' : 'Save Purchase Stock'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Purchase Register */}
      <div className="bg-white rounded-xl p-5 shadow-xs border border-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 mb-3">
          <h3 className="text-base font-bold text-slate-900">
            Purchase Register (Live MRP & Our Price)
          </h3>
          <span className="text-xs text-slate-500">
            Click Edit to update supplier, date, items, qty, rate, or GST
          </span>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-xs">
            <thead className="bg-[#F8FAFC] text-slate-600">
              <tr>
                <th className="p-2 text-center bg-amber-100">Sr</th>
                <th className="p-2 text-left">Date</th>
                <th className="p-2 text-left">Supplier</th>
                <th className="p-2 text-left">Inv No</th>
                <th className="p-2 text-left">Item</th>
                <th className="p-2 text-left">Category</th>
                <th className="p-2 text-right">Qty</th>
                <th className="p-2 text-right">Rate</th>
                <th className="p-2 text-right">GST%</th>
                <th className="p-2 text-right">Disc</th>
                <th className="p-2 text-right">Total Cost</th>
                <th className="p-2 text-right">Landed</th>
                <th className="p-2 text-right bg-amber-50">MRP</th>
                <th className="p-2 text-right bg-emerald-50">Our Price</th>
                <th className="p-2 text-left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {db.purchases.flatMap((p, pIdx) =>
                (p.items || []).map((pi, piIdx) => {
                  srNo += 1;
                  const disc = Number(pi.discount || 0);
                  const totalCost = getPurchaseLineTotal(pi.qty, pi.rate, disc, pi.gstRate);
                  const unitLanded = getPurchaseLineUnitNet(pi.rate, pi.qty, disc, pi.gstRate);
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
                    <tr
                      key={`${p.id || pIdx}-${piIdx}`}
                      className="border-t border-slate-100 hover:bg-slate-50"
                    >
                      <td className="p-2 text-center font-bold bg-amber-50">{srNo}</td>
                      <td className="p-2 whitespace-nowrap">{fmtDate(p.date)}</td>
                      <td className="p-2">{p.supplier}</td>
                      <td className="p-2 font-semibold">{p.invoiceNo}</td>
                      <td className="p-2 font-bold">{pi.item}</td>
                      <td className="p-2">{pi.category}</td>
                      <td className="p-2 text-right">{pi.qty}</td>
                      <td className="p-2 text-right">{fmt(pi.rate)}</td>
                      <td className="p-2 text-right">{pi.gstRate}%</td>
                      <td className="p-2 text-right">{fmt(disc)}</td>
                      <td className="p-2 text-right font-bold">{fmt(totalCost)}</td>
                      <td className="p-2 text-right">{fmt(unitLanded)}</td>
                      <td className="p-2 text-right font-bold bg-amber-50">{fmt(mrpVal)}</td>
                      <td className="p-2 text-right font-bold bg-emerald-50">{fmt(bestVal)}</td>
                      <td className="p-2 whitespace-nowrap space-x-1">
                        <button
                          type="button"
                          onClick={() => startEdit(p)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-blue-200 bg-blue-50 text-blue-700 font-semibold cursor-pointer"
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
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-200 bg-rose-50 text-rose-700 font-semibold cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
