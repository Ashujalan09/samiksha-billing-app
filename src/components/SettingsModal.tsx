import React, { useRef, useState } from 'react';
import { Cloud, Image as ImageIcon, Lock, Settings, Trash2, Upload, X } from 'lucide-react';
import { useBilling } from '../context/BillingContext';

export const SettingsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { db, updateSettings, seedNov2026Data, notify } = useBilling();
  const [shop, setShop] = useState(db.shopProps);
  const [pricing, setPricing] = useState(db.pricingSettings);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      notify('Please select an image file (PNG, JPG, SVG, WebP)', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 400;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/png', 0.92);
          setShop((prev) => ({ ...prev, logoUrl: dataUrl }));
          notify('New logo selected. Click "Save Settings" to persist to cloud.', 'info');
        }
      };
      img.src = String(event.target?.result || '');
    };
    reader.readAsDataURL(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRemoveLogo = () => {
    setShop((prev) => ({ ...prev, logoUrl: '' }));
    notify('Logo cleared. Fallback monogram will be used.', 'info');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings(shop, pricing, db.bookOpening);
      notify('Shop properties & logo saved to cloud successfully!');
      onClose();
    } catch (err: any) {
      notify('Failed to save settings: ' + (err?.message || err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-4 sm:p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3.5 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600/10 text-blue-600 flex items-center justify-center">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Shop Properties & Pricing Settings
              </h3>
              <p className="text-xs text-slate-500">
                Brand identity, printed invoice details, and global pricing formulas
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          {/* Shop Logo Section */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-blue-600" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Shop Brand Logo (Cloud Synced)
                </h4>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                <Cloud className="w-3 h-3" /> Supabase Storage
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="shrink-0 w-20 h-20 rounded-xl border-2 border-slate-300 bg-white shadow-2xs overflow-hidden flex items-center justify-center p-1.5">
                {shop.logoUrl ? (
                  <img
                    src={shop.logoUrl}
                    alt="Shop Logo"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="w-full h-full rounded-lg bg-[#161D2E] text-white font-brand font-bold text-2xl flex items-center justify-center">
                    {(shop.shopName || 'S').charAt(0)}
                  </div>
                )}
              </div>

              <div className="flex-1 space-y-1.5 text-center sm:text-left">
                <div className="text-xs font-semibold text-slate-800">
                  {shop.logoUrl ? 'Custom logo active' : 'Default letter monogram active'}
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Upload your shop logo (PNG, JPG, WebP, or SVG). Automatically optimized for crisp
                  display on the top navigation bar and printed retail invoices.
                </p>

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleLogoUpload}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A56DB] hover:bg-blue-700 text-white text-xs font-bold shadow-2xs transition cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {shop.logoUrl ? 'Change Logo' : 'Upload Logo'}
                  </button>
                  {shop.logoUrl && (
                    <button
                      type="button"
                      onClick={handleRemoveLogo}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-xs font-semibold transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove Logo
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700 mb-3">
              Shop Details (Printed on New Bills & Labels)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="ui-label">Shop Name</label>
                <input
                  type="text"
                  required
                  value={shop.shopName}
                  onChange={(e) => setShop({ ...shop, shopName: e.target.value })}
                  className="ui-input font-semibold"
                />
              </div>
              <div>
                <label className="ui-label">Tagline</label>
                <input
                  type="text"
                  value={shop.tagline}
                  onChange={(e) => setShop({ ...shop, tagline: e.target.value })}
                  className="ui-input"
                />
              </div>
              <div>
                <label className="ui-label">Proprietor / Owner</label>
                <input
                  type="text"
                  value={shop.owner}
                  onChange={(e) => setShop({ ...shop, owner: e.target.value })}
                  className="ui-input"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="ui-label">Address</label>
                <input
                  type="text"
                  value={shop.address}
                  onChange={(e) => setShop({ ...shop, address: e.target.value })}
                  className="ui-input"
                />
              </div>
              <div>
                <label className="ui-label">Mobile</label>
                <input
                  type="text"
                  value={shop.mobile}
                  onChange={(e) => setShop({ ...shop, mobile: e.target.value })}
                  className="ui-input font-mono-code"
                />
              </div>
              <div>
                <label className="ui-label">GSTIN</label>
                <input
                  type="text"
                  value={shop.gstin}
                  onChange={(e) => setShop({ ...shop, gstin: e.target.value.toUpperCase() })}
                  className="ui-input font-mono-code"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="ui-label">Bill Footer Note</label>
                <input
                  type="text"
                  value={shop.billNote}
                  onChange={(e) => setShop({ ...shop, billNote: e.target.value })}
                  className="ui-input"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <div className="flex items-center gap-2 mb-1.5">
              <Lock className="w-4 h-4 text-blue-600" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700">
                Shop Counter Access PIN (Daily Security)
              </h4>
            </div>
            <p className="text-xs text-slate-500 mb-3">
              Set the 4-digit PIN for daily unlocking on store counters and tablets. Only numeric digits are accepted.
            </p>
            <div className="max-w-xs">
              <label className="ui-label">4-Digit Store Access PIN</label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={4}
                placeholder="2026"
                value={shop.shopPin || ''}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/\D/g, '').slice(0, 4);
                  setShop({ ...shop, shopPin: cleaned });
                }}
                className="ui-input font-mono text-center tracking-[0.4em] text-base font-bold bg-slate-50 border-slate-300 focus:bg-white"
              />
              <span className="text-[11px] text-slate-400 mt-1 block">
                Default PIN is <strong className="text-slate-600">2026</strong>. Cloud-synced across devices.
              </span>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700 mb-3">
              Pricing Formula Settings (Old Bills Never Change)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="ui-label">Transport Cap (₹ / pc)</label>
                <input
                  type="number"
                  placeholder="0"
                  value={pricing.transportPerPc === 0 ? '' : pricing.transportPerPc}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) =>
                    setPricing({ ...pricing, transportPerPc: e.target.value === '' ? 0 : Number(e.target.value) })
                  }
                  className="ui-input tabular-nums"
                />
              </div>
              <div>
                <label className="ui-label">Label Discount (%)</label>
                <input
                  type="number"
                  placeholder="0"
                  value={pricing.bestRateDiscountPct === 0 ? '' : pricing.bestRateDiscountPct}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) =>
                    setPricing({ ...pricing, bestRateDiscountPct: e.target.value === '' ? 0 : Number(e.target.value) })
                  }
                  className="ui-input tabular-nums"
                />
              </div>
              <div>
                <label className="ui-label">Minimum Target Price (₹)</label>
                <input
                  type="number"
                  placeholder="0"
                  value={pricing.minPrice === 0 ? '' : pricing.minPrice}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) =>
                    setPricing({ ...pricing, minPrice: e.target.value === '' ? 0 : Number(e.target.value) })
                  }
                  className="ui-input tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-200 pt-4">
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
              className="w-full sm:w-auto text-center px-3.5 py-2.5 sm:py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-xs font-bold text-amber-950 cursor-pointer"
            >
              Restore 16 Nov 2026 Baseline Data
            </button>

            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-lg border border-slate-300 text-xs sm:text-sm font-semibold text-slate-700 cursor-pointer min-h-[42px] sm:min-h-0"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-lg bg-[#1A56DB] hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-2xs cursor-pointer min-h-[42px] sm:min-h-0"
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
