import React, { useMemo, useState } from 'react';
import {
  Building2,
  Edit2,
  History,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { fmt, fmtDate } from '../core/formatters';
import { getPurchaseTotal } from '../core/ledger';
import type { PurchaseRecord, SupplierProfile, TabId } from '../types/billing';

interface MergedSupplierRow {
  key: string;
  profile?: SupplierProfile;
  name: string;
  contactPerson: string;
  mobile: string;
  gstin: string;
  city: string;
  address: string;
  notes: string;
  billCount: number;
  totalPurchased: number;
  lastPurchase: string;
  categories: string[];
  purchases: PurchaseRecord[];
}

const normalizeDigits = (val?: string) => String(val || '').replace(/\D/g, '').slice(-10);

export const SuppliersPage: React.FC<{ onNavigate?: (tab: TabId) => void }> = ({ onNavigate }) => {
  const { db, saveSupplier, deleteSupplier, setDraftPurchasePrefill, notify } = useBilling();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'gst' | 'nogst'>('all');
  const [editingSupplier, setEditingSupplier] = useState<SupplierProfile | null>(null);
  const [historyTarget, setHistoryTarget] = useState<MergedSupplierRow | null>(null);
  const [saving, setSaving] = useState(false);

  const suppliersList = useMemo<MergedSupplierRow[]>(() => {
    const map = new Map<string, MergedSupplierRow & { catSet: Set<string> }>();

    for (const s of db.suppliers || []) {
      const name = (s.name || '').trim();
      if (!name) continue;
      const key = name.toLowerCase();
      map.set(key, {
        key,
        profile: s,
        name,
        contactPerson: s.contactPerson || '',
        mobile: s.mobile || '',
        gstin: (s.gstin || '').toUpperCase(),
        city: s.city || '',
        address: s.address || '',
        notes: s.notes || '',
        billCount: 0,
        totalPurchased: 0,
        lastPurchase: '',
        categories: [],
        catSet: new Set<string>(),
        purchases: [],
      });
    }

    for (const p of db.purchases || []) {
      const rawName = (p.supplier || '').trim();
      if (!rawName) continue;
      const key = rawName.toLowerCase();
      let entry = map.get(key);
      if (!entry) {
        entry = {
          key,
          name: rawName,
          contactPerson: '',
          mobile: '',
          gstin: (p.gstin || '').trim().toUpperCase(),
          city: '',
          address: '',
          notes: '',
          billCount: 0,
          totalPurchased: 0,
          lastPurchase: '',
          categories: [],
          catSet: new Set<string>(),
          purchases: [],
        };
        map.set(key, entry);
      } else if (!entry.gstin && p.gstin) {
        entry.gstin = p.gstin.trim().toUpperCase();
      }

      entry.billCount += 1;
      entry.totalPurchased += getPurchaseTotal(p);
      if (p.date && (!entry.lastPurchase || p.date > entry.lastPurchase)) {
        entry.lastPurchase = p.date;
      }
      for (const it of p.items || []) {
        if (it.category?.trim()) entry.catSet.add(it.category.trim());
      }
      entry.purchases.push(p);
    }

    return Array.from(map.values())
      .map(({ catSet, ...rest }) => ({
        ...rest,
        categories: Array.from(catSet),
      }))
      .sort((a, b) => b.totalPurchased - a.totalPurchased);
  }, [db.suppliers, db.purchases]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return suppliersList.filter((s) => {
      if (filter === 'gst' && !s.gstin) return false;
      if (filter === 'nogst' && Boolean(s.gstin)) return false;
      if (!q) return true;
      return `${s.name} ${s.contactPerson} ${s.mobile} ${s.gstin} ${s.city} ${s.categories.join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [suppliersList, filter, search]);

  const totals = useMemo(() => {
    const cities = new Set(suppliersList.map((s) => s.city.trim().toLowerCase()).filter(Boolean));
    return {
      totalCount: suppliersList.length,
      gstCount: suppliersList.filter((s) => Boolean(s.gstin)).length,
      totalPurchased: suppliersList.reduce((sum, s) => sum + s.totalPurchased, 0),
      marketsCount: cities.size,
    };
  }, [suppliersList]);

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSupplier || !editingSupplier.name.trim()) return;
    setSaving(true);
    try {
      await saveSupplier(editingSupplier);
      notify(editingSupplier.id ? 'Supplier updated!' : 'Supplier added to directory!', 'success');
      setEditingSupplier(null);
    } catch (err: any) {
      notify('Failed to save supplier: ' + (err?.message || err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleNewPurchaseForSupplier = (s: MergedSupplierRow) => {
    setDraftPurchasePrefill({ supplier: s.name, gstin: s.gstin });
    onNavigate?.('purchases');
  };

  const handleWhatsAppSupplier = (s: MergedSupplierRow) => {
    const raw = normalizeDigits(s.mobile);
    if (raw.length < 10) {
      notify('Add a 10-digit mobile number for this supplier first.', 'info');
      return;
    }
    const msg = `Hello ${s.contactPerson || s.name}, inquiry from ${db.shopProps.shopName}.`;
    window.open(`https://wa.me/91${raw}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 tabular-nums">
        <div className="ui-card border-t-3 border-t-indigo-600 p-4">
          <div className="text-xs font-semibold text-slate-500">Total Suppliers</div>
          <div className="text-xl font-extrabold text-slate-900 mt-1">{totals.totalCount}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Auto-synced with Purchases</div>
        </div>
        <div className="ui-card border-t-3 border-t-emerald-600 p-4">
          <div className="text-xs font-semibold text-slate-500">GST Registered</div>
          <div className="text-xl font-extrabold text-emerald-700 mt-1">{totals.gstCount}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Eligible for Input GST Credit</div>
        </div>
        <div className="ui-card border-t-3 border-t-blue-600 p-4">
          <div className="text-xs font-semibold text-slate-500">Total Purchase Volume</div>
          <div className="text-xl font-extrabold text-slate-900 mt-1">{fmt(totals.totalPurchased)}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Incl. GST &amp; freight</div>
        </div>
        <div className="ui-card border-t-3 border-t-amber-500 p-4">
          <div className="text-xs font-semibold text-slate-500">Buying Markets</div>
          <div className="text-xl font-extrabold text-amber-800 mt-1">{totals.marketsCount}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Cities / wholesale hubs</div>
        </div>
      </div>

      {/* Directory Table */}
      <div className="ui-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600/10 text-indigo-600 flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Supplier Directory</h3>
              <p className="text-xs text-slate-500">
                Select any supplier in Purchases &amp; Stock to auto-fill their GSTIN
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              setEditingSupplier({
                name: '',
                contactPerson: '',
                mobile: '',
                gstin: '',
                city: '',
                address: '',
                notes: '',
              })
            }
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1A56DB] hover:bg-blue-700 text-white text-xs font-bold shadow-2xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Supplier
          </button>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by supplier, GSTIN, city, category, or phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="ui-input pl-9"
            />
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'gst', label: 'GST Registered' },
                { id: 'nogst', label: 'No GSTIN' },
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

        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th className="text-left">Supplier</th>
                <th className="text-left">GSTIN</th>
                <th className="text-left">Contact / Mobile</th>
                <th className="text-left">Market / Categories</th>
                <th className="text-center">Bills</th>
                <th className="text-right">Total Purchased</th>
                <th className="text-left">Last Purchase</th>
                <th className="text-left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-500">
                    No suppliers match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.key}>
                    <td>
                      <div className="font-bold text-slate-900">{s.name}</div>
                      {s.contactPerson && (
                        <div className="text-[11px] text-slate-500">Attn: {s.contactPerson}</div>
                      )}
                      {s.notes && <div className="text-[11px] text-slate-400">{s.notes}</div>}
                    </td>
                    <td className="font-mono-code text-xs">
                      {s.gstin ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                          {s.gstin}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap font-mono-code text-slate-700">
                      {s.mobile ? (
                        <div className="inline-flex items-center gap-1.5">
                          <span>{s.mobile}</span>
                          <a
                            href={`tel:${normalizeDigits(s.mobile)}`}
                            className="p-1 text-slate-500 hover:text-blue-600 rounded"
                            title="Call supplier"
                          >
                            <Phone className="w-3 h-3" />
                          </a>
                          <button
                            type="button"
                            onClick={() => handleWhatsAppSupplier(s)}
                            className="p-1 text-emerald-600 hover:text-emerald-800 rounded cursor-pointer"
                            title="WhatsApp supplier"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td>
                      {s.city && <div className="text-xs font-semibold text-slate-700">{s.city}</div>}
                      {s.categories.length > 0 && (
                        <div className="text-[11px] text-slate-500 truncate max-w-[200px]">
                          {s.categories.join(', ')}
                        </div>
                      )}
                      {!s.city && s.categories.length === 0 && (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="text-center font-semibold">{s.billCount}</td>
                    <td className="text-right font-bold text-slate-900">{fmt(s.totalPurchased)}</td>
                    <td className="whitespace-nowrap text-slate-600">
                      {s.lastPurchase ? fmtDate(s.lastPurchase) : '—'}
                    </td>
                    <td className="whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleNewPurchaseForSupplier(s)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer"
                          title="Record new purchase from this supplier"
                        >
                          <Plus className="w-3 h-3" /> Purchase
                        </button>
                        {s.purchases.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setHistoryTarget(s)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold cursor-pointer"
                            title="View purchase history"
                          >
                            <History className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setEditingSupplier(
                              s.profile
                                ? { ...s.profile }
                                : {
                                    name: s.name,
                                    contactPerson: s.contactPerson,
                                    mobile: s.mobile,
                                    gstin: s.gstin,
                                    city: s.city,
                                    address: s.address,
                                    notes: s.notes,
                                  }
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-blue-200 bg-blue-50/70 hover:bg-blue-100 text-blue-700 text-[11px] font-semibold cursor-pointer"
                          title="Edit supplier details"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                        {s.profile?.id && (
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`Remove "${s.name}" from saved Supplier Directory?`)) {
                                void deleteSupplier(s.profile!);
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

      {/* Add / Edit Supplier Modal */}
      {editingSupplier && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <h3 className="text-base font-bold text-slate-900">
                {editingSupplier.id ? 'Edit Supplier' : 'Add Supplier to Directory'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingSupplier(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveSupplier} className="space-y-3">
              <div>
                <label className="ui-label">Supplier / Firm Name *</label>
                <input
                  type="text"
                  required
                  value={editingSupplier.name}
                  onChange={(e) =>
                    setEditingSupplier({ ...editingSupplier, name: e.target.value })
                  }
                  className="ui-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="ui-label">Contact Person</label>
                  <input
                    type="text"
                    value={editingSupplier.contactPerson || ''}
                    onChange={(e) =>
                      setEditingSupplier({ ...editingSupplier, contactPerson: e.target.value })
                    }
                    className="ui-input"
                  />
                </div>
                <div>
                  <label className="ui-label">Mobile</label>
                  <input
                    type="tel"
                    placeholder="10-digit mobile"
                    value={editingSupplier.mobile}
                    onChange={(e) =>
                      setEditingSupplier({ ...editingSupplier, mobile: e.target.value })
                    }
                    className="ui-input font-mono-code"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="ui-label">GSTIN</label>
                  <input
                    type="text"
                    placeholder="24XXXXX..."
                    value={editingSupplier.gstin || ''}
                    onChange={(e) =>
                      setEditingSupplier({
                        ...editingSupplier,
                        gstin: e.target.value.toUpperCase(),
                      })
                    }
                    className="ui-input font-mono-code"
                  />
                </div>
                <div>
                  <label className="ui-label">Market / City</label>
                  <input
                    type="text"
                    placeholder="e.g. Surat, Jaipur"
                    value={editingSupplier.city || ''}
                    onChange={(e) =>
                      setEditingSupplier({ ...editingSupplier, city: e.target.value })
                    }
                    className="ui-input"
                  />
                </div>
              </div>
              <div>
                <label className="ui-label">Address</label>
                <input
                  type="text"
                  value={editingSupplier.address || ''}
                  onChange={(e) =>
                    setEditingSupplier({ ...editingSupplier, address: e.target.value })
                  }
                  className="ui-input"
                />
              </div>
              <div>
                <label className="ui-label">Notes</label>
                <input
                  type="text"
                  placeholder="Specialties, payment terms, transport..."
                  value={editingSupplier.notes || ''}
                  onChange={(e) =>
                    setEditingSupplier({ ...editingSupplier, notes: e.target.value })
                  }
                  className="ui-input"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingSupplier(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#1A56DB] hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Supplier'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Supplier Purchase History Modal */}
      {historyTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-5 shadow-2xl border border-slate-200 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {historyTarget.name} — Purchase History
                </h3>
                <p className="text-xs text-slate-500">
                  {historyTarget.billCount} invoices · Total {fmt(historyTarget.totalPurchased)}
                  {historyTarget.gstin ? ` · GSTIN: ${historyTarget.gstin}` : ''}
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
              {historyTarget.purchases.map((p, idx) => (
                <div
                  key={p.id || idx}
                  className="rounded-xl border border-slate-200 p-3 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-slate-900">
                      Inv {p.invoiceNo || '-'} · {fmtDate(p.date)}
                    </div>
                    <span className="font-bold text-slate-900">{fmt(getPurchaseTotal(p))}</span>
                  </div>
                  <div className="text-slate-600">
                    {(p.items || [])
                      .map((it) => `${it.item} (${it.qty} × ${fmt(it.rate)}, GST ${it.gstRate}%)`)
                      .join(', ')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
