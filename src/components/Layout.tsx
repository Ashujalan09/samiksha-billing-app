import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  Calculator,
  CalendarRange,
  Clock,
  Cloud,
  CloudOff,
  Download,
  FileSpreadsheet,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Receipt,
  RefreshCw,
  Settings,
  ShoppingBag,
  Sparkles,
  Tags,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { useBilling } from '../context/BillingContext';
import { getSalePendingAmount } from '../core/ledger';
import type { BillingDatabase, TabId } from '../types/billing';
import { SettingsModal } from './SettingsModal';

interface NavGroup {
  title: string;
  items: {
    id: TabId;
    label: string;
    icon: React.FC<{ className?: string }>;
    badgeType?: 'receivables' | 'warnings';
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Overview',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'monthly', label: 'Monthly Dashboard', icon: CalendarRange },
    ],
  },
  {
    title: 'Billing & Stock',
    items: [
      { id: 'sales', label: 'Sales & Billing', icon: Receipt },
      { id: 'receivables', label: 'Receivables', icon: Clock, badgeType: 'receivables' },
      { id: 'purchases', label: 'Purchases & Stock', icon: ShoppingBag },
      { id: 'pricing', label: 'Stock & Prices', icon: Tags },
    ],
  },
  {
    title: 'Accounting',
    items: [
      { id: 'cashbook', label: 'Cash Book', icon: Wallet },
      { id: 'bankbook', label: 'Bank Book', icon: Landmark },
      { id: 'cashbank', label: 'All Transactions', icon: ArrowLeftRight },
      { id: 'loans', label: 'Loan / Party Ledger', icon: Landmark },
      { id: 'expenses', label: 'Expenses', icon: Package },
    ],
  },
  {
    title: 'Tools & Tax',
    items: [
      { id: 'planner', label: 'Purchase Planner', icon: Calculator },
      { id: 'reports', label: 'CA Tax Registers', icon: FileSpreadsheet },
      { id: 'formulas', label: 'Formulas', icon: BookOpen },
    ],
  },
];

