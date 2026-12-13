import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Edit2, Landmark, PlusCircle, Trash2, Wallet, X } from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { fmt, fmtDate } from '../core/formatters';
import {
  buildBankBookEntries,
  buildCashBookEntries,
  getPurchaseTotal,
  isPartnerPaidBy,
} from '../core/ledger';
import {
  LedgerEntryEditModal,
  type EditableLedgerTarget,
} from '../components/LedgerEntryEditModal';
import type { VoucherRecord } from '../types/billing';

export const BookPage: React.FC<{ mode: 'cash' | 'bank' }> = ({ mode }) => {
  const { db, saveVoucher, deleteVoucher, updateSettings, notify } = useBilling();
  const isCash = mode === 'cash';

  const today = new Date().toISOString().split('T')[0];
  const [editingVoucherId, setEditingVoucherId] = useState<string | undefined>(undefined);
  const [vDate, setVDate] = useState(today);
  const [vType, setVType] = useState<'Received Voucher' | 'Paid Voucher'>('Received Voucher');
  const [vParty, setVParty] = useState('');
  const [vCategory, setVCategory] = useState('');
  const [vAmount, setVAmount] = useState('');
  const [vPaidBy, setVPaidBy] = useState('');
  const [vRef, setVRef] = useState('');
  const [vNote, setVNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [modalTarget, setModalTarget] = useState<EditableLedgerTarget | null>(null);

  const partnerOptions = useMemo(() => {
    const set = new Set<string>(['Upendra Rana', 'Nirmala Shrungare']);
    db.loans.forEach((l) => l.bank && set.add(l.bank.trim()));
    db.expenses.forEach((e) => {
      if (e.paidBy && isPartnerPaidBy(e.paidBy)) set.add(e.paidBy.trim());
    });
    db.vouchers.forEach((v) => {
      if (v.paidBy && isPartnerPaidBy(v.paidBy)) set.add(v.paidBy.trim());
    });
    return Array.from(set);
  }, [db.loans, db.expenses, db.vouchers]);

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

  const resetVoucherForm = () => {
    setEditingVoucherId(undefined);
    setVDate(today);
    setVType('Received Voucher');
    setVParty('');
    setVCategory('');
    setVAmount('');
    setVPaidBy('');
    setVRef('');
    setVNote('');
  };

  const startEditVoucher = (v: VoucherRecord) => {
    setEditingVoucherId(v.id);
    setVDate(v.date);
    setVType(v.type);
    setVParty(v.party);
    setVCategory(v.category);
    setVAmount(String(v.amount));
    setVPaidBy(v.paidBy || '');
    setVRef(v.ref);
    setVNote(v.note);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleVoucherSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(vAmount || 0);
    if (!vDate || !vParty.trim() || amt <= 0) return;
    setSaving(true);
    try {
      await saveVoucher({
        id: editingVoucherId,
        date: vDate,
        type: vType,
        party: vParty.trim(),
        category: vCategory.trim(),
        amount: amt,
        mode: isCash ? 'Cash' : 'Bank',
        paidBy: isCash ? vPaidBy.trim() : '',
        ref: vRef.trim(),
        note: vNote.trim(),
      });
      notify(editingVoucherId ? 'Voucher updated!' : 'Voucher saved!', 'success');
      resetVoucherForm();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 tabular-nums">
        <div className="ui-card border-t-3 border-t-blue-600 p-4">
          <div className="text-xs font-semibold text-slate-500">Opening Balance</div>
          <div className="text-xl font-bold text-slate-900 mt-1">{fmt(openVal)}</div>
        </div>
        <div className="ui-card border-t-3 border-t-emerald-600 p-4">
          <div className="text-xs font-semibold text-slate-500">Total Credit (+)</div>
          <div className="text-xl font-bold text-emerald-700 mt-1">{fmt(totCr)}</div>
        </div>
        <div className="ui-card border-t-3 border-t-rose-500 p-4">
          <div className="text-xs font-semibold text-slate-500">Total Debit (-)</div>
          <div className="text-xl font-bold text-rose-700 mt-1">{fmt(totDr)}</div>
        </div>
        <div
          className={`ui-card border-t-3 p-4 ${
            bal >= 0 ? 'border-t-emerald-600' : 'border-t-rose-600'
          }`}
        >
          <div className="text-xs font-semibold text-slate-500">Closing Balance</div>
          <div
            className={`text-xl font-extrabold mt-1 ${
              bal >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {fmt(bal)}
          </div>
        </div>
      </div>

      {/* Voucher Entry Form */}
      <div className="no-print ui-card overflow-hidden">
        <div className="flex items-center justify-between gap-2.5 bg-slate-50/80 border-b border-slate-200 px-5 py-3">
          <div className="flex items-center gap-2.5">
            <PlusCircle className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900">
              {editingVoucherId
                ? `Edit ${isCash ? 'Cash' : 'Bank'} Voucher`
                : `${isCash ? 'Cash' : 'Bank'} Received / Payment Voucher Entry`}
            </h3>
          </div>
          {editingVoucherId && (
            <button
              type="button"
              onClick={resetVoucherForm}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> Cancel Edit
            </button>
          )}
        </div>
        <form
          onSubmit={handleVoucherSubmit}
          className="p-5 grid grid-cols-1 sm:grid-cols-4 gap-3.5"
        >
          <div>
            <label className="ui-label">Date</label>
            <input
              type="date"
              required
              value={vDate}
              onChange={(e) => setVDate(e.target.value)}
              className="ui-input"
            />
          </div>
          <div>
            <label className="ui-label">Voucher Type</label>
            <select
              value={vType}
              onChange={(e) => setVType(e.target.value as 'Received Voucher' | 'Paid Voucher')}
              className="ui-input"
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
            <label className="ui-label">Party Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Nirmala, Shriram Finance"
              value={vParty}
              onChange={(e) => setVParty(e.target.value)}
              className="ui-input"
            />
          </div>
          <div>
            <label className="ui-label">Category</label>
            <input
              type="text"
              placeholder="e.g. Loan Refund, Material"
              value={vCategory}
              onChange={(e) => setVCategory(e.target.value)}
              className="ui-input"
            />
          </div>
          <div>
            <label className="ui-label">Amount (₹)</label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              placeholder="0"
              value={vAmount}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setVAmount(e.target.value)}
              className="ui-input tabular-nums"
            />
          </div>
          <div>
            <label className="ui-label">Voucher Ref</label>
            <input
              type="text"
              placeholder="e.g. V-101"
              value={vRef}
              onChange={(e) => setVRef(e.target.value)}
              className="ui-input font-mono-code"
            />
          </div>
          {isCash && (
            <div>
              <label className="ui-label">Paid By (Optional Partner Loan)</label>
              <input
                type="text"
                list="cashbook-paid-by-options"
                placeholder="Samiksha (Cash Box) or Upendra / Nirmala"
                value={vPaidBy}
                onChange={(e) => setVPaidBy(e.target.value)}
                className="ui-input"
              />
              <datalist id="cashbook-paid-by-options">
                <option value="Samiksha Ladies Fashion" />
                {partnerOptions.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </div>
          )}
          <div className={isCash ? 'sm:col-span-1' : 'sm:col-span-2'}>
            <label className="ui-label">Narration / Note</label>
            <input
              type="text"
              placeholder="Optional remarks"
              value={vNote}
              onChange={(e) => setVNote(e.target.value)}
              className="ui-input"
            />
          </div>
          {isCash && vType === 'Paid Voucher' && isPartnerPaidBy(vPaidBy) && (
            <div className="sm:col-span-4 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
              This cash payment will also appear in <strong>{vPaidBy.trim()}</strong>&apos;s Loan
              Account as Loan Received (+{vAmount ? ` ₹${vAmount}` : ''}).
            </div>
          )}
          <div className="sm:col-span-4 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto justify-center px-4 py-2.5 sm:py-2 rounded-xl sm:rounded-lg bg-[#1A56DB] hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-2xs transition cursor-pointer min-h-[42px] sm:min-h-0"
            >
              {saving
                ? 'Saving...'
                : editingVoucherId
                ? 'Update Voucher'
                : `Save Voucher to ${isCash ? 'Cash Book' : 'Bank Book'}`}
            </button>
            {editingVoucherId && (
              <button
                type="button"
                onClick={resetVoucherForm}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Book Table */}
      <div className="ui-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600/10 text-blue-600 flex items-center justify-center">
              {isCash ? <Wallet className="w-4 h-4" /> : <Landmark className="w-4 h-4" />}
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {isCash ? 'Cash Book — Other Transactions' : 'Bank Book — Samiksha Transactions'}
              </h3>
              <p className="text-xs text-slate-500">
                {rows.length} ledger entries recorded chronologically
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <label className="font-semibold text-slate-600">Opening Balance (₹):</label>
            <input
              type="number"
              step="0.01"
              placeholder="0"
              defaultValue={openVal === 0 ? '' : openVal}
              onFocus={(e) => e.target.select()}
              onBlur={(e) => {
                const val = Number(e.target.value || 0);
                void updateSettings(db.shopProps, db.pricingSettings, {
                  ...db.bookOpening,
                  [isCash ? 'cash' : 'bank']: val,
                });
              }}
              className="ui-input w-28 text-right font-semibold tabular-nums"
            />
          </div>
        </div>

        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th className="text-left">Date</th>
                <th className="text-left">Particulars</th>
                <th className="text-left">Ref</th>
                <th className="text-left">Mode</th>
                <th className="text-right">Credit (+)</th>
                <th className="text-right">Debit (-)</th>
                <th className="text-right">Running Balance</th>
                <th className="text-left">Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-500">
                    No transactions recorded yet.
                  </td>
                </tr>
              ) : (
                rows.map((r, i) => (
                  <tr key={i}>
                    <td className="whitespace-nowrap text-slate-600">{fmtDate(r.date)}</td>
                    <td className="font-medium text-slate-900">{r.desc}</td>
                    <td className="font-mono-code text-slate-500">{r.ref}</td>
                    <td>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold">
                        {r.mode}
                      </span>
                    </td>
                    <td className="text-right font-semibold text-emerald-700">
                      {r.credit ? fmt(r.credit) : '-'}
                    </td>
                    <td className="text-right font-semibold text-rose-700">
                      {r.debit ? fmt(r.debit) : '-'}
                    </td>
                    <td
                      className={`text-right font-extrabold ${
                        r.bal >= 0 ? 'text-slate-900' : 'text-rose-700'
                      }`}
                    >
                      {fmt(r.bal)}
                    </td>
                    <td className="whitespace-nowrap">
                      {r.src === 'voucher' && r.srcId ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              const voucher = db.vouchers.find((v) => v.id === r.srcId);
                              if (voucher) startEditVoucher(voucher);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 text-blue-700 bg-blue-50/70 hover:bg-blue-100 border border-blue-200 rounded-md text-[11px] font-semibold cursor-pointer"
                            title="Edit voucher"
                          >
                            <Edit2 className="w-3 h-3" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const vIdx = db.vouchers.findIndex((v) => v.id === r.srcId);
                              if (vIdx >= 0 && confirm('Delete this voucher?')) {
                                void deleteVoucher(db.vouchers[vIdx], vIdx);
                              }
                            }}
                            className="p-1.5 text-rose-700 hover:bg-rose-50 rounded-md cursor-pointer"
                            title="Delete voucher"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : r.src === 'loan' && r.srcId ? (
                        <button
                          type="button"
                          onClick={() => {
                            const loan = db.loans.find((l) => l.id === r.srcId);
                            if (loan) setModalTarget({ kind: 'loan', record: loan });
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 text-blue-700 bg-blue-50/70 hover:bg-blue-100 border border-blue-200 rounded-md text-[11px] font-semibold cursor-pointer"
                          title="Edit loan entry"
                        >
                          <Edit2 className="w-3 h-3" /> Edit
                        </button>
                      ) : r.src === 'expense' && r.srcId ? (
                        <button
                          type="button"
                          onClick={() => {
                            const exp = db.expenses.find((e) => e.id === r.srcId);
                            if (exp) setModalTarget({ kind: 'expense', record: exp });
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 text-blue-700 bg-blue-50/70 hover:bg-blue-100 border border-blue-200 rounded-md text-[11px] font-semibold cursor-pointer"
                          title="Edit expense entry"
                        >
                          <Edit2 className="w-3 h-3" /> Edit
                        </button>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalTarget && (
        <LedgerEntryEditModal
          target={modalTarget}
          partnerOptions={partnerOptions}
          onClose={() => setModalTarget(null)}
        />
      )}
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
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 tabular-nums">
        <div className="ui-card border-t-3 border-t-blue-600 p-4">
          <div className="text-xs font-semibold text-slate-500">Total Receipts (+)</div>
          <div className="text-xl font-bold text-slate-900 mt-1">{fmt(totalIn)}</div>
        </div>
        <div className="ui-card border-t-3 border-t-rose-500 p-4">
          <div className="text-xs font-semibold text-slate-500">Total Outflows (-)</div>
          <div className="text-xl font-bold text-rose-700 mt-1">{fmt(totalOut)}</div>
        </div>
        <div
          className={`ui-card border-t-3 p-4 ${
            bal >= 0 ? 'border-t-emerald-600' : 'border-t-rose-600'
          }`}
        >
          <div className="text-xs font-semibold text-slate-500">Combined Balance</div>
          <div
            className={`text-xl font-extrabold mt-1 ${
              bal >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {fmt(bal)}
          </div>
        </div>
      </div>

      <div className="ui-card p-5 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
          <div className="w-8 h-8 rounded-lg bg-blue-600/10 text-blue-600 flex items-center justify-center">
            <ArrowLeftRight className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Samiksha Ladies Fashion — All Transactions (View Only)
            </h3>
            <p className="text-xs text-slate-500">
              Unified chronological audit trail across Sales, Purchases, Expenses, and Loans
            </p>
          </div>
        </div>

        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th className="text-left">Date</th>
                <th className="text-left">Particulars</th>
                <th className="text-left">Paid By / Account</th>
                <th className="text-left">Mode</th>
                <th className="text-left">Ref</th>
                <th className="text-right">Inflow (+)</th>
                <th className="text-right">Outflow (-)</th>
                <th className="text-right">Combined Balance</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td className="whitespace-nowrap text-slate-600">{fmtDate(r.date)}</td>
                  <td className="font-medium text-slate-900">{r.desc}</td>
                  <td className="text-slate-600">{r.paidBy}</td>
                  <td>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold">
                      {r.mode}
                    </span>
                  </td>
                  <td className="font-mono-code text-slate-500">{r.ref}</td>
                  <td className="text-right font-semibold text-emerald-700">
                    {r.inAmt ? fmt(r.inAmt) : '-'}
                  </td>
                  <td className="text-right font-semibold text-rose-700">
                    {r.outAmt ? fmt(r.outAmt) : '-'}
                  </td>
                  <td
                    className={`text-right font-extrabold ${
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
