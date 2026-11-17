import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { fmt, fmtDate } from '../core/formatters';
import {
  buildBankBookEntries,
  buildCashBookEntries,
  getPurchaseTotal,
} from '../core/ledger';

export const BookPage: React.FC<{ mode: 'cash' | 'bank' }> = ({ mode }) => {
  const { db, addVoucher, deleteVoucher, updateSettings } = useBilling();
  const isCash = mode === 'cash';

  const today = new Date().toISOString().split('T')[0];
  const [vDate, setVDate] = useState(today);
  const [vType, setVType] = useState<'Received Voucher' | 'Paid Voucher'>('Received Voucher');
  const [vParty, setVParty] = useState('');
  const [vCategory, setVCategory] = useState('');
  const [vAmount, setVAmount] = useState('');
  const [vRef, setVRef] = useState('');
  const [vNote, setVNote] = useState('');
  const [saving, setSaving] = useState(false);

  const openVal = isCash ? Number(db.bookOpening.cash || 0) : Number(db.bookOpening.bank || 0);
  const entries = isCash ? buildCashBookEntries(db) : buildBankBookEntries(db);

  let bal = openVal;
  let totCr = 0;
  let totDr = 0;
  const rows = entries.map((ev) => {
    bal += ev.credit - ev.debit;
    totCr += ev.credit;
    totDr += ev.debit;
    return { ...ev, bal };
  });

  const handleVoucherSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(vAmount || 0);
    if (!vDate || !vParty.trim() || amt <= 0) return;
    setSaving(true);
    try {
      await addVoucher({
        date: vDate,
        type: vType,
        party: vParty.trim(),
        category: vCategory.trim(),
        amount: amt,
        mode: isCash ? 'Cash' : 'Bank',
        ref: vRef.trim(),
        note: vNote.trim(),
      });
      setVParty('');
      setVCategory('');
      setVAmount('');
      setVRef('');
      setVNote('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-xl p-4 border border-slate-200 border-l-4 border-l-blue-600">
          <div className="text-xs font-semibold text-slate-500">Opening Balance</div>
          <div className="text-xl font-bold">{fmt(openVal)}</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-slate-200 border-l-4 border-l-emerald-600">
          <div className="text-xs font-semibold text-slate-500">Total Credit (+)</div>
          <div className="text-xl font-bold text-emerald-700">{fmt(totCr)}</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-slate-200 border-l-4 border-l-rose-500">
          <div className="text-xs font-semibold text-slate-500">Total Debit (-)</div>
          <div className="text-xl font-bold text-rose-700">{fmt(totDr)}</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-slate-200 border-l-4 border-l-slate-900">
          <div className="text-xs font-semibold text-slate-500">Closing Balance</div>
          <div className="text-xl font-extrabold">{fmt(bal)}</div>
        </div>
      </div>

      {/* Voucher Entry Form */}
      <div className="no-print bg-white rounded-xl p-5 border-2 border-slate-900 shadow-xs">
        <h3 className="text-base font-bold text-slate-900 mb-3">
          🧾 {isCash ? 'Cash' : 'Bank'} Received / Payment Voucher
        </h3>
        <form onSubmit={handleVoucherSubmit} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Date</label>
            <input
              type="date"
              required
              value={vDate}
              onChange={(e) => setVDate(e.target.value)}
              className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Voucher Type</label>
            <select
              value={vType}
              onChange={(e) => setVType(e.target.value as 'Received Voucher' | 'Paid Voucher')}
              className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
            >
              <option value="Received Voucher">
                {isCash ? 'Cash Received Voucher' : 'Bank Received Voucher'}
              </option>
              <option value="Paid Voucher">
                {isCash ? 'Cash Payment Voucher' : 'Bank Payment Voucher'}
              </option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Party</label>
            <input
              type="text"
              required
              placeholder="e.g. Nirmala, Shriram Finance"
              value={vParty}
              onChange={(e) => setVParty(e.target.value)}
              className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
            <input
              type="text"
              placeholder="e.g. Loan Refund, Material"
              value={vCategory}
              onChange={(e) => setVCategory(e.target.value)}
              className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Amount ₹</label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              value={vAmount}
              onChange={(e) => setVAmount(e.target.value)}
              className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Ref</label>
            <input
              type="text"
              placeholder="e.g. V-101"
              value={vRef}
              onChange={(e) => setVRef(e.target.value)}
              className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Note</label>
            <input
              type="text"
              value={vNote}
              onChange={(e) => setVNote(e.target.value)}
              className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="sm:col-span-4">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer"
            >
              {saving ? 'Saving...' : `💾 Save to ${isCash ? 'Cash Book' : 'Bank Book'}`}
            </button>
          </div>
        </form>
      </div>

      {/* Book Table */}
      <div className="bg-white rounded-xl p-5 shadow-xs border border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h3 className="text-base font-bold text-slate-900">
            {isCash ? 'Cash Book — Other Transactions' : 'Bank Book — Samiksha Transactions'}
          </h3>
          <div className="flex items-center gap-2 text-xs">
            <label className="font-bold">Opening Balance ₹</label>
            <input
              type="number"
              step="0.01"
              defaultValue={openVal}
              onBlur={(e) => {
                const val = Number(e.target.value || 0);
                void updateSettings(db.shopProps, db.pricingSettings, {
                  ...db.bookOpening,
                  [isCash ? 'cash' : 'bank']: val,
                });
              }}
              className="w-28 px-2 py-1 border border-slate-300 rounded"
            />
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-xs">
            <thead className="bg-[#F8FAFC] text-slate-600">
              <tr>
                <th className="p-2.5 text-left">Date</th>
                <th className="p-2.5 text-left">Particulars</th>
                <th className="p-2.5 text-left">Ref</th>
                <th className="p-2.5 text-left">Mode</th>
                <th className="p-2.5 text-right">Credit (+)</th>
                <th className="p-2.5 text-right">Debit (-)</th>
                <th className="p-2.5 text-right">Balance</th>
                <th className="p-2.5 text-left">Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-slate-500">
                    No transactions yet.
                  </td>
                </tr>
              ) : (
                rows.map((r, i) => (
                  <tr key={i} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="p-2.5 whitespace-nowrap">{fmtDate(r.date)}</td>
                    <td className="p-2.5">{r.desc}</td>
                    <td className="p-2.5">{r.ref}</td>
                    <td className="p-2.5">{r.mode}</td>
                    <td className="p-2.5 text-right font-semibold text-emerald-700">
                      {r.credit ? fmt(r.credit) : '-'}
                    </td>
                    <td className="p-2.5 text-right font-semibold text-rose-700">
                      {r.debit ? fmt(r.debit) : '-'}
                    </td>
                    <td className="p-2.5 text-right font-extrabold">{fmt(r.bal)}</td>
                    <td className="p-2.5">
                      {r.src === 'voucher' && r.srcId ? (
                        <button
                          type="button"
                          onClick={() => {
                            const vIdx = db.vouchers.findIndex((v) => v.id === r.srcId);
                            if (vIdx >= 0 && confirm('Delete this voucher?')) {
                              void deleteVoucher(db.vouchers[vIdx], vIdx);
                            }
                          }}
                          className="p-1 text-rose-700 hover:bg-rose-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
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

export const AllTransactionsPage: React.FC = () => {
  const { db } = useBilling();

  const events: {
    date: string;
    desc: string;
    paidBy: string;
    mode: string;
    ref: string;
    inAmt: number;
    outAmt: number;
  }[] = [];

  for (const s of db.sales) {
    const amt = Number(s.received || 0);
    if (amt > 0) {
      events.push({
        date: s.date,
        desc: `Sales Collection – Bill ${s.billNo} (${s.customer})`,
        paidBy: 'Samiksha Ladies Fashion',
        mode: s.mode,
        ref: `Bill ${s.billNo}`,
        inAmt: amt,
        outAmt: 0,
      });
    }
  }
  for (const pu of db.purchases) {
    const tot = getPurchaseTotal(pu);
    if (tot > 0) {
      events.push({
        date: pu.date,
        desc: `Purchase - ${pu.supplier} (Inv ${pu.invoiceNo})`,
        paidBy: 'Samiksha Ladies Fashion',
        mode: pu.mode || 'Bank',
        ref: `Purchase Inv ${pu.invoiceNo}`,
        inAmt: 0,
        outAmt: tot,
      });
    }
  }
  for (const e of db.expenses) {
    if (e.amount > 0) {
      events.push({
        date: e.date,
        desc: `${e.category}: ${e.desc} (Paid to ${e.paidTo})`,
        paidBy: e.paidBy,
        mode: e.mode,
        ref: 'Expense',
        inAmt: 0,
        outAmt: e.amount,
      });
    }
  }
  for (const l of db.loans) {
    if (l.amount > 0) {
      const isRec = l.type === 'Loan Received';
      events.push({
        date: l.date,
        desc: `${l.type} - ${l.bank}`,
        paidBy: 'Samiksha Ladies Fashion',
        mode: l.mode,
        ref: l.ref || l.type,
        inAmt: isRec ? l.amount : 0,
        outAmt: isRec ? 0 : l.amount,
      });
    }
  }

  events.sort((a, b) => String(a.date).localeCompare(String(b.date)));

  let bal = 0;
  let totalIn = 0;
  let totalOut = 0;
  const rows = events.map((ev) => {
    bal += ev.inAmt - ev.outAmt;
    totalIn += ev.inAmt;
    totalOut += ev.outAmt;
    return { ...ev, bal };
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white rounded-xl p-4 border border-slate-200 border-l-4 border-l-blue-600">
          <div className="text-xs font-semibold text-slate-500">Total Receipts</div>
          <div className="text-xl font-bold">{fmt(totalIn)}</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-slate-200 border-l-4 border-l-rose-500">
          <div className="text-xs font-semibold text-slate-500">Total Outflows</div>
          <div className="text-xl font-bold text-rose-700">{fmt(totalOut)}</div>
        </div>
        <div
          className={`bg-white rounded-xl p-4 border border-slate-200 border-l-4 ${
            bal >= 0 ? 'border-l-emerald-600' : 'border-l-rose-600'
          }`}
        >
          <div className="text-xs font-semibold text-slate-500">Combined Balance</div>
          <div
            className={`text-xl font-extrabold ${
              bal >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {fmt(bal)}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl p-5 shadow-xs border border-slate-200">
        <h3 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3 mb-3">
          Samiksha Ladies Fashion — All Transactions (View Only)
        </h3>
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-xs">
            <thead className="bg-[#F8FAFC] text-slate-600">
              <tr>
                <th className="p-2.5 text-left">Date</th>
                <th className="p-2.5 text-left">Particulars</th>
                <th className="p-2.5 text-left">Paid By / Account</th>
                <th className="p-2.5 text-left">Mode</th>
                <th className="p-2.5 text-left">Ref</th>
                <th className="p-2.5 text-right">Inflow (+)</th>
                <th className="p-2.5 text-right">Outflow (-)</th>
                <th className="p-2.5 text-right">Combined Balance</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="p-2.5 whitespace-nowrap">{fmtDate(r.date)}</td>
                  <td className="p-2.5">{r.desc}</td>
                  <td className="p-2.5">{r.paidBy}</td>
                  <td className="p-2.5">{r.mode}</td>
                  <td className="p-2.5">{r.ref}</td>
                  <td className="p-2.5 text-right font-semibold text-emerald-700">
                    {r.inAmt ? fmt(r.inAmt) : '-'}
                  </td>
                  <td className="p-2.5 text-right font-semibold text-rose-700">
                    {r.outAmt ? fmt(r.outAmt) : '-'}
                  </td>
                  <td
                    className={`p-2.5 text-right font-extrabold ${
                      r.bal >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {fmt(r.bal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
