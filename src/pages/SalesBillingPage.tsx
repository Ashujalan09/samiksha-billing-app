import React, { useMemo, useState } from 'react';
import { Printer, Trash2, Edit2, Plus } from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { fmt, fmtDate, parseBillNum } from '../core/formatters';
import type { SaleItem, SaleRecord } from '../types/billing';

export const SalesBillingPage: React.FC = () => {
  const { db, stockMap, stockItems, saveSale, deleteSale, setInvoiceToPrint } = useBilling();

  const nextBillNo = useMemo(() => {
    let max = 0;
    db.sales.forEach((s) => {
      const n = parseBillNum(s.billNo);
      if (n > max) max = n;
    });
    return `SLF/${String(max + 1).padStart(2, '0')}`;
  }, [db.sales]);

  const custMap = useMemo(() => {
    const map: Record<string, string> = {};
    db.sales.forEach((s) => {
      if (s.customer && s.mobile && s.mobile !== '-') map[s.customer] = s.mobile;
    });
    return map;
  }, [db.sales]);

  const today = new Date().toISOString().split('T')[0];
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [date, setDate] = useState(today);
  const [billNo, setBillNo] = useState(nextBillNo);
  const [customer, setCustomer] = useState('');
  const [mobile, setMobile] = useState('');
  const [mode, setMode] = useState('Cash');
  const [items, setItems] = useState<SaleItem[]>([{ item: '', category: '', qty: 1, price: 0 }]);
  const [discount, setDiscount] = useState(0);
  const [received, setReceived] = useState(0);
  const [receivedTouched, setReceivedTouched] = useState(false);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);

  const subtotal = items.reduce((s, it) => s + Number(it.qty || 0) * Number(it.price || 0), 0);
  const autoNet = Math.max(0, subtotal - Number(discount || 0));

  const updateItems = (next: SaleItem[], nextDisc = discount) => {
    setItems(next);
    if (!receivedTouched) {
      const sub = next.reduce((s, it) => s + Number(it.qty || 0) * Number(it.price || 0), 0);
      setReceived(Math.max(0, sub - Number(nextDisc || 0)));
    }
  };

  const handleItemNameChange = (idx: number, val: string) => {
    const next = [...items];
    const st = stockMap[val.trim()];
    next[idx] = {
      ...next[idx],
      item: val,
      category: st ? st.category : next[idx].category,
      price: st ? st.ourPrice : next[idx].price,
    };
    updateItems(next);
  };

  const resetForm = () => {
    setEditingId(undefined);
    setDate(today);
    setBillNo(nextBillNo);
    setCustomer('');
    setMobile('');
    setMode('Cash');
    setItems([{ item: '', category: '', qty: 1, price: 0 }]);
    setDiscount(0);
    setReceived(0);
    setReceivedTouched(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedBill = billNo.trim();
    if (!trimmedBill) return alert('Bill No cannot be empty.');
    if (
      !editingId &&
      db.sales.some((s) => s.billNo.trim().toLowerCase() === trimmedBill.toLowerCase())
    ) {
      return alert(`Bill No (${trimmedBill}) already exists!`);
    }
    if (items.some((it) => !it.item.trim() || Number(it.qty) <= 0 || Number(it.price) < 0)) {
      return alert('Each line needs an item name, qty >= 1, and price >= 0.');
    }

    const record: SaleRecord = {
      id: editingId,
      date,
      billNo: trimmedBill,
      customer: customer.trim(),
      mobile: mobile.trim(),
      items: items.map((it) => ({
        item: it.item.trim(),
        category: it.category.trim(),
        qty: Number(it.qty),
        price: Number(it.price),
      })),
      discount: Number(discount || 0),
      received: Number(receivedTouched ? received : autoNet),
      mode,
    };

    setSaving(true);
    try {
      await saveSale(record);
      if (!editingId) {
        setInvoiceToPrint({ sale: record, quarter: true });
      }
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (s: SaleRecord) => {
    setEditingId(s.id);
    setDate(s.date);
    setBillNo(s.billNo);
    setCustomer(s.customer);
    setMobile(s.mobile);
    setMode(s.mode);
    setItems(s.items.length > 0 ? s.items : [{ item: '', category: '', qty: 1, price: 0 }]);
    setDiscount(s.discount);
    setReceived(s.received);
    setReceivedTouched(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filteredSales = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return db.sales;
    return db.sales.filter((s) => {
      const itemNames = (s.items || []).map((i) => i.item).join(' ');
      return `${s.billNo} ${s.customer} ${itemNames} ${fmtDate(s.date)}`.toLowerCase().includes(q);
    });
  }, [db.sales, search]);

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl p-5 shadow-xs border border-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 mb-4">
          <h3 className="text-base font-bold text-slate-900">
            {editingId ? `✏️ Editing Sales Bill: ${billNo}` : 'New Sales Entry (Auto-Pickup Item & Our Price)'}
          </h3>
          <span className="text-xs text-slate-500">
            Select item name to auto-fill category and current selling price
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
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
              <label className="block text-xs font-semibold text-slate-600 mb-1">Bill No</label>
              <input
                type="text"
                required
                value={billNo}
                onChange={(e) => setBillNo(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Customer Name</label>
              <input
                type="text"
                required
                list="custList"
                value={customer}
                onChange={(e) => {
                  setCustomer(e.target.value);
                  if (custMap[e.target.value]) setMobile(custMap[e.target.value]);
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <datalist id="custList">
                {Object.keys(custMap).map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Mobile No</label>
              <input
                type="text"
                placeholder="10-digit mobile"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Payment Mode</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="Cash">Cash — Bank Book</option>
                <option value="Online">Online / UPI — Bank Book</option>
                <option value="UPI">UPI — Bank Book</option>
              </select>
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg p-3 bg-slate-50 space-y-2">
            <div className="text-xs font-bold text-slate-900">Bill Items</div>
            {items.map((it, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
              >
                <div className="sm:col-span-5">
                  <input
                    type="text"
                    placeholder="Item Name"
                    list="stockItemList"
                    required
                    value={it.item}
                    onChange={(e) => handleItemNameChange(idx, e.target.value)}
                    className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                  />
                  {it.item.trim() && stockMap[it.item.trim()] && (
                    <div
                      className={`text-[10px] font-semibold mt-0.5 px-1 ${
                        stockMap[it.item.trim()].inStock <= 2
                          ? 'text-rose-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      In stock: {stockMap[it.item.trim()].inStock} pcs · MRP{' '}
                      {fmt(stockMap[it.item.trim()].mrp)}
                    </div>
                  )}
                </div>
                <input
                  type="text"
                  placeholder="Category"
                  required
                  value={it.category}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...next[idx], category: e.target.value };
                    setItems(next);
                  }}
                  className="sm:col-span-3 px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Qty"
                  required
                  value={it.qty}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...next[idx], qty: Number(e.target.value || 0) };
                    updateItems(next);
                  }}
                  className="sm:col-span-1 px-2 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                />
                <input
                  type="number"
                  step="0.01"
                  placeholder="Rate (₹)"
                  required
                  value={it.price}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...next[idx], price: Number(e.target.value || 0) };
                    updateItems(next);
                  }}
                  className="sm:col-span-2 px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                />
                <button
                  type="button"
                  onClick={() => updateItems(items.filter((_, i) => i !== idx))}
                  className="sm:col-span-1 px-2 py-1.5 rounded-lg bg-rose-100 text-rose-800 text-xs font-bold cursor-pointer"
                >
                  ×
                </button>
              </div>
            ))}
            <datalist id="stockItemList">
              {stockItems.map((st) => (
                <option key={st.item} value={st.item} />
              ))}
            </datalist>
            <button
              type="button"
              onClick={() =>
                updateItems([...items, { item: '', category: '', qty: 1, price: 0 }])
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Another Item Line
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-100 p-3 rounded-lg">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Total Discount (₹)
              </label>
              <input
                type="number"
                step="0.01"
                value={discount}
                onChange={(e) => {
                  const d = Number(e.target.value || 0);
                  setDiscount(d);
                  if (!receivedTouched) setReceived(Math.max(0, subtotal - d));
                }}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Total Received (₹)
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={receivedTouched ? received : autoNet}
                onChange={(e) => {
                  setReceivedTouched(true);
                  setReceived(Number(e.target.value || 0));
                }}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
              />
            </div>
            <div className="flex flex-col justify-center text-right pr-2">
              <span className="text-xs text-slate-500">Net Bill Amount</span>
              <span className="text-xl font-black text-slate-900">{fmt(autoNet)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
            >
              {saving ? 'Saving...' : editingId ? 'Update Sales Bill' : 'Save & Print Bill'}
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

      {/* Sales Register */}
      <div className="bg-white rounded-xl p-5 shadow-xs border border-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 mb-3">
          <h3 className="text-base font-bold text-slate-900">Sales Register</h3>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search bill, customer, item..."
            className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg w-64"
          />
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-xs">
            <thead className="bg-[#F8FAFC] text-slate-600">
              <tr>
                <th className="p-2.5 text-left">Date</th>
                <th className="p-2.5 text-left">Bill No</th>
                <th className="p-2.5 text-left">Customer</th>
                <th className="p-2.5 text-left">Mobile</th>
                <th className="p-2.5 text-left">Items Included</th>
                <th className="p-2.5 text-right">Qty</th>
                <th className="p-2.5 text-right">Net Total</th>
                <th className="p-2.5 text-right">Received</th>
                <th className="p-2.5 text-right">Pending</th>
                <th className="p-2.5 text-left">Status</th>
                <th className="p-2.5 text-left">Mode</th>
                <th className="p-2.5 text-left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredSales.map((s, idx) => {
                const totQty = (s.items || []).reduce((a, i) => a + Number(i.qty || 0), 0);
                const sub = (s.items || []).reduce(
                  (a, i) => a + Number(i.qty || 0) * Number(i.price || 0),
                  0
                );
                const net = sub - Number(s.discount || 0);
                const rec = Number(s.received || 0);
                const due = Math.max(0, net - rec);
                const status =
                  due <= 0.01 ? 'Paid' : rec > 0 ? 'Partial' : 'Unpaid';
                return (
                  <tr key={s.id || s.billNo} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="p-2.5 whitespace-nowrap">{fmtDate(s.date)}</td>
                    <td className="p-2.5 font-bold whitespace-nowrap">{s.billNo}</td>
                    <td className="p-2.5">{s.customer}</td>
                    <td className="p-2.5">{s.mobile || '-'}</td>
                    <td className="p-2.5">
                      {(s.items || []).map((i) => `${i.item} (${i.qty}x)`).join(', ')}
                    </td>
                    <td className="p-2.5 text-right">{totQty}</td>
                    <td className="p-2.5 text-right font-bold">{fmt(net)}</td>
                    <td className="p-2.5 text-right">{fmt(s.received)}</td>
                    <td
                      className={`p-2.5 text-right font-bold ${
                        due > 0 ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      {fmt(due)}
                    </td>
                    <td className="p-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold ${
                          status === 'Paid'
                            ? 'bg-emerald-50 text-emerald-700'
                            : status === 'Partial'
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {status}
                      </span>
                    </td>
                    <td className="p-2.5">
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 font-semibold">
                        {s.mode}
                      </span>
                    </td>
                    <td className="p-2.5 whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => setInvoiceToPrint({ sale: s, quarter: true })}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 font-semibold cursor-pointer"
                      >
                        <Printer className="w-3 h-3" /> Bill
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(s)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-blue-200 text-blue-700 bg-blue-50 font-semibold cursor-pointer"
                      >
                        <Edit2 className="w-3 h-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Delete bill ${s.billNo}?`)) void deleteSale(s, idx);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-200 text-rose-700 bg-rose-50 font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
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