interface LayoutProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ activeTab, onTabChange, children }) => {
  const {
    db,
    isCloudMode,
    syncing,
    lastSyncedAt,
    refresh,
    signOut,
    exportBackup,
    importBackup,
    seedNov2026Data,
    notify,
  } = useBilling();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const pendingReceivablesCount = useMemo(
    () => db.sales.filter((s) => getSalePendingAmount(s) > 0.01).length,
    [db.sales]
  );

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || '{}')) as BillingDatabase;
        if (!parsed.sales || !parsed.purchases) {
          notify('Invalid backup file.', 'error');
          return;
        }
        if (
          !confirm(
            `Restore ${parsed.sales.length} sales, ${parsed.purchases.length} purchases, and ${
              (parsed.expenses || []).length
            } expenses?`
          )
        ) {
          return;
        }
        await importBackup(parsed);
        notify('Backup restored to database!');
      } catch (err: any) {
        notify('Import error: ' + err?.message, 'error');
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleSeed = async () => {
    if (
      !confirm(
        'Load the 16 Nov 2026 Samiksha Ladies Fashion dataset (17 bills, 5 purchases, 25 expenses, Shriram Finance loan)?'
      )
    ) {
      return;
    }
    setSeeding(true);
    try {
      await seedNov2026Data();
      notify('November 2026 data loaded successfully!');
    } finally {
      setSeeding(false);
    }
  };

  const isEmpty = db.sales.length === 0 && db.purchases.length === 0 && db.expenses.length === 0;

  const renderNavItems = (onSelect?: () => void, darkSidebar = false) => (
    <div className="space-y-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.title}>
          <div
            className={`px-3 mb-1.5 text-[10px] font-bold uppercase tracking-wider ${
              darkSidebar ? 'text-slate-400' : 'text-slate-400'
            }`}
          >
            {group.title}
          </div>
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              const badge =
                item.badgeType === 'receivables' ? pendingReceivablesCount : 0;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onTabChange(item.id);
                    onSelect?.();
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-md text-xs font-medium transition cursor-pointer ${
                    active
                      ? 'bg-blue-600 text-white shadow-xs font-semibold'
                      : darkSidebar
                      ? 'text-slate-300 hover:bg-white/10 hover:text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active
                          ? 'text-white'
                          : darkSidebar
                          ? 'text-slate-400'
                          : 'text-slate-500'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {badge > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-rose-500/20 text-rose-200'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA] pb-16 lg:pb-0">
      {/* Top Header */}
      <header className="no-print sticky top-0 z-30 bg-white border-b border-slate-200 px-4 py-2.5">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-600 text-white font-brand font-black text-lg flex items-center justify-center shadow-2xs">
                {(db.shopProps.shopName || 'S').charAt(0)}
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900 leading-tight">
                  {db.shopProps.shopName}
                </div>
                <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Billing & Inventory
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                isCloudMode
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
              title={
                isCloudMode
                  ? 'Connected to Supabase Cloud'
                  : 'Local preview mode — add .env for Supabase Cloud'
              }
            >
              {isCloudMode ? <Cloud className="w-3.5 h-3.5" /> : <CloudOff className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isCloudMode ? 'Cloud Sync' : 'Local Mode'}</span>
              {lastSyncedAt && <span className="hidden md:inline opacity-70">· {lastSyncedAt}</span>}
            </span>

            {isEmpty && (
              <button
                type="button"
                onClick={handleSeed}
                disabled={seeding}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {seeding ? 'Loading...' : 'Load Nov 2026 Data'}
              </button>
            )}

            <button
              type="button"
              onClick={async () => {
                await refresh();
                notify('Data synced', 'info');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
              title="Refresh from cloud"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Sync</span>
            </button>

            <button
              type="button"
              onClick={() => {
                exportBackup();
                notify('Backup JSON downloaded');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Backup</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Import</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={handleImport}
            />

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Settings</span>
            </button>

            {isCloudMode && (
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-medium text-rose-700 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Body with Zoho Dark Navy Sidebar + Main Content */}
      <div className="flex-1 max-w-[1600px] w-full mx-auto flex">
        <aside className="no-print hidden lg:block w-60 shrink-0 bg-[#1E2538] text-slate-200 p-3.5">
          <div className="sticky top-16">{renderNavItems(undefined, true)}</div>
        </aside>

        <main className="flex-1 min-w-0 px-3 sm:px-6 py-5">{children}</main>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-[#1E2538] text-slate-200 h-full shadow-2xl p-4 overflow-y-auto z-10">
            <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
              <div>
                <div className="text-base font-bold text-white leading-none">
                  {db.shopProps.shopName}
                </div>
                <div className="text-[10px] font-semibold tracking-widest text-slate-400 mt-1">
                  NAVIGATION
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavItems(() => setMobileMenuOpen(false), true)}
          </div>
        </div>
      )}

      {/* Mobile Bottom Quick Bar */}
      <nav className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-cols-4 text-[11px] font-semibold">
        {[
          { id: 'dashboard' as TabId, label: 'Home', icon: LayoutDashboard },
          { id: 'sales' as TabId, label: 'New Bill', icon: Receipt },
          { id: 'pricing' as TabId, label: 'Stock', icon: Tags },
        ].map((b) => {
          const Icon = b.icon;
          const active = activeTab === b.id;
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => onTabChange(b.id)}
              className={`flex flex-col items-center justify-center py-2 gap-0.5 cursor-pointer ${
                active ? 'text-blue-600 font-bold' : 'text-slate-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{b.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center justify-center py-2 gap-0.5 text-slate-500 cursor-pointer"
        >
          <Menu className="w-4 h-4" />
          <span>More</span>
        </button>
      </nav>

      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
    </div>
  );
};
