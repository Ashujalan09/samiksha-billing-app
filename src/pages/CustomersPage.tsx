import React, { useMemo, useState } from 'react';
import {
  Edit2,
  History,
  MessageCircle,
  Phone,
  Plus,
  Receipt,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { fmt, fmtDate } from '../core/formatters';
import { getSaleNetAmount, getSalePendingAmount } from '../core/ledger';
import type { CustomerProfile, SaleRecord, TabId } from '../types/billing';

interface MergedCustomerRow {
  key: string;
  profile?: CustomerProfile;
  name: string;
  mobile: string;
  city: string;
  address: string;
  tag: string;
  notes: string;
  billCount: number;
  totalSpend: number;
  totalPaid: number;
  pendingDue: number;
  lastVisit: string;
  sales: SaleRecord[];
}

const normalizeDigits = (val?: string) => String(val || '').replace(/\D/g, '').slice(-10);

export const CustomersPage: React.FC<{ onNavigate?: (tab: TabId) => void }> = ({ onNavigate }) => {
  const { db, saveCustomer, deleteCustomer, setDraftSalePrefill, setInvoiceToPrint, notify } =
    useBilling();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'dues' | 'repeat'>('all');
  const [editingCustomer, setEditingCustomer] = useState<CustomerProfile | null>(null);
  const [historyTarget, setHistoryTarget] = useState<MergedCustomerRow | null>(null);
  const [saving, setSaving] = useState(false);

  const customersList = useMemo<MergedCustomerRow[]>(() => {
    const map = new Map<string, MergedCustomerRow>();

    const getKey = (name: string, mobile: string) => {
      const mob = normalizeDigits(mobile);
      if (mob.length === 10) return `mob:${mob}`;
      return `name:${name.trim().toLowerCase()}`;
    };

    // 1. Seed stored profiles first
    for (const c of db.customers || []) {
      const name = (c.name || '').trim();
      if (!name) continue;
      const key = getKey(name, c.mobile || '');
      map.set(key, {
        key,
        profile: c,
        name,
        mobile: c.mobile || '',
        city: c.city || '',
        address: c.address || '',
        tag: c.tag || '',
        notes: c.notes || '',
        billCount: 0,
        totalSpend: 0,
        totalPaid: 0,
        pendingDue: 0,
        lastVisit: '',
        sales: [],
      });
    }

    // 2. Aggregate all sales into matching customers (or auto-discover new ones)
    for (const s of db.sales || []) {
      const rawName = (s.customer || '').trim();
      const rawMob = (s.mobile || '').trim() === '-' ? '' : (s.mobile || '').trim();
      if (!rawName && !rawMob) continue;

      const displayName = rawName || `Customer (${rawMob})`;
      const mobKey = normalizeDigits(rawMob).length === 10 ? `mob:${normalizeDigits(rawMob)}` : '';
      const nameKey = `name:${displayName.toLowerCase()}`;

      let entry = (mobKey && map.get(mobKey)) || map.get(nameKey);
      if (!entry && mobKey) {
        // Also check if an existing profile with same name had no mobile yet
        const sameNameNoMob = map.get(nameKey);
        if (sameNameNoMob && !normalizeDigits(sameNameNoMob.mobile)) {
          entry = sameNameNoMob;
          entry.mobile = rawMob;
        }
      }

      if (!entry) {
        const key = mobKey || nameKey;
        entry = {
          key,
          name: displayName,
          mobile: rawMob,
          city: '',
          address: '',
          tag: '',
          notes: '',
          billCount: 0,
          totalSpend: 0,
          totalPaid: 0,
          pendingDue: 0,
          lastVisit: '',
          sales: [],
        };
        map.set(key, entry);
      }

      const net = getSaleNetAmount(s);
      const due = getSalePendingAmount(s);
      entry.billCount += 1;
      entry.totalSpend += net;
      entry.totalPaid += Number(s.received || 0);
      entry.pendingDue += due;
      if (s.date && (!entry.lastVisit || s.date > entry.lastVisit)) {
        entry.lastVisit = s.date;
      }
      entry.sales.push(s);
    }

    return Array.from(map.values()).sort((a, b) => b.totalSpend - a.totalSpend);
  }, [db.customers, db.sales]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return customersList.filter((c) => {
      if (filter === 'dues' && c.pendingDue <= 0.01) return false;
      if (filter === 'repeat' && c.billCount < 2) return false;
      if (!q) return true;
      return `${c.name} ${c.mobile} ${c.city} ${c.tag}`.toLowerCase().includes(q);
    });
  }, [customersList, filter, search]);

  const totals = useMemo(() => {
    return {
      totalCount: customersList.length,
      duesCount: customersList.filter((c) => c.pendingDue > 0.01).length,
      repeatCount: customersList.filter((c) => c.billCount >= 2).length,
      totalSales: customersList.reduce((sum, c) => sum + c.totalSpend, 0),
    };
  }, [customersList]);

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCustomer || !editingCustomer.name.trim()) return;
    setSaving(true);
    try {
      await saveCustomer(editingCustomer);
      notify(editingCustomer.id ? 'Customer updated!' : 'Customer added to directory!', 'success');
      setEditingCustomer(null);
    } catch (err: any) {
      notify('Failed to save customer: ' + (err?.message || err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleNewBillForCustomer = (c: MergedCustomerRow) => {
    setDraftSalePrefill({ customer: c.name, mobile: c.mobile });
    onNavigate?.('sales');
  };

  const handleWhatsAppCustomer = (c: MergedCustomerRow) => {
    const raw = normalizeDigits(c.mobile);
    if (raw.length < 10) {
      notify('Add a 10-digit mobile number for this customer first.', 'info');
      return;
    }
    const msg =
      c.pendingDue > 0.01
        ? `Hello ${c.name}, greetings from ${db.shopProps.shopName}. Your pending balance is Rs. ${c.pendingDue.toFixed(2)}. Thank you!`
        : `Hello ${c.name}, thank you for shopping at ${db.shopProps.shopName}!`;
    window.open(`https://wa.me/91${raw}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 tabular-nums">
        <div className="ui-card border-t-3 border-t-blue-600 p-4">
          <div className="text-xs font-semibold text-slate-500">Total Customers</div>
          <div className="text-xl font-extrabold text-slate-900 mt-1">{totals.totalCount}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Auto-synced with Sales Bills</div>
        </div>
        <div className="ui-card border-t-3 border-t-rose-500 p-4">
          <div className="text-xs font-semibold text-slate-500">Customers with Dues</div>
          <div className="text-xl font-extrabold text-rose-700 mt-1">{totals.duesCount}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Active credit balances</div>
        </div>
        <div className="ui-card border-t-3 border-t-amber-500 p-4">
          <div className="text-xs font-semibold text-slate-500">Repeat Customers</div>
          <div className="text-xl font-extrabold text-amber-800 mt-1">{totals.repeatCount}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">2 or more retail bills</div>
        </div>
        <div className="ui-card border-t-3 border-t-emerald-600 p-4">
          <div className="text-xs font-semibold text-slate-500">Directory Sales Value</div>
          <div className="text-xl font-extrabold text-emerald-700 mt-1">{fmt(totals.totalSales)}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Lifetime billed spend</div>
        </div>
      </div>

      {/* Directory List */}
      <div className="ui-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600/10 text-blue-600 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Customer Directory</h3>
              <p className="text-xs text-slate-500">
                Select any customer in Sales &amp; Billing to auto-fill their mobile number
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              setEditingCustomer({
                name: '',
                mobile: '',
                city: '',
                address: '',
                tag: '',
                notes: '',
              })
            }
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1A56DB] hover:bg-blue-700 text-white text-xs font-bold shadow-2xs cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" /> Add Customer
          </button>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by name, mobile, city, or tag..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="ui-input pl-9"
            />
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'dues', label: 'Pending Dues' },
                { id: 'repeat', label: 'Repeat (2+)' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer transition ${
                  filter === f.id
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th className="text-left">Customer</th>
                <th className="text-left">Mobile</th>
                <th className="text-left">City / Area</th>
                <th className="text-center">Bills</th>
                <th className="text-right">Total Spend</th>
                <th className="text-right">Pending Due</th>
                <th className="text-left">Last Visit</th>
                <th className="text-left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-500">
                    No customers match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.key}>
                    <td>
                      <div className="font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                        <span>{c.name}</span>
                        {c.billCount >= 2 && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                            Repeat
                          </span>
                        )}
                        {c.tag && (
                          <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold">
                            {c.tag}
                          </span>
                        )}
                      </div>
                      {c.notes && <div className="text-[11px] text-slate-500 mt-0.5">{c.notes}</div>}
                    </td>
                    <td className="whitespace-nowrap font-mono-code text-slate-700">
                      {c.mobile ? (
                        <div className="inline-flex items-center gap-1.5">
                          <span>{c.mobile}</span>
                          <a
                            href={`tel:${normalizeDigits(c.mobile)}`}
                            className="p-1 text-slate-500 hover:text-blue-600 rounded"
                            title="Call customer"
                          >
                            <Phone className="w-3 h-3" />
                          </a>
                          <button
                            type="button"
                            onClick={() => handleWhatsAppCustomer(c)}
                            className="p-1 text-emerald-600 hover:text-emerald-800 rounded cursor-pointer"
                            title="WhatsApp customer"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="text-slate-600">{c.city || c.address || '—'}</td>
                    <td className="text-center font-semibold">{c.billCount}</td>
                    <td className="text-right font-bold text-slate-900">{fmt(c.totalSpend)}</td>
                    <td
                      className={`text-right font-extrabold ${
                        c.pendingDue > 0.01 ? 'text-rose-700' : 'text-slate-400'
                      }`}
                    >
                      {c.pendingDue > 0.01 ? fmt(c.pendingDue) : '—'}
                    </td>
                    <td className="whitespace-nowrap text-slate-600">
                      {c.lastVisit ? fmtDate(c.lastVisit) : '—'}
                    </td>
                    <td className="whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleNewBillForCustomer(c)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer"
                          title="Create new bill for this customer"
                        >
                          <Plus className="w-3 h-3" /> Bill
                        </button>
                        {c.sales.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setHistoryTarget(c)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold cursor-pointer"
                            title="View bill history"
                          >
                            <History className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setEditingCustomer(
                              c.profile
                                ? { ...c.profile }
                                : {
                                    name: c.name,
                                    mobile: c.mobile,
                                    city: c.city,
                                    address: c.address,
                                    tag: c.tag,
                                    notes: c.notes,
                                  }
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-700 text-[11px] font-semibold cursor-pointer"
                          title="Edit customer details"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                        {c.profile?.id && (
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`Remove "${c.name}" from saved Customer Directory?`)) {
                                void deleteCustomer(c.profile!);
                              }
                            }}
                            className="p-1 rounded-md border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-700 cursor-pointer"
                            title="Delete saved profile"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Customer Modal */}
      {editingCustomer && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <h3 className="text-base font-bold text-slate-900">
                {editingCustomer.id ? 'Edit Customer' : 'Add Customer to Directory'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingCustomer(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveCustomer} className="space-y-3">
              <div>
                <label className="ui-label">Customer Name *</label>
                <input
                  type="text"
                  required
                  value={editingCustomer.name}
                  onChange={(e) =>
                    setEditingCustomer({ ...editingCustomer, name: e.target.value })
                  }
                  className="ui-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="ui-label">Mobile</label>
                  <input
                    type="tel"
                    placeholder="10-digit mobile"
                    value={editingCustomer.mobile}
                    onChange={(e) =>
                      setEditingCustomer({ ...editingCustomer, mobile: e.target.value })
                    }
                    className="ui-input font-mono-code"
                  />
                </div>
                <div>
                  <label className="ui-label">Tag (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. VIP, Wholesale"
                    value={editingCustomer.tag || ''}
                    onChange={(e) =>
                      setEditingCustomer({ ...editingCustomer, tag: e.target.value })
                    }
                    className="ui-input"
                  />
                </div>
              </div>
              <div>
                <label className="ui-label">City / Area</label>
                <input
                  type="text"
                  placeholder="e.g. Mundhwa, Kharadi"
                  value={editingCustomer.city || ''}
                  onChange={(e) =>
                    setEditingCustomer({ ...editingCustomer, city: e.target.value })
                  }
                  className="ui-input"
                />
              </div>
              <div>
                <label className="ui-label">Address</label>
                <input
                  type="text"
                  value={editingCustomer.address || ''}
                  onChange={(e) =>
                    setEditingCustomer({ ...editingCustomer, address: e.target.value })
                  }
                  className="ui-input"
                />
              </div>
              <div>
                <label className="ui-label">Notes</label>
                <input
                  type="text"
                  placeholder="Preferences, size, credit notes..."
                  value={editingCustomer.notes || ''}
                  onChange={(e) =>
                    setEditingCustomer({ ...editingCustomer, notes: e.target.value })
                  }
                  className="ui-input"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingCustomer(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#1A56DB] hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer Bill History Modal */}
      {historyTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-5 shadow-2xl border border-slate-200 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {historyTarget.name} — Purchase History
                </h3>
                <p className="text-xs text-slate-500">
                  {historyTarget.billCount} bills · Total {fmt(historyTarget.totalSpend)} · Pending{' '}
                  {fmt(historyTarget.pendingDue)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryTarget(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5">
              {historyTarget.sales.map((s, idx) => {
                const net = getSaleNetAmount(s);
                const due = getSalePendingAmount(s);
                return (
                  <div
                    key={s.id || idx}
                    className="rounded-xl border border-slate-200 p-3 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="font-bold text-slate-900">
                        {s.billNo} · {fmtDate(s.date)}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{fmt(net)}</span>
                        {due > 0.01 && (
                          <span className="text-rose-700 font-bold">Due {fmt(due)}</span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setHistoryTarget(null);
                            setInvoiceToPrint({ sale: s, quarter: true });
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                        >
                          <Receipt className="w-3 h-3" /> View Bill
                        </button>
                      </div>
                    </div>
                    <div className="text-slate-600">
                      {(s.items || []).map((it) => `${it.item} (${it.qty} × ${fmt(it.price)})`).join(', ')}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
