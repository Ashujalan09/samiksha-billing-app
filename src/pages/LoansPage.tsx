import React, { useMemo, useRef, useState } from 'react';
import { Calendar, Edit2, Landmark, PlusCircle, Trash2, Users } from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { fmt, fmtDate } from '../core/formatters';
import {
  buildPartyLedger,
  getEmiScheduleForParty,
  isPartnerPaidBy,
} from '../core/ledger';
import {
  LedgerEntryEditModal,
  type EditableLedgerTarget,
} from '../components/LedgerEntryEditModal';
import type { LoanRecord } from '../types/billing';

export const LoansPage: React.FC = () => {
  const { db, stockTotals, saveLoan, deleteLoan } = useBilling();
  const statementRef = useRef<HTMLDivElement>(null);
  const loanFormRef = useRef<HTMLDivElement>(null);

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
  const [modalTarget, setModalTarget] = useState<EditableLedgerTarget | null>(null);

  const partyLedger = useMemo(() => buildPartyLedger(db), [db]);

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

  const startRepayment = (partyName: string) => {
    setEditingId(undefined);
    setLoanDate(today);
    setLoanType('Loan Repayment');
    setBank(partyName);
    setAmount('');
    setMode('Bank');
    setRef('');
    setNote(`Repayment to ${partyName}`);
    setEmiMonths('');
    setEmiAmount('');
    setEmiStart('');
    setTimeout(() => loanFormRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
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
      {/* Loan & Stock Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 tabular-nums">
        <div className="ui-card border-t-3 border-t-blue-600 p-4">
          <div className="text-xs font-semibold text-slate-500">Total Loan Received</div>
          <div className="text-xl font-extrabold text-slate-900 mt-1">
            {fmt(partyLedger.totalReceived)}
          </div>
        </div>
        <div className="ui-card border-t-3 border-t-emerald-600 p-4">
          <div className="text-xs font-semibold text-slate-500">Total Loan Repaid</div>
          <div className="text-xl font-extrabold text-emerald-700 mt-1">
            {fmt(partyLedger.totalRepaid)}
          </div>
        </div>
        <div className="ui-card border-t-3 border-t-rose-500 p-4">
          <div className="text-xs font-semibold text-slate-500">Loan Balance (To Pay)</div>
          <div className="text-xl font-extrabold text-rose-700 mt-1">
            {fmt(partyLedger.totalBalance)}
          </div>
        </div>
        <div className="ui-card border-t-3 border-t-slate-700 p-4">
          <div className="text-xs font-semibold text-slate-500">Stock — Purchase Cost</div>
          <div className="text-xl font-bold text-slate-900 mt-1">
            {fmt(stockTotals.totalPurchaseValue)}
          </div>
        </div>
        <div className="ui-card border-t-3 border-t-emerald-600 p-4">
          <div className="text-xs font-semibold text-slate-500">Stock — Salable Value</div>
          <div className="text-xl font-bold text-emerald-700 mt-1">
            {fmt(stockTotals.totalSalableValue)}
          </div>
        </div>
      </div>

      {/* Party-wise Loan Balance */}
      <div className="ui-card p-5 space-y-3.5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600/10 text-blue-600 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Loan Balance — Party-wise</h3>
              <p className="text-xs text-slate-500">
                Click any lender row to inspect their complete chronological statement below
              </p>
            </div>
          </div>
        </div>

        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th className="text-left">Party / Lender</th>
                <th className="text-right">Loan Received (+)</th>
                <th className="text-right">Loan Repaid (-)</th>
                <th className="text-right">Balance as on Date</th>
                <th className="text-left">Last Entry</th>
                <th className="text-left">Repay</th>
              </tr>
            </thead>
            <tbody>
              {partyLedger.parties.map((p) => (
                <tr
                  key={p.party}
                  onClick={() => showParty(p.party)}
                  className="cursor-pointer hover:bg-blue-50/50"
                >
                  <td className="font-bold text-slate-900">
                    {p.party}{' '}
                    <span className="ml-1.5 text-[11px] font-medium text-blue-600">
                      View Statement →
                    </span>
                  </td>
                  <td className="text-right font-medium">{fmt(p.gave)}</td>
                  <td className="text-right text-rose-700 font-medium">{fmt(p.returned)}</td>
                  <td className="text-right font-extrabold text-slate-900">{fmt(p.balance)}</td>
                  <td className="text-slate-600">{fmtDate(p.lastDate)}</td>
                  <td className="whitespace-nowrap">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        startRepayment(p.party);
                      }}
                      className="px-2.5 py-1 rounded-md border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold cursor-pointer"
                    >
                      Record Repayment
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Date-wise Loan Statement */}
      <div ref={statementRef} className="ui-card p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
              <Landmark className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Date-wise Loan Statement</h3>
              <p className="text-xs text-slate-500">
                Detailed ledger entries including direct loans, vouchers, and third-party expenses
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <label className="font-semibold text-slate-600">Show for Lender:</label>
            <select
              value={selectedParty}
              onChange={(e) => setSelectedParty(e.target.value)}
              className="ui-input w-auto text-xs font-medium"
            >
              <option value="NONE">-- Select a party above --</option>
              <option value="ALL">All Parties</option>
              {partyLedger.parties.map((p) => (
                <option key={p.party} value={p.party}>
                  {p.party}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th className="text-left">Date</th>
                <th className="text-left">Party</th>
                <th className="text-left">Particulars</th>
                <th className="text-left">Mode</th>
                <th className="text-left">Book</th>
                <th className="text-right">Received (+)</th>
                <th className="text-right">Paid (-)</th>
                <th className="text-right">Party Balance</th>
                <th className="text-left">Action</th>
              </tr>
            </thead>
            <tbody>
              {selectedParty === 'NONE' ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-500">
                    Click on Shriram Finance, Upendra Rana, or Nirmala Shrungare above to view their
                    chronological loan statement.
                  </td>
                </tr>
              ) : (
                statementRows.map((r, i) => (
                  <tr key={i}>
                    <td className="whitespace-nowrap text-slate-600">{fmtDate(r.date)}</td>
                    <td className="font-bold text-slate-900">{r.party}</td>
                    <td className="text-slate-700">{r.desc}</td>
                    <td>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold">
                        {r.mode}
                      </span>
                    </td>
                    <td className="text-slate-600">{r.book}</td>
                    <td className="text-right font-medium text-emerald-700">
                      {r.rec ? fmt(r.rec) : '-'}
                    </td>
                    <td className="text-right font-medium text-rose-700">
                      {r.paid ? fmt(r.paid) : '-'}
                    </td>
                    <td className="text-right font-extrabold text-slate-900">{fmt(r.balance)}</td>
                    <td className="whitespace-nowrap">
                      {r.src === 'loan' && r.srcId ? (
                        <button
                          type="button"
                          onClick={() => {
                            const loan = db.loans.find((l) => l.id === r.srcId);
                            if (loan) startEdit(loan);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-700 text-[11px] font-semibold cursor-pointer"
                        >
                          <Edit2 className="w-3 h-3" /> Edit
                        </button>
                      ) : r.src === 'voucher' && r.srcId ? (
                        <button
                          type="button"
                          onClick={() => {
                            const voucher = db.vouchers.find((v) => v.id === r.srcId);
                            if (voucher) setModalTarget({ kind: 'voucher', record: voucher });
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-700 text-[11px] font-semibold cursor-pointer"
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
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-700 text-[11px] font-semibold cursor-pointer"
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

      {/* Add Loan Entry Form */}
      <div ref={loanFormRef} className="no-print ui-card overflow-hidden">
        <div className="flex items-center gap-2.5 bg-slate-50/80 border-b border-slate-200 px-5 py-3">
          <PlusCircle className="w-4 h-4 text-blue-600" />
          <h3 className="text-sm font-bold text-slate-900">
            {editingId ? 'Edit Loan Entry' : 'Add Loan or EMI Repayment Entry'}
          </h3>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="ui-label">Date *</label>
              <input
                type="date"
                required
                value={loanDate}
                onChange={(e) => setLoanDate(e.target.value)}
                className="ui-input"
              />
            </div>
            <div>
              <label className="ui-label">Transaction Type *</label>
              <select
                value={loanType}
                onChange={(e) =>
                  setLoanType(e.target.value as 'Loan Received' | 'Loan Repayment')
                }
                className="ui-input"
              >
                <option value="Loan Received">Loan Received (+)</option>
                <option value="Loan Repayment">EMI / Repayment (-)</option>
              </select>
            </div>
            <div>
              <label className="ui-label">Lender / Business Partner *</label>
              <input
                type="text"
                required
                list="loan-partner-options"
                placeholder="e.g. Upendra Rana, Nirmala Shrungare, Shriram Finance"
                value={bank}
                onChange={(e) => setBank(e.target.value)}
                className="ui-input"
              />
              <datalist id="loan-partner-options">
                {Array.from(
                  new Set([
                    ...partnerOptions,
                    ...partyLedger.parties.map((p) => p.party),
                  ])
                ).map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="ui-label">Amount (₹) *</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                placeholder="0"
                value={amount}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setAmount(e.target.value)}
                className="ui-input tabular-nums"
              />
            </div>
            <div>
              <label className="ui-label">Payment Mode *</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="ui-input"
              >
                <option value="Bank">Bank (NEFT / Transfer)</option>
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Online">Online</option>
              </select>
            </div>
            <div>
              <label className="ui-label">Loan A/c Reference</label>
              <input
                type="text"
                placeholder="Optional account/loan ref"
                value={ref}
                onChange={(e) => setRef(e.target.value)}
                className="ui-input font-mono-code"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="ui-label">Note</label>
              <input
                type="text"
                placeholder="Optional remarks"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="ui-input"
              />
            </div>
          </div>

          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70">
            <div className="text-xs font-bold text-slate-700 mb-2.5">
              EMI Schedule Configuration (Optional — fill when recording a new EMI loan)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
              <div>
                <label className="ui-label">EMI Months</label>
                <input
                  type="number"
                  min={1}
                  placeholder="0"
                  value={emiMonths}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setEmiMonths(e.target.value)}
                  className="ui-input tabular-nums"
                />
              </div>
              <div>
                <label className="ui-label">EMI Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  placeholder="0"
                  value={emiAmount}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setEmiAmount(e.target.value)}
                  className="ui-input tabular-nums"
                />
              </div>
              <div>
                <label className="ui-label">EMI Start Date</label>
                <input
                  type="date"
                  value={emiStart}
                  onChange={(e) => setEmiStart(e.target.value)}
                  className="ui-input"
                />
              </div>
              <div>
                <label className="ui-label">Interest Rate (Auto)</label>
                <input
                  type="text"
                  readOnly
                  value={flatRate}
                  className="ui-input bg-slate-100 text-slate-600"
                />
              </div>
              <div>
                <label className="ui-label">Total Payable (Auto)</label>
                <input
                  type="text"
                  readOnly
                  value={totalPayable ? fmt(totalPayable) : ''}
                  className="ui-input bg-slate-100 text-slate-600 tabular-nums"
                />
              </div>
              <div>
                <label className="ui-label">Total Interest (Auto)</label>
                <input
                  type="text"
                  readOnly
                  value={totalInterest ? fmt(totalInterest) : ''}
                  className="ui-input bg-slate-100 text-slate-600 tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto justify-center px-4 py-2.5 sm:py-2 rounded-xl sm:rounded-lg bg-[#1A56DB] hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-2xs transition cursor-pointer min-h-[42px] sm:min-h-0"
            >
              {saving ? 'Saving...' : editingId ? 'Update Loan Entry' : 'Save Loan Entry'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="w-full sm:w-auto justify-center px-4 py-2.5 sm:py-2 rounded-xl sm:rounded-lg border border-slate-300 bg-white text-xs font-semibold cursor-pointer min-h-[42px] sm:min-h-0"
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      </div>

      {/* EMI Schedule */}
      <div className="ui-card p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">EMI Schedule (Automatic)</h3>
              <p className="text-xs text-slate-500">
                Tracks monthly installment status against recorded repayments
              </p>
            </div>
          </div>
          <select
            value={emiParty}
            onChange={(e) => setEmiParty(e.target.value)}
            className="ui-input w-auto text-xs font-medium"
          >
            <option value="">-- Select Lender --</option>
            {emiParties.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        {emiSchedule ? (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 text-slate-700 tabular-nums">
              <span>
                <strong>Lender:</strong> {emiParty}
              </span>
              <span>
                <strong>Principal:</strong> {fmt(emiSchedule.principal)}
              </span>
              <span>
                <strong>Installment:</strong> {fmt(emiSchedule.emiAmt)} × {emiSchedule.months} mos
              </span>
              <span>
                <strong>Flat Rate:</strong> {emiSchedule.rate.toFixed(2)}% / yr
              </span>
              <span className="text-emerald-700 font-semibold">
                <strong>Paid:</strong> {fmt(emiSchedule.paidTotal)}
              </span>
              <span className="text-rose-700 font-semibold">
                <strong>Pending:</strong> {fmt(emiSchedule.pendingLoan)}
              </span>
            </div>
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th className="text-left">EMI No</th>
                    <th className="text-left">Due Date</th>
                    <th className="text-right">EMI Amount</th>
                    <th className="text-right">Paid Amount</th>
                    <th className="text-left">Paid Date</th>
                    <th className="text-left">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {emiSchedule.rows.map((r) => (
                    <tr key={r.no}>
                      <td className="font-mono-code font-semibold">#{r.no}</td>
                      <td>{fmtDate(r.due)}</td>
                      <td className="text-right font-medium">{fmt(r.emi)}</td>
                      <td className="text-right font-semibold text-emerald-700">
                        {r.paid ? fmt(r.paid) : '-'}
                      </td>
                      <td>{r.paidDate ? fmtDate(r.paidDate) : '-'}</td>
                      <td>
                        {r.paid ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                            Paid
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
                            Pending
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500 py-2">
            Select a lender (such as Shriram Finance) above to inspect its monthly EMI schedule.
          </p>
        )}
      </div>

      {/* Loan List (Editable) */}
      <div className="ui-card p-5 space-y-3.5">
        <div className="border-b border-slate-100 pb-3">
          <h3 className="text-base font-bold text-slate-900">
            Direct Loan Entries (Edit / Delete)
          </h3>
          <p className="text-xs text-slate-500">
            Direct loan disbursements and repayments recorded on this page
          </p>
        </div>

        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th className="text-left">Date</th>
                <th className="text-left">Type</th>
                <th className="text-left">Bank / Lender</th>
                <th className="text-left">Mode</th>
                <th className="text-left">Ref</th>
                <th className="text-left">Note</th>
                <th className="text-right">Inflow (+)</th>
                <th className="text-right">Outflow (-)</th>
                <th className="text-left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {db.loans.map((l, idx) => {
                const isRec = l.type === 'Loan Received';
                return (
                  <tr key={l.id || idx}>
                    <td className="whitespace-nowrap text-slate-600">{fmtDate(l.date)}</td>
                    <td className="font-bold text-slate-900">{l.type}</td>
                    <td className="font-medium text-slate-800">{l.bank}</td>
                    <td>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold">
                        {l.mode}
                      </span>
                    </td>
                    <td className="font-mono-code text-slate-500">{l.ref || '-'}</td>
                    <td className="text-slate-600">{l.note || '-'}</td>
                    <td className="text-right font-semibold text-emerald-700">
                      {isRec ? fmt(l.amount) : '-'}
                    </td>
                    <td className="text-right font-semibold text-rose-700">
                      {!isRec ? fmt(l.amount) : '-'}
                    </td>
                    <td className="whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => startEdit(l)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-700 font-semibold cursor-pointer"
                      >
                        <Edit2 className="w-3 h-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm('Delete this loan entry?')) void deleteLoan(l, idx);
                        }}
                        className="inline-flex items-center gap-1 p-1.5 rounded-md border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-700 font-semibold cursor-pointer"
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
