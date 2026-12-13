import React, { useEffect, useMemo, useState } from 'react';
import { Edit2, Plus, Printer, Receipt, Search, Trash2, X } from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { fmt, fmtDate, parseBillNum } from '../core/formatters';
import { getCustomerPreviousBalance } from '../core/ledger';
import type { SaleItem, SaleRecord } from '../types/billing';

export const SalesBillingPage: React.FC = () => {
  const {
    db,
    stockMap,
    stockItems,
    saveSale,
    deleteSale,
    setInvoiceToPrint,
    draftSalePrefill,
    setDraftSalePrefill,
  } = useBilling();

  const nextBillNo = useMemo(() => {
    let max = 0;
    db.sales.forEach((s) => {
      const n = parseBillNum(s.billNo);
      if (n > max) max = n;
    });
    return `SLF/${String(max + 1).padStart(2, '0')}`;
  }, [db.sales]);

  const { custMap, custMapLower } = useMemo(() => {
    const map: Record<string, string> = {};
    const lower: Record<string, { name: string; mobile: string }> = {};
    db.sales.forEach((s) => {
      const name = (s.customer || '').trim();
      const mob = (s.mobile || '').trim();
      if (name) {
        if (!map[name]) map[name] = mob && mob !== '-' ? mob : '';
        if (!lower[name.toLowerCase()]) {
          lower[name.toLowerCase()] = { name, mobile: mob && mob !== '-' ? mob : '' };
        }
      }
    });
    // Customer Directory profiles override/enrich historical sales
    (db.customers || []).forEach((c) => {
      const name = (c.name || '').trim();
      if (!name) return;
      map[name] = c.mobile || map[name] || '';
      lower[name.toLowerCase()] = { name, mobile: c.mobile || lower[name.toLowerCase()]?.mobile || '' };
    });
    return { custMap: map, custMapLower: lower };
  }, [db.sales, db.customers]);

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
  const [receivedInput, setReceivedInput] = useState('');
  const [receivedTouched, setReceivedTouched] = useState(false);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (draftSalePrefill) {
      setCustomer(draftSalePrefill.customer);
      setMobile(draftSalePrefill.mobile);
      setDraftSalePrefill(null);
    }
  }, [draftSalePrefill, setDraftSalePrefill]);

  const subtotal = items.reduce((s, it) => s + Number(it.qty || 0) * Number(it.price || 0), 0);
  const autoNet = Math.max(0, subtotal - Number(discount || 0));
  const currentReceived = receivedTouched ? received : autoNet;
  const previousBalance = useMemo(
    () =>
      getCustomerPreviousBalance(
        db.sales,
        customer,
        mobile,
        editingId,
        editingId ? billNo : undefined
      ),
    [db.sales, customer, mobile, editingId, billNo]
  );
  const totalReceivableWithPrev = autoNet + previousBalance;
  const totalBalancePayable = Math.max(0, totalReceivableWithPrev - Number(currentReceived || 0));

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
    setReceivedInput('');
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
    setReceivedInput(String(s.received));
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
      {/* Invoice Builder Card */}
      <div className="ui-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50/80 border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600/10 text-blue-600 flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                {editingId ? `Editing Sales Bill: ${billNo}` : 'New Sales Invoice'}
              </h3>
              <p className="text-[11px] text-slate-500">
                Select an item from stock to auto-fill category and current selling price (Our Price)
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-xs font-mono-code font-bold text-blue-700">
            {billNo || nextBillNo}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          {/* Customer & Invoice Header Fields */}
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
              <label className="ui-label">Bill No</label>
              <input
                type="text"
                required
                value={billNo}
                onChange={(e) => setBillNo(e.target.value)}
                className="ui-input font-mono-code font-semibold"
              />
            </div>
            <div>
              <label className="ui-label">Customer Name</label>
              <input
                type="text"
                required
                list="custList"
                placeholder="Walk-in or repeat customer"
                value={customer}
                onChange={(e) => {
                  const val = e.target.value;
                  setCustomer(val);
                  const matched = custMapLower[val.trim().toLowerCase()];
                  if (matched?.mobile) setMobile(matched.mobile);
                }}
                className="ui-input"
              />
              <datalist id="custList">
                {Object.keys(custMap).map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="ui-label">Mobile Number</label>
              <input
                type="text"
                placeholder="10-digit WhatsApp no."
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                className="ui-input font-mono-code"
              />
            </div>
            <div>
              <label className="ui-label">Payment Mode</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="ui-input"
              >
                <option value="Cash">Cash — Bank Book</option>
                <option value="Online">Online / UPI — Bank Book</option>
                <option value="UPI">UPI — Bank Book</option>
              </select>
            </div>
          </div>

          {/* Line Items Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/50">
            <div className="hidden sm:grid sm:grid-cols-12 gap-2.5 bg-slate-100/80 border-b border-slate-200 px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <div className="col-span-5">Item Details</div>
              <div className="col-span-2">Category</div>
              <div className="col-span-1 text-right">Qty</div>
              <div className="col-span-2 text-right">Selling Rate (₹)</div>
              <div className="col-span-1 text-right">Amount</div>
              <div className="col-span-1 text-center" />
            </div>

            <div className="divide-y divide-slate-200/70 p-2.5 sm:p-3 space-y-3 sm:space-y-0">
              {items.map((it, idx) => {
                const lineTotal = Number(it.qty || 0) * Number(it.price || 0);
                const stockInfo = it.item.trim() ? stockMap[it.item.trim()] : undefined;

                return (
                  <div
                    key={idx}
                    className="bg-white sm:bg-transparent p-3 sm:p-0 rounded-xl sm:rounded-none border sm:border-0 border-slate-200/80 shadow-2xs sm:shadow-none space-y-2.5 sm:space-y-0 sm:grid sm:grid-cols-12 sm:gap-2.5 sm:items-center pt-3 sm:pt-2.5 first:pt-0"
                  >
                    {/* Item Name & Delete Button (Mobile Card Header) */}
                    <div className="sm:col-span-5">
                      <div className="flex items-center gap-2">
                        <span className="sm:hidden text-[11px] font-bold text-slate-400 font-mono-code shrink-0">
                          #{idx + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <input
                            type="text"
                            placeholder="Type or select item name..."
                            list="stockItemList"
                            required
                            value={it.item}
                            onChange={(e) => handleItemNameChange(idx, e.target.value)}
                            className="ui-input font-medium"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={items.length === 1}
                          onClick={() => updateItems(items.filter((_, i) => i !== idx))}
                          className="sm:hidden p-2 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 active:bg-rose-100 disabled:opacity-20 transition cursor-pointer shrink-0"
                          title="Remove item"
                          aria-label="Remove item"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      {stockInfo && (
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mt-1 px-1 text-[11px]">
                          <span
                            className={`font-semibold ${
                              stockInfo.inStock <= 2 ? 'text-rose-700' : 'text-emerald-700'
                            }`}
                          >
                            Stock: {stockInfo.inStock} pcs
                          </span>
                          <span className="text-slate-300">•</span>
                          <span className="text-slate-500">
                            MRP: <strong className="text-slate-700">{fmt(stockInfo.mrp)}</strong>
                          </span>
                          {stockInfo.isClearance && (
                            <>
                              <span className="text-slate-300">•</span>
                              <span className="inline-flex items-center px-1.5 py-0.2 rounded-sm bg-amber-100 text-amber-800 font-bold text-[10px] border border-amber-200">
                                Clearance -{stockInfo.clearanceDiscountPct}%
                              </span>
                              {stockInfo.originalSalePrice && (
                                <span className="text-slate-400 line-through text-[10px]">
                                  {fmt(stockInfo.originalSalePrice)}
                                </span>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Category */}
                    <div className="sm:col-span-2">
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
                        className="ui-input text-slate-600"
                      />
                    </div>

                    {/* Qty, Rate, Total Grid (3-Cols on Mobile) */}
                    <div className="grid grid-cols-3 sm:contents gap-2 items-end sm:items-center">
                      <div className="sm:col-span-1">
                        <label className="sm:hidden text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                          Qty
                        </label>
                        <input
                          type="number"
                          min={1}
                          placeholder="0"
                          required
                          value={it.qty === 0 ? '' : it.qty}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => {
                            const next = [...items];
                            next[idx] = { ...next[idx], qty: e.target.value === '' ? 0 : Number(e.target.value) };
                            updateItems(next);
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
                          placeholder="0"
                          required
                          value={it.price === 0 ? '' : it.price}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => {
                            const next = [...items];
                            next[idx] = { ...next[idx], price: e.target.value === '' ? 0 : Number(e.target.value) };
                            updateItems(next);
                          }}
                          className="ui-input text-right font-semibold tabular-nums"
                        />
                      </div>

                      <div className="sm:col-span-1 text-right">
                        <label className="sm:hidden text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                          Total
                        </label>
                        <div className="text-xs font-extrabold text-slate-900 tabular-nums py-2 sm:py-0 px-1 bg-slate-100 sm:bg-transparent rounded-lg sm:rounded-none">
                          {fmt(lineTotal)}
                        </div>
                      </div>
                    </div>

                    {/* Desktop Remove Button */}
                    <div className="hidden sm:flex sm:col-span-1 justify-center">
                      <button
                        type="button"
                        disabled={items.length === 1}
                        onClick={() => updateItems(items.filter((_, i) => i !== idx))}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 disabled:opacity-30 transition cursor-pointer"
                        title="Remove line"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <datalist id="stockItemList">
              {stockItems.map((st) => (
                <option key={st.item} value={st.item} />
              ))}
            </datalist>

            <div className="bg-white border-t border-slate-200 px-3.5 py-2.5">
              <button
                type="button"
                onClick={() =>
                  updateItems([...items, { item: '', category: '', qty: 1, price: 0 }])
                }
                className="w-full sm:w-auto justify-center inline-flex items-center gap-1.5 px-3.5 py-2.5 sm:py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-blue-700 transition cursor-pointer min-h-[40px] sm:min-h-0"
              >
                <Plus className="w-3.5 h-3.5" /> Add Another Item Line
              </button>
            </div>
          </div>

          {/* Settlement & Summary Footer */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 items-center bg-slate-50/90 border border-slate-200/90 p-3.5 sm:p-4 rounded-xl">
            <div className="lg:col-span-4">
              <label className="ui-label">Bill Discount (₹)</label>
              <input
                type="number"
                step="0.01"
                placeholder="0"
                value={discount === 0 ? '' : discount}
                onFocus={(e) => e.target.select()}
                onChange={(e) => {
                  const d = e.target.value === '' ? 0 : Number(e.target.value);
                  setDiscount(d);
                  if (!receivedTouched) setReceived(Math.max(0, subtotal - d));
                }}
                className="ui-input tabular-nums"
              />
            </div>
            <div className="lg:col-span-4">
              <div className="flex items-center justify-between mb-1">
                <label className="ui-label mb-0">Amount Received Now (₹)</label>
                <button
                  type="button"
                  onClick={() => {
                    setReceivedTouched(true);
                    setReceived(0);
                    setReceivedInput('0');
                  }}
                  className="text-[11px] font-bold text-rose-700 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-2 py-0.5 rounded-md transition cursor-pointer"
                >
                  ₹0 Credit
                </button>
              </div>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="0"
                value={
                  receivedTouched
                    ? receivedInput
                    : currentReceived === 0
                    ? ''
                    : String(currentReceived)
                }
                onFocus={(e) => e.target.select()}
                onChange={(e) => {
                  const val = e.target.value;
                  setReceivedTouched(true);
                  setReceivedInput(val);
                  setReceived(val === '' ? 0 : Math.max(0, Number(val)));
                }}
                className="ui-input font-bold text-emerald-700 tabular-nums"
              />
            </div>
            <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col justify-between items-start sm:items-end gap-1.5 border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-200">
              <div className="text-xs text-slate-500 space-x-3 tabular-nums w-full flex flex-wrap justify-between sm:justify-end">
                <span>Subtotal: {fmt(subtotal)}</span>
                {previousBalance > 0.01 && (
                  <span className="text-amber-700 font-bold">
                    Prev. Bal: {fmt(previousBalance)}
                  </span>
                )}
                {totalBalancePayable > 0.01 && (
                  <span className="text-rose-700 font-bold">
                    Payable: {fmt(totalBalancePayable)}
                  </span>
                )}
              </div>
              <div className="w-full flex items-baseline justify-between sm:justify-end gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {previousBalance > 0.01 ? 'Total Receivable' : 'Net Bill'}
                </span>
                <span className="text-2xl font-black text-slate-900 tabular-nums">
                  {fmt(totalReceivableWithPrev)}
                </span>
              </div>
              {previousBalance > 0.01 && (
                <div className="text-[11px] text-slate-500 tabular-nums w-full text-right">
                  Current Bill: {fmt(autoNet)} + Prev. Balance: {fmt(previousBalance)}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto justify-center inline-flex items-center gap-2 px-5 py-3 sm:py-2.5 rounded-xl sm:rounded-lg bg-[#1A56DB] hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer min-h-[46px]"
            >
              <Printer className="w-4 h-4" />
              {saving ? 'Saving...' : editingId ? 'Update Sales Bill' : 'Save & Print Bill'}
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

      {/* Sales Register */}
      <div className="ui-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
          <div>
            <h3 className="text-base font-bold text-slate-900">Sales Register</h3>
            <p className="text-xs text-slate-500">
              {filteredSales.length} of {db.sales.length} retail invoices shown
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search bill no, customer, item..."
              className="ui-input pl-9"
            />
          </div>
        </div>

        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th className="text-left">Date</th>
                <th className="text-left">Bill No</th>
                <th className="text-left">Customer</th>
                <th className="text-left">Mobile</th>
                <th className="text-left">Items Included</th>
                <th className="text-right">Qty</th>
                <th className="text-right">Net Total</th>
                <th className="text-right">Received</th>
                <th className="text-right">Pending</th>
                <th className="text-left">Status</th>
                <th className="text-left">Mode</th>
                <th className="text-left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredSales.length === 0 ? (
                <tr>
                  <td colSpan={12} className="p-8 text-center text-slate-500">
                    No sales bills match your search.
                  </td>
                </tr>
              ) : (
                filteredSales.map((s, idx) => {
                  const totQty = (s.items || []).reduce((a, i) => a + Number(i.qty || 0), 0);
                  const sub = (s.items || []).reduce(
                    (a, i) => a + Number(i.qty || 0) * Number(i.price || 0),
                    0
                  );
                  const net = sub - Number(s.discount || 0);
                  const rec = Number(s.received || 0);
                  const due = Math.max(0, net - rec);
                  const status = due <= 0.01 ? 'Paid' : rec > 0 ? 'Partial' : 'Unpaid';
                  return (
                    <tr key={s.id || s.billNo}>
                      <td className="whitespace-nowrap text-slate-600">{fmtDate(s.date)}</td>
                      <td className="font-mono-code font-bold text-slate-900 whitespace-nowrap">
                        {s.billNo}
                      </td>
                      <td className="font-semibold text-slate-900">{s.customer}</td>
                      <td className="font-mono-code text-slate-500">{s.mobile || '-'}</td>
                      <td className="max-w-xs text-slate-600">
                        {(s.items || []).map((i) => `${i.item} (${i.qty}x)`).join(', ')}
                      </td>
                      <td className="text-right font-semibold">{totQty}</td>
                      <td className="text-right font-bold text-slate-900">{fmt(net)}</td>
                      <td className="text-right text-slate-700">{fmt(s.received)}</td>
                      <td
                        className={`text-right font-bold ${
                          due > 0.01 ? 'text-rose-700' : 'text-emerald-700'
                        }`}
                      >
                        {fmt(due)}
                      </td>
                      <td>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                            status === 'Paid'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : status === 'Partial'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {status}
                        </span>
                      </td>
                      <td>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold">
                          {s.mode}
                        </span>
                      </td>
                      <td className="whitespace-nowrap space-x-1">
                        <button
                          type="button"
                          onClick={() => setInvoiceToPrint({ sale: s, quarter: true })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold cursor-pointer"
                        >
                          <Printer className="w-3 h-3 text-slate-500" /> Bill
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(s)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-blue-200 text-blue-700 bg-blue-50/70 hover:bg-blue-100 font-semibold cursor-pointer"
                        >
                          <Edit2 className="w-3 h-3" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`Delete bill ${s.billNo}?`)) void deleteSale(s, idx);
                          }}
                          className="inline-flex items-center gap-1 p-1.5 rounded-md border border-rose-200 text-rose-700 bg-rose-50/70 hover:bg-rose-100 font-semibold cursor-pointer"
                          title="Delete Bill"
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
