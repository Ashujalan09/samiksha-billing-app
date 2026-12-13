import React, { useState } from 'react';
import { Edit2, X } from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import type { ExpenseRecord, LoanRecord, VoucherRecord } from '../types/billing';

export type EditableLedgerTarget =
  | { kind: 'loan'; record: LoanRecord }
  | { kind: 'expense'; record: ExpenseRecord }
  | { kind: 'voucher'; record: VoucherRecord };

interface LedgerEntryEditModalProps {
  target: EditableLedgerTarget | null;
  partnerOptions: string[];
  onClose: () => void;
}

export const LedgerEntryEditModal: React.FC<LedgerEntryEditModalProps> = ({
  target,
  partnerOptions,
  onClose,
}) => {
  const { saveLoan, saveExpense, saveVoucher, notify } = useBilling();
  const [saving, setSaving] = useState(false);

  const [loanForm, setLoanForm] = useState<LoanRecord | null>(() =>
    target?.kind === 'loan' ? { ...target.record } : null
  );
  const [expenseForm, setExpenseForm] = useState<ExpenseRecord | null>(() =>
    target?.kind === 'expense' ? { ...target.record } : null
  );
  const [voucherForm, setVoucherForm] = useState<VoucherRecord | null>(() =>
    target?.kind === 'voucher' ? { ...target.record } : null
  );

  if (!target) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (target.kind === 'loan' && loanForm) {
        if (!loanForm.bank.trim() || Number(loanForm.amount) <= 0) return;
        await saveLoan({ ...loanForm, bank: loanForm.bank.trim() });
        notify('Loan entry updated!', 'success');
      } else if (target.kind === 'expense' && expenseForm) {
        if (!expenseForm.paidTo.trim() || Number(expenseForm.amount) <= 0) return;
        await saveExpense({
          ...expenseForm,
          paidTo: expenseForm.paidTo.trim(),
          paidBy: expenseForm.paidBy.trim(),
        });
        notify('Expense entry updated!', 'success');
      } else if (target.kind === 'voucher' && voucherForm) {
        if (!voucherForm.party.trim() || Number(voucherForm.amount) <= 0) return;
        await saveVoucher({
          ...voucherForm,
          party: voucherForm.party.trim(),
          paidBy: voucherForm.paidBy?.trim() || '',
        });
        notify('Voucher updated!', 'success');
      }
      onClose();
    } catch (err: any) {
      notify('Failed to update entry: ' + (err?.message || err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const title =
    target.kind === 'loan'
      ? 'Edit Loan Entry'
      : target.kind === 'expense'
      ? 'Edit Expense Entry'
      : 'Edit Voucher Entry';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-lg w-full p-5 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-600/10 text-blue-600 flex items-center justify-center">
              <Edit2 className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-slate-900">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {target.kind === 'loan' && loanForm && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="ui-label">Date</label>
                <input
                  type="date"
                  required
                  value={loanForm.date}
                  onChange={(e) => setLoanForm({ ...loanForm, date: e.target.value })}
                  className="ui-input"
                />
              </div>
              <div>
                <label className="ui-label">Type</label>
                <select
                  value={loanForm.type}
                  onChange={(e) =>
                    setLoanForm({
                      ...loanForm,
                      type: e.target.value as 'Loan Received' | 'Loan Repayment',
                    })
                  }
                  className="ui-input"
                >
                  <option value="Loan Received">Loan Received (+)</option>
                  <option value="Loan Repayment">EMI / Repayment (-)</option>
                </select>
              </div>
              <div>
                <label className="ui-label">Lender / Party</label>
                <input
                  type="text"
                  required
                  value={loanForm.bank}
                  onChange={(e) => setLoanForm({ ...loanForm, bank: e.target.value })}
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
                  value={loanForm.amount}
                  onChange={(e) => setLoanForm({ ...loanForm, amount: Number(e.target.value) })}
                  className="ui-input tabular-nums"
                />
              </div>
              <div>
                <label className="ui-label">Mode</label>
                <select
                  value={loanForm.mode}
                  onChange={(e) => setLoanForm({ ...loanForm, mode: e.target.value })}
                  className="ui-input"
                >
                  <option value="Bank">Bank</option>
                  <option value="UPI">UPI</option>
                  <option value="Cash">Cash</option>
                  <option value="Card">Card</option>
                </select>
              </div>
              <div>
                <label className="ui-label">Ref</label>
                <input
                  type="text"
                  value={loanForm.ref}
                  onChange={(e) => setLoanForm({ ...loanForm, ref: e.target.value })}
                  className="ui-input font-mono-code"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="ui-label">Note</label>
                <input
                  type="text"
                  value={loanForm.note}
                  onChange={(e) => setLoanForm({ ...loanForm, note: e.target.value })}
                  className="ui-input"
                />
              </div>
            </div>
          )}

          {target.kind === 'expense' && expenseForm && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="ui-label">Date</label>
                <input
                  type="date"
                  required
                  value={expenseForm.date}
                  onChange={(e) => setExpenseForm({ ...expenseForm, date: e.target.value })}
                  className="ui-input"
                />
              </div>
              <div>
                <label className="ui-label">Category</label>
                <input
                  type="text"
                  value={expenseForm.category}
                  onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                  className="ui-input"
                />
              </div>
              <div>
                <label className="ui-label">Paid To</label>
                <input
                  type="text"
                  required
                  value={expenseForm.paidTo}
                  onChange={(e) => setExpenseForm({ ...expenseForm, paidTo: e.target.value })}
                  className="ui-input"
                />
              </div>
              <div>
                <label className="ui-label">Paid By</label>
                <input
                  type="text"
                  list="ledger-edit-paid-by"
                  value={expenseForm.paidBy}
                  onChange={(e) => setExpenseForm({ ...expenseForm, paidBy: e.target.value })}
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
                  value={expenseForm.amount}
                  onChange={(e) =>
                    setExpenseForm({ ...expenseForm, amount: Number(e.target.value) })
                  }
                  className="ui-input tabular-nums"
                />
              </div>
              <div>
                <label className="ui-label">Mode</label>
                <select
                  value={expenseForm.mode}
                  onChange={(e) => setExpenseForm({ ...expenseForm, mode: e.target.value })}
                  className="ui-input"
                >
                  <option value="Cash">Cash</option>
                  <option value="Bank">Bank</option>
                  <option value="UPI">UPI</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="ui-label">Description</label>
                <input
                  type="text"
                  value={expenseForm.desc}
                  onChange={(e) => setExpenseForm({ ...expenseForm, desc: e.target.value })}
                  className="ui-input"
                />
              </div>
            </div>
          )}

          {target.kind === 'voucher' && voucherForm && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="ui-label">Date</label>
                <input
                  type="date"
                  required
                  value={voucherForm.date}
                  onChange={(e) => setVoucherForm({ ...voucherForm, date: e.target.value })}
                  className="ui-input"
                />
              </div>
              <div>
                <label className="ui-label">Voucher Type</label>
                <select
                  value={voucherForm.type}
                  onChange={(e) =>
                    setVoucherForm({
                      ...voucherForm,
                      type: e.target.value as 'Received Voucher' | 'Paid Voucher',
                    })
                  }
                  className="ui-input"
                >
                  <option value="Received Voucher">Received Voucher</option>
                  <option value="Paid Voucher">Paid Voucher</option>
                </select>
              </div>
              <div>
                <label className="ui-label">Party Name</label>
                <input
                  type="text"
                  required
                  value={voucherForm.party}
                  onChange={(e) => setVoucherForm({ ...voucherForm, party: e.target.value })}
                  className="ui-input"
                />
              </div>
              <div>
                <label className="ui-label">Category</label>
                <input
                  type="text"
                  value={voucherForm.category}
                  onChange={(e) => setVoucherForm({ ...voucherForm, category: e.target.value })}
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
                  value={voucherForm.amount}
                  onChange={(e) =>
                    setVoucherForm({ ...voucherForm, amount: Number(e.target.value) })
                  }
                  className="ui-input tabular-nums"
                />
              </div>
              <div>
                <label className="ui-label">Mode</label>
                <select
                  value={voucherForm.mode}
                  onChange={(e) => setVoucherForm({ ...voucherForm, mode: e.target.value })}
                  className="ui-input"
                >
                  <option value="Cash">Cash</option>
                  <option value="Bank">Bank</option>
                </select>
              </div>
              {voucherForm.mode === 'Cash' && (
                <div>
                  <label className="ui-label">Paid By (for Partner Loan)</label>
                  <input
                    type="text"
                    list="ledger-edit-paid-by"
                    placeholder="Samiksha (Cash Box) or Upendra / Nirmala"
                    value={voucherForm.paidBy || ''}
                    onChange={(e) => setVoucherForm({ ...voucherForm, paidBy: e.target.value })}
                    className="ui-input"
                  />
                </div>
              )}
              <div>
                <label className="ui-label">Ref</label>
                <input
                  type="text"
                  value={voucherForm.ref}
                  onChange={(e) => setVoucherForm({ ...voucherForm, ref: e.target.value })}
                  className="ui-input font-mono-code"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="ui-label">Narration / Note</label>
                <input
                  type="text"
                  value={voucherForm.note}
                  onChange={(e) => setVoucherForm({ ...voucherForm, note: e.target.value })}
                  className="ui-input"
                />
              </div>
            </div>
          )}

          <datalist id="ledger-edit-paid-by">
            <option value="Samiksha Ladies Fashion" />
            {partnerOptions.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm font-semibold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#1A56DB] hover:bg-blue-700 text-white text-xs sm:text-sm font-bold cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
