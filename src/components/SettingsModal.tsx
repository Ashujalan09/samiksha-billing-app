import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useBilling } from '../context/BillingContext';

export const SettingsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { db, updateSettings, seedNov2026Data } = useBilling();
  const [shop, setShop] = useState(db.shopProps);
  const [pricing, setPricing] = useState(db.pricingSettings);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings(shop, pricing, db.bookOpening);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-xl max-w-2xl w-full p-6 shadow-xl border border-slate-200 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
          <h3 className="text-lg font-bold text-slate-900">Shop Properties & Pricing Settings</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700 mb-2">
              Shop Details (Printed on New Bills & Labels)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Shop Name</label>
                <input
                  type="text"
                  required
                  value={shop.shopName}
                  onChange={(e) => setShop({ ...shop, shopName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tagline</label>
                <input
                  type="text"
                  value={shop.tagline}
                  onChange={(e) => setShop({ ...shop, tagline: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Proprietor / Owner</label>
                <input
                  type="text"
                  value={shop.owner}
                  onChange={(e) => setShop({ ...shop, owner: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
                <input
                  type="text"
                  value={shop.address}
                  onChange={(e) => setShop({ ...shop, address: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile</label>
                <input
                  type="text"
                  value={shop.mobile}
                  onChange={(e) => setShop({ ...shop, mobile: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">GSTIN</label>
                <input
                  type="text"
                  value={shop.gstin}
                  onChange={(e) => setShop({ ...shop, gstin: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Bill Footer Note</label>
                <input
                  type="text"
                  value={shop.billNote}
                  onChange={(e) => setShop({ ...shop, billNote: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700 mb-2">
              Pricing Formula Settings (Old Bills Never Change)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Transport Cap (₹ / pc)
                </label>
                <input
                  type="number"
                  value={pricing.transportPerPc}
                  onChange={(e) =>
                    setPricing({ ...pricing, transportPerPc: Number(e.target.value || 20) })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Label Discount (%)
                </label>
                <input
                  type="number"
                  value={pricing.bestRateDiscountPct}
                  onChange={(e) =>
                    setPricing({ ...pricing, bestRateDiscountPct: Number(e.target.value || 10) })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Minimum Target Price (₹)
                </label>
                <input
                  type="number"
                  value={pricing.minPrice}
                  onChange={(e) =>
                    setPricing({ ...pricing, minPrice: Number(e.target.value || 29) })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={async () => {
                if (
                  confirm(
                    'Reset / Seed with 16 Nov 2026 baseline data? This will replace current records.'
                  )
                ) {
                  await seedNov2026Data();
                  onClose();
                }
              }}
              className="px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-xs font-semibold text-amber-900 cursor-pointer"
            >
              Restore 16 Nov 2026 Baseline Data
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
