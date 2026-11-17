import React, { useMemo, useRef, useState } from 'react';
import { Edit2, Trash2 } from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { fmt, fmtDate } from '../core/formatters';
import {
  buildPartyLedger,
  getEmiScheduleForParty,
} from '../core/ledger';
import type { LoanRecord } from '../types/billing';

export const LoansPage: React.FC = () => {
  const { db, stockTotals, saveLoan, deleteLoan } = useBilling();
  const statementRef = useRef<HTMLDivElement>(null);

  const today = new Date().toISOString().split('T')[0];
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [loanDate, setLoanDate] = useState(today);
  const [loanType, setLoanType] = useState<'Loan Received' | 'Loan Repayment'>('Loan Received');
  const [bank, setBank] = useState('');
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState('Bank');
  const [ref, setRef] = useState('');
  const [note, setNote] = useState('');
  const [emiMonths, setEmiMonths] = useState('');
  const [emiAmount, setEmiAmount] = useState('');
  const [emiStart, setEmiStart] = useState('');
  const [saving, setSaving] = useState(false);

  const [selectedParty, setSelectedParty] = useState<string>('NONE');
  const [emiParty, setEmiParty] = useState<string>('');

  const partyLedger = useMemo(() => buildPartyLedger(db), [db]);

  const emiParties = useMemo(() => {
    const set = new Set<string>();
    db.loans.forEach((l) => l.bank && set.add(l.bank.trim()));
    db.vouchers.forEach((v) => v.party && set.add(v.party.trim()));
    db.expenses.forEach((e) => {
      if (
        (e.category || '').toLowerCase() === 'bank loan' ||
        (e.desc || '').toLowerCase().includes('emi')
      ) {
        if (e.paidTo) set.add(e.paidTo.trim());
      }
    });
    return Array.from(set);
  }, [db]);

  const emiSchedule = useMemo(
    () => (emiParty ? getEmiScheduleForParty(emiParty, db.loans, db.vouchers, db.expenses) : null),
    [emiParty, db.loans, db.vouchers, db.expenses]
  );

  // Live EMI calculator values
  const pNum = Number(amount || 0);
  const mNum = Number(emiMonths || 0);
  const eNum = Number(emiAmount || 0);
  const totalPayable = pNum > 0 && mNum > 0 && eNum > 0 ? eNum * mNum : 0;
  const totalInterest = totalPayable > 0 ? totalPayable - pNum : 0;
  const flatRate =
    totalPayable > 0 ? ((totalInterest / pNum) * (12 / mNum) * 100).toFixed(2) + '% / yr' : '';

  const resetForm = () => {
    setEditingId(undefined);
    setLoanDate(today);
    setLoanType('Loan Received');
    setBank('');
    setAmount('');
    setMode('Bank');
    setRef('');
    setNote('');
    setEmiMonths('');
    setEmiAmount('');
    setEmiStart('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount || 0);
    if (!loanDate || !bank.trim() || amt <= 0) return;
    setSaving(true);
    try {
      await saveLoan({
        id: editingId,
        date: loanDate,
        type: loanType,
        bank: bank.trim(),
        amount: amt,
        mode,
        ref: ref.trim(),
        note: note.trim(),
        emiMonths: Number(emiMonths || 0),
        emiAmount: Number(emiAmount || 0),
        emiStart: emiStart || undefined,
      });
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (l: LoanRecord) => {
    setEditingId(l.id);
    setLoanDate(l.date);
    setLoanType(l.type);
    setBank(l.bank);
    setAmount(String(l.amount));
    setMode(l.mode);
    setRef(l.ref);
    setNote(l.note);
    setEmiMonths(l.emiMonths ? String(l.emiMonths) : '');
    setEmiAmount(l.emiAmount ? String(l.emiAmount) : '');
    setEmiStart(l.emiStart || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const showParty = (partyName: string) => {
    setSelectedParty(partyName);
    setTimeout(() => statementRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  };

  const statementRows = useMemo(() => {
    if (selectedParty === 'NONE') return [];
    const filtered = partyLedger.entries.filter(
      (e) => selectedParty === 'ALL' || e.party === selectedParty
    );
    filtered.sort((a, b) => {
      if (a.party !== b.party) return a.party.localeCompare(b.party);
      return String(a.date).localeCompare(String(b.date));
    });
    const balMap: Record<string, number> = {};
    return filtered.map((e) => {
      balMap[e.party] = (balMap[e.party] || 0) + e.rec - e.paid;
      return { ...e, balance: balMap[e.party] };
    });
  }, [partyLedger.entries, selectedParty]);

  return (
    <div className="space-y-5">
      {/* Loan KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white rounded-xl p-4 border border-slate-200 border-l-4 border-l-blue-600">
          <div className="text-xs font-semibold text-slate-500">Total Loan Received</div>
          <div className="text-xl font-extrabold">{fmt(partyLedger.totalReceived)}</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-slate-200 border-l-4 border-l-emerald-600">
          <div className="text-xs font-semibold text-slate-500">
            Total Loan Repaid (EMI Paid as on Date)
          </div>
          <div className="text-xl font-extrabold text-emerald-700">
            {fmt(partyLedger.totalRepaid)}
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-slate-200 border-l-4 border-l-rose-500">
          <div className="text-xs font-semibold text-slate-500">Loan Balance (To Pay)</div>
          <div className="text-xl font-extrabold text-rose-700">
            {fmt(partyLedger.totalBalance)}
          </div>
        </div>
      </div>

      {/* Stock Totals Box on Loan Page */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="bg-white rounded-xl p-4 border border-slate-200 border-l-4 border-l-slate-700">
          <div className="text-xs font-semibold text-slate-500">
            Stock in Hand — Purchase Value
          </div>
          <div className="text-xl font-bold">{fmt(stockTotals.totalPurchaseValue)}</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-slate-200 border-l-4 border-l-emerald-600">
          <div className="text-xs font-semibold text-slate-500">
            Stock in Hand — Best Salable Value
          </div>
          <div className="text-xl font-bold text-emerald-700">
            {fmt(stockTotals.totalSalableValue)}
          </div>
        </div>
      </div>

      {/* Party-wise Loan Balance */}
      <div className="bg-white rounded-xl p-5 border-2 border-slate-900 shadow-xs space-y-2">
        <h3 className="text-base font-bold text-slate-900">👥 Loan Balance — Party-wise</h3>
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-xs">
            <thead className="bg-[#F8FAFC] text-slate-600">
              <tr>
                <th className="p-2.5 text-left">Party</th>
                <th className="p-2.5 text-right">Loan Received (+)</th>
                <th className="p-2.5 text-right">Loan Repaid (-)</th>
                <th className="p-2.5 text-right">Balance as on Date</th>
                <th className="p-2.5 text-left">Last Entry</th>
              </tr>
            </thead>
            <tbody>
              {partyLedger.parties.map((p) => (
                <tr
                  key={p.party}
                  onClick={() => showParty(p.party)}
                  className="border-t border-slate-100 hover:bg-amber-50 cursor-pointer"
                >
                  <td className="p-2.5 font-bold">
                    {p.party} <span className="text-slate-400 font-normal">(click)</span>
                  </td>
                  <td className="p-2.5 text-right">{fmt(p.gave)}</td>
                  <td className="p-2.5 text-right text-rose-700">{fmt(p.returned)}</td>
                  <td className="p-2.5 text-right font-extrabold">{fmt(p.balance)}</td>
                  <td className="p-2.5">{fmtDate(p.lastDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Date-wise Loan Statement */}
      <div ref={statementRef} className="bg-white rounded-xl p-5 border-2 border-slate-900 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-slate-900">📒 Date-wise Loan Statement</h3>
          <div className="flex items-center gap-2 text-xs">
            <label className="font-bold">Show for Lender:</label>
            <select
              value={selectedParty}
              onChange={(e) => setSelectedParty(e.target.value)}
              className="px-3 py-1.5 border border-slate-300 rounded-lg"
            >
              <option value="NONE">-- Click a party above / select --</option>
              <option value="ALL">All Parties</option>
              {partyLedger.parties.map((p) => (
                <option key={p.party} value={p.party}>
                  {p.party}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-xs">
            <thead className="bg-[#F8FAFC] text-slate-600">
              <tr>
                <th className="p-2.5 text-left">Date</th>
                <th className="p-2.5 text-left">Party</th>
                <th className="p-2.5 text-left">Particulars</th>
                <th className="p-2.5 text-left">Mode</th>
                <th className="p-2.5 text-left">Book</th>
                <th className="p-2.5 text-right">Received (+)</th>
                <th className="p-2.5 text-right">Paid (-)</th>
                <th className="p-2.5 text-right">Party Balance</th>
              </tr>
            </thead>
            <tbody>
              {selectedParty === 'NONE' ? (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-slate-500">
                    Click on Shriram Finance / Upendra Rana / Nirmala Shrungare above to see their
                    entries here.
                  </td>
                </tr>
              ) : (
                statementRows.map((r, i) => (
                  <tr key={i} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="p-2.5 whitespace-nowrap">{fmtDate(r.date)}</td>
                    <td className="p-2.5 font-bold">{r.party}</td>
                    <td className="p-2.5">{r.desc}</td>
                    <td className="p-2.5">{r.mode}</td>
                    <td className="p-2.5">{r.book}</td>
                    <td className="p-2.5 text-right">{r.rec ? fmt(r.rec) : '-'}</td>
                    <td className="p-2.5 text-right text-rose-700">
                      {r.paid ? fmt(r.paid) : '-'}
                    </td>
                    <td className="p-2.5 text-right font-extrabold">{fmt(r.balance)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Loan Entry Form */}
      <div className="no-print bg-white rounded-xl p-5 border-2 border-slate-900 shadow-xs">
        <h3 className="text-base font-bold text-slate-900 mb-3">
          {editingId ? '✏️ Edit Loan Entry' : '➕ Add Loan Entry'}
        </h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Date *</label>
              <input
                type="date"
                required
                value={loanDate}
                onChange={(e) => setLoanDate(e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                What happened? *
              </label>
              <select
                value={loanType}
                onChange={(e) =>
                  setLoanType(e.target.value as 'Loan Received' | 'Loan Repayment')
                }
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
              >
                <option value="Loan Received">Loan Received (+)</option>
                <option value="Loan Repayment">EMI / Repayment (-)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Lender Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Shriram Finance, HDFC"
                value={bank}
                onChange={(e) => setBank(e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Amount ₹ *</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Mode *</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
              >
                <option value="Bank">Bank (NEFT / Transfer)</option>
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Online">Online</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Loan A/c Ref
              </label>
              <input
                type="text"
                value={ref}
                onChange={(e) => setRef(e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Note</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="border border-dashed border-slate-400 rounded-lg p-3 bg-slate-50">
            <div className="text-xs font-bold text-slate-700 mb-2">
              EMI Details (Optional — fill for new EMI loan)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
              <div>
                <label className="block font-semibold mb-1">EMI Months</label>
                <input
                  type="number"
                  min={1}
                  value={emiMonths}
                  onChange={(e) => setEmiMonths(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">EMI Amount ₹</label>
                <input
                  type="number"
                  step="0.01"
                  value={emiAmount}
                  onChange={(e) => setEmiAmount(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">EMI Start Date</label>
                <input
                  type="date"
                  value={emiStart}
                  onChange={(e) => setEmiStart(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Interest Rate (Auto)</label>
                <input
                  type="text"
                  readOnly
                  value={flatRate}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded bg-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Total Payable (Auto)</label>
                <input
                  type="text"
                  readOnly
                  value={totalPayable ? fmt(totalPayable) : ''}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded bg-slate-100"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Total Interest (Auto)</label>
                <input
                  type="text"
                  readOnly
                  value={totalInterest ? fmt(totalInterest) : ''}
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded bg-slate-100"
                />
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer"
            >
              {saving ? 'Saving...' : editingId ? 'Update Loan Entry' : '💾 Save Loan Entry'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      </div>

      {/* EMI Schedule */}
      <div className="bg-white rounded-xl p-5 border-2 border-slate-900 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-slate-900">📅 EMI Schedule (Automatic)</h3>
          <select
            value={emiParty}
            onChange={(e) => setEmiParty(e.target.value)}
            className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
          >
            <option value="">-- Select Party --</option>
            {emiParties.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        {emiSchedule ? (
          <div className="space-y-2">
            <p className="text-xs text-slate-700">
              <strong>{emiParty}</strong> | Principal: {fmt(emiSchedule.principal)} | EMI:{' '}
              {fmt(emiSchedule.emiAmt)} × {emiSchedule.months} months | Rate:{' '}
              {emiSchedule.rate.toFixed(2)}% / yr | Paid: {fmt(emiSchedule.paidTotal)} | Pending:{' '}
              {fmt(emiSchedule.pendingLoan)}
            </p>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="p-2 text-left">EMI No</th>
                    <th className="p-2 text-left">Due Date</th>
                    <th className="p-2 text-right">EMI Amount</th>
                    <th className="p-2 text-right">Paid</th>
                    <th className="p-2 text-left">Paid Date</th>
                    <th className="p-2 text-left">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {emiSchedule.rows.map((r) => (
                    <tr key={r.no} className="border-t border-slate-100">
                      <td className="p-2">{r.no}</td>
                      <td className="p-2">{fmtDate(r.due)}</td>
                      <td className="p-2 text-right">{fmt(r.emi)}</td>
                      <td className="p-2 text-right">{r.paid ? fmt(r.paid) : '-'}</td>
                      <td className="p-2">{r.paidDate ? fmtDate(r.paidDate) : '-'}</td>
                      <td className="p-2 font-semibold">
                        {r.paid ? (
                          <span className="text-emerald-700">Paid</span>
                        ) : (
                          <span className="text-amber-700">Pending</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            Select a party (e.g., Shriram Finance) to view its EMI schedule.
          </p>
        )}
      </div>

      {/* Loan List (Editable) */}
      <div className="bg-white rounded-xl p-5 shadow-xs border border-slate-200 space-y-3">
        <h3 className="text-base font-bold text-slate-900">
          📋 Loan List (Loan Page Entries — Edit / Delete here)
        </h3>
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-xs">
            <thead className="bg-[#F8FAFC] text-slate-600">
              <tr>
                <th className="p-2.5 text-left">Date</th>
                <th className="p-2.5 text-left">Type</th>
                <th className="p-2.5 text-left">Bank / From</th>
                <th className="p-2.5 text-left">Mode</th>
                <th className="p-2.5 text-left">Ref</th>
                <th className="p-2.5 text-left">Note</th>
                <th className="p-2.5 text-right">Inflow (+)</th>
                <th className="p-2.5 text-right">Outflow (-)</th>
                <th className="p-2.5 text-left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {db.loans.map((l, idx) => {
                const isRec = l.type === 'Loan Received';
                return (
                  <tr key={l.id || idx} className="border-t border-slate-100">
                    <td className="p-2.5">{fmtDate(l.date)}</td>
                    <td className="p-2.5 font-bold">{l.type}</td>
                    <td className="p-2.5">{l.bank}</td>
                    <td className="p-2.5">{l.mode}</td>
                    <td className="p-2.5">{l.ref || '-'}</td>
                    <td className="p-2.5">{l.note || '-'}</td>
                    <td className="p-2.5 text-right">{isRec ? fmt(l.amount) : '-'}</td>
                    <td className="p-2.5 text-right text-rose-700">
                      {!isRec ? fmt(l.amount) : '-'}
                    </td>
                    <td className="p-2.5 space-x-1">
                      <button
                        type="button"
                        onClick={() => startEdit(l)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-blue-200 bg-blue-50 text-blue-700 font-semibold cursor-pointer"
                      >
                        <Edit2 className="w-3 h-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm('Delete this loan entry?')) void deleteLoan(l, idx);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-200 bg-rose-50 text-rose-700 font-semibold cursor-pointer"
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
