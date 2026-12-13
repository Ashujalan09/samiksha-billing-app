import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { ToastContainer, type ToastMessage } from '../components/Toast';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  BillingDatabase,
  CustomerProfile,
  ExpenseRecord,
  LoanRecord,
  MarketCatalogItem,
  PricingSettings,
  PurchaseRecord,
  SaleRecord,
  ShopProps,
  SupplierProfile,
  VoucherRecord,
} from '../types/billing';
import {
  createEmptyDatabase,
  deleteCustomerProfile,
  deleteExpenseById,
  deleteLoanById,
  deleteMarketCatalogItemById,
  deletePurchaseById,
  deleteSaleById,
  deleteSupplierProfile,
  deleteVoucherById,
  insertMarketCatalogItem,
  loadDatabase,
  revertClearanceOverrides,
  saveClearanceOverrides,
  saveLocalFallback,
  saveShopSettings,
  seedBackupToCloud,
  upsertCustomerProfile,
  upsertExpense,
  upsertItemOverride,
  upsertLoan,
  upsertPurchase,
  upsertSale,
  upsertSupplierProfile,
  upsertVoucher,
} from '../services/db';
import { buildStockMap, type StockItemSummary, type StockTotals } from '../core/ledger';
import { EMBEDDED_BACKUP } from '../core/seedData';

const PIN_HASH_KEY = 'samiksha_pin_hash';

async function hashPin(pin: string): Promise<string> {
  const salted = `samiksha_pos_v2026:${pin.trim()}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(salted);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback for non-HTTPS LAN access where crypto.subtle is unavailable
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < salted.length; i++) {
    const ch = salted.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

export interface LabelPrintTarget {
  item: string;
  category: string;
  mrp: number;
  ourPrice: number;
  isClearance?: boolean;
  clearanceDiscountPct?: number;
  originalSalePrice?: number;
}

interface BillingContextValue {
  user: User | null;
  authLoading: boolean;
  isCloudMode: boolean;
  isPinVerified: boolean;
  setIsPinVerified: (verified: boolean) => void;
  verifyShopPin: (pin: string) => Promise<boolean>;
  db: BillingDatabase;
  loading: boolean;
  syncing: boolean;
  lastSyncedAt: string | null;
  stockMap: Record<string, StockItemSummary>;
  stockItems: StockItemSummary[];
  stockTotals: StockTotals;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
  saveSale: (sale: SaleRecord) => Promise<void>;
  deleteSale: (sale: SaleRecord, idx: number) => Promise<void>;
  savePurchase: (purchase: PurchaseRecord) => Promise<void>;
  deletePurchase: (purchase: PurchaseRecord, idx: number) => Promise<void>;
  setCustomMrp: (itemKey: string, mrp: number | null) => Promise<void>;
  setOnlineRef: (itemKey: string, refPrice: number | null) => Promise<void>;
  applyClearanceSale: (
    items: {
      itemKey: string;
      originalSalePrice: number;
      clearancePrice: number;
      discountPct: number;
    }[]
  ) => Promise<void>;
  revertClearanceSale: (itemKeys: string[]) => Promise<void>;
  addExpense: (exp: ExpenseRecord) => Promise<void>;
  saveExpense: (exp: ExpenseRecord) => Promise<void>;
  deleteExpense: (exp: ExpenseRecord, idx: number) => Promise<void>;
  saveLoan: (loan: LoanRecord) => Promise<void>;
  deleteLoan: (loan: LoanRecord, idx: number) => Promise<void>;
  addVoucher: (v: VoucherRecord) => Promise<void>;
  saveVoucher: (v: VoucherRecord) => Promise<void>;
  deleteVoucher: (v: VoucherRecord, idx: number) => Promise<void>;
  addMarketItem: (item: MarketCatalogItem) => Promise<void>;
  deleteMarketItem: (item: MarketCatalogItem, idx: number) => Promise<void>;
  saveCustomer: (customer: CustomerProfile) => Promise<void>;
  deleteCustomer: (customer: CustomerProfile) => Promise<void>;
  saveSupplier: (supplier: SupplierProfile) => Promise<void>;
  deleteSupplier: (supplier: SupplierProfile) => Promise<void>;
  draftSalePrefill: { customer: string; mobile: string } | null;
  setDraftSalePrefill: (val: { customer: string; mobile: string } | null) => void;
  draftPurchasePrefill: { supplier: string; gstin: string } | null;
  setDraftPurchasePrefill: (val: { supplier: string; gstin: string } | null) => void;
  updateSettings: (
    shopProps: ShopProps,
    pricingSettings: PricingSettings,
    bookOpening: { cash: number; bank: number }
  ) => Promise<void>;
  seedNov2026Data: () => Promise<void>;
  importBackup: (parsed: BillingDatabase) => Promise<void>;
  exportBackup: () => void;
  invoiceToPrint: { sale: SaleRecord; quarter?: boolean } | null;
  setInvoiceToPrint: (val: { sale: SaleRecord; quarter?: boolean } | null) => void;
  labelToPrint: LabelPrintTarget | null;
  setLabelToPrint: (val: LabelPrintTarget | null) => void;
  multiLabelOpen: boolean;
  setMultiLabelOpen: (open: boolean) => void;
  notify: (message: string, type?: ToastMessage['type']) => void;
}

const BillingContext = createContext<BillingContextValue | null>(null);

export const BillingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [isPinVerified, setIsPinVerified] = useState<boolean>(() => {
    return sessionStorage.getItem('samiksha_shop_unlocked') === 'true';
  });
  const [db, setDb] = useState<BillingDatabase>(createEmptyDatabase);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, type: ToastMessage['type'] = 'success') => {
      const id = crypto.randomUUID();
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => dismissToast(id), 3500);
    },
    [dismissToast]
  );

  const [invoiceToPrint, setInvoiceToPrint] = useState<{
    sale: SaleRecord;
    quarter?: boolean;
  } | null>(null);
  const [labelToPrint, setLabelToPrint] = useState<LabelPrintTarget | null>(null);
  const [multiLabelOpen, setMultiLabelOpen] = useState(false);
  const [draftSalePrefill, setDraftSalePrefill] = useState<{
    customer: string;
    mobile: string;
  } | null>(null);
  const [draftPurchasePrefill, setDraftPurchasePrefill] = useState<{
    supplier: string;
    gstin: string;
  } | null>(null);

  const hasAccess = Boolean(user || isPinVerified);

  const refresh = useCallback(async () => {
    setSyncing(true);
    try {
      const loaded = await loadDatabase();
      setDb(loaded);
      setLastSyncedAt(new Date().toLocaleTimeString('en-IN'));
      const activePin = loaded.shopProps.shopPin || '2026';
      const hashed = await hashPin(activePin);
      localStorage.setItem(PIN_HASH_KEY, hashed);
    } finally {
      setSyncing(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!hasAccess) {
      setLoading(false);
      return;
    }
    void refresh();
  }, [authLoading, hasAccess, refresh]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !hasAccess) return;

    const channel = supabase
      .channel('samiksha-realtime')
      .on('postgres_changes', { event: '*', schema: 'public' }, () => {
        void refresh();
      })
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [hasAccess, refresh]);

  const mutateLocal = (updater: (prev: BillingDatabase) => BillingDatabase) => {
    setDb((prev) => {
      const next = updater(prev);
      saveLocalFallback(next);
      return next;
    });
    setLastSyncedAt(new Date().toLocaleTimeString('en-IN'));
  };

  const verifyShopPin = useCallback(async (pin: string): Promise<boolean> => {
    const candidateHash = await hashPin(pin);
    const storedHash = localStorage.getItem(PIN_HASH_KEY);
    const expectedHash = storedHash || (await hashPin('2026'));

    if (candidateHash === expectedHash) {
      setIsPinVerified(true);
      sessionStorage.setItem('samiksha_shop_unlocked', 'true');
      return true;
    }
    return false;
  }, []);

  const signOut = async () => {
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch (err) {
        console.warn('Sign out error:', err);
      }
    }
    setUser(null);
    setIsPinVerified(false);
    sessionStorage.removeItem('samiksha_shop_unlocked');
    setDb(createEmptyDatabase());
    setLastSyncedAt(null);
  };

  const saveSale = async (sale: SaleRecord) => {
    if (isSupabaseConfigured) {
      await upsertSale(sale);
      await refresh();
    } else {
      mutateLocal((prev) => {
        const idx = sale.id ? prev.sales.findIndex((s) => s.id === sale.id) : -1;
        const nextSales = [...prev.sales];
        if (idx >= 0) nextSales[idx] = sale;
        else nextSales.unshift({ ...sale, id: crypto.randomUUID() });
        return { ...prev, sales: nextSales };
      });
    }
  };

  const deleteSale = async (sale: SaleRecord, idx: number) => {
    if (isSupabaseConfigured && sale.id) {
      await deleteSaleById(sale.id);
      await refresh();
    } else {
      mutateLocal((prev) => ({
        ...prev,
        sales: prev.sales.filter((_, i) => i !== idx),
      }));
    }
  };

  const savePurchase = async (purchase: PurchaseRecord) => {
    if (isSupabaseConfigured) {
      await upsertPurchase(purchase);
      await refresh();
    } else {
      mutateLocal((prev) => {
        const idx = purchase.id ? prev.purchases.findIndex((p) => p.id === purchase.id) : -1;
        const next = [...prev.purchases];
        if (idx >= 0) next[idx] = purchase;
        else next.unshift({ ...purchase, id: crypto.randomUUID() });
        return { ...prev, purchases: next };
      });
    }
  };

  const deletePurchase = async (purchase: PurchaseRecord, idx: number) => {
    if (isSupabaseConfigured && purchase.id) {
      await deletePurchaseById(purchase.id);
      await refresh();
    } else {
      mutateLocal((prev) => ({
        ...prev,
        purchases: prev.purchases.filter((_, i) => i !== idx),
      }));
    }
  };

  const setCustomMrp = async (itemKey: string, mrp: number | null) => {
    if (isSupabaseConfigured) {
      await upsertItemOverride(itemKey, { customMrp: mrp });
      await refresh();
    } else {
      mutateLocal((prev) => {
        const nextRates = { ...prev.customSellRates };
        if (mrp === null) delete nextRates[itemKey];
        else nextRates[itemKey] = mrp;
        return { ...prev, customSellRates: nextRates };
      });
    }
  };

  const setOnlineRef = async (itemKey: string, refPrice: number | null) => {
    if (isSupabaseConfigured) {
      await upsertItemOverride(itemKey, { onlineRefPrice: refPrice });
      await refresh();
    } else {
      mutateLocal((prev) => {
        const nextRef = { ...prev.onlineRef };
        if (refPrice === null) delete nextRef[itemKey];
        else nextRef[itemKey] = refPrice;
        return { ...prev, onlineRef: nextRef };
      });
    }
  };

  const applyClearanceSale = async (
    items: {
      itemKey: string;
      originalSalePrice: number;
      clearancePrice: number;
      discountPct: number;
    }[]
  ) => {
    const now = new Date().toISOString();
    mutateLocal((prev) => {
      const nextClearance = { ...(prev.clearanceSales || {}) };
      for (const it of items) {
        nextClearance[it.itemKey] = {
          originalSalePrice: it.originalSalePrice,
          clearancePrice: it.clearancePrice,
          discountPct: it.discountPct,
          appliedAt: now,
        };
      }
      return { ...prev, clearanceSales: nextClearance };
    });

    if (isSupabaseConfigured) {
      await saveClearanceOverrides(items);
      await refresh();
    }
  };

  const revertClearanceSale = async (itemKeys: string[]) => {
    mutateLocal((prev) => {
      const nextClearance = { ...(prev.clearanceSales || {}) };
      for (const k of itemKeys) {
        delete nextClearance[k];
      }
      return { ...prev, clearanceSales: nextClearance };
    });

    if (isSupabaseConfigured) {
      await revertClearanceOverrides(itemKeys);
      await refresh();
    }
  };

  const saveExpense = async (exp: ExpenseRecord) => {
    if (isSupabaseConfigured) {
      await upsertExpense(exp);
      await refresh();
    } else {
      mutateLocal((prev) => {
        const idx = exp.id ? prev.expenses.findIndex((e) => e.id === exp.id) : -1;
        const next = [...prev.expenses];
        if (idx >= 0) next[idx] = exp;
        else next.unshift({ ...exp, id: crypto.randomUUID() });
        return { ...prev, expenses: next };
      });
    }
  };

  const addExpense = saveExpense;

  const deleteExpense = async (exp: ExpenseRecord, idx: number) => {
    if (isSupabaseConfigured && exp.id) {
      await deleteExpenseById(exp.id);
      await refresh();
    } else {
      mutateLocal((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((_, i) => i !== idx),
      }));
    }
  };

  const saveLoan = async (loan: LoanRecord) => {
    if (isSupabaseConfigured) {
      await upsertLoan(loan);
      await refresh();
    } else {
      mutateLocal((prev) => {
        const idx = loan.id ? prev.loans.findIndex((l) => l.id === loan.id) : -1;
        const next = [...prev.loans];
        if (idx >= 0) next[idx] = loan;
        else next.unshift({ ...loan, id: crypto.randomUUID() });
        return { ...prev, loans: next };
      });
    }
  };

  const deleteLoan = async (loan: LoanRecord, idx: number) => {
    if (isSupabaseConfigured && loan.id) {
      await deleteLoanById(loan.id);
      await refresh();
    } else {
      mutateLocal((prev) => ({
        ...prev,
        loans: prev.loans.filter((_, i) => i !== idx),
      }));
    }
  };

  const saveVoucher = async (v: VoucherRecord) => {
    if (isSupabaseConfigured) {
      await upsertVoucher(v);
      await refresh();
    } else {
      mutateLocal((prev) => {
        const idx = v.id ? prev.vouchers.findIndex((item) => item.id === v.id) : -1;
        const next = [...prev.vouchers];
        if (idx >= 0) next[idx] = v;
        else next.unshift({ ...v, id: crypto.randomUUID() });
        return { ...prev, vouchers: next };
      });
    }
  };

  const addVoucher = saveVoucher;

  const deleteVoucher = async (v: VoucherRecord, idx: number) => {
    if (isSupabaseConfigured && v.id) {
      await deleteVoucherById(v.id);
      await refresh();
    } else {
      mutateLocal((prev) => ({
        ...prev,
        vouchers: prev.vouchers.filter((_, i) => i !== idx),
      }));
    }
  };

  const addMarketItem = async (item: MarketCatalogItem) => {
    if (isSupabaseConfigured) {
      await insertMarketCatalogItem(item);
      await refresh();
    } else {
      mutateLocal((prev) => ({
        ...prev,
        marketCatalog: [...prev.marketCatalog, { ...item, id: crypto.randomUUID() }],
      }));
    }
  };

  const deleteMarketItem = async (item: MarketCatalogItem, idx: number) => {
    if (isSupabaseConfigured && item.id) {
      await deleteMarketCatalogItemById(item.id);
      await refresh();
    } else {
      mutateLocal((prev) => ({
        ...prev,
        marketCatalog: prev.marketCatalog.filter((_, i) => i !== idx),
      }));
    }
  };

  const saveCustomer = async (customer: CustomerProfile) => {
    if (isSupabaseConfigured) {
      await upsertCustomerProfile(customer);
      await refresh();
    } else {
      mutateLocal((prev) => {
        const list = prev.customers || [];
        const idx = customer.id ? list.findIndex((c) => c.id === customer.id) : -1;
        const next = [...list];
        if (idx >= 0) next[idx] = customer;
        else next.unshift({ ...customer, id: crypto.randomUUID() });
        return { ...prev, customers: next };
      });
    }
  };

  const deleteCustomer = async (customer: CustomerProfile) => {
    if (isSupabaseConfigured && customer.id) {
      await deleteCustomerProfile(customer.id);
      await refresh();
    } else {
      mutateLocal((prev) => ({
        ...prev,
        customers: (prev.customers || []).filter((c) => c.id !== customer.id),
      }));
    }
  };

  const saveSupplier = async (supplier: SupplierProfile) => {
    if (isSupabaseConfigured) {
      await upsertSupplierProfile(supplier);
      await refresh();
    } else {
      mutateLocal((prev) => {
        const list = prev.suppliers || [];
        const idx = supplier.id ? list.findIndex((s) => s.id === supplier.id) : -1;
        const next = [...list];
        if (idx >= 0) next[idx] = supplier;
        else next.unshift({ ...supplier, id: crypto.randomUUID() });
        return { ...prev, suppliers: next };
      });
    }
  };

  const deleteSupplier = async (supplier: SupplierProfile) => {
    if (isSupabaseConfigured && supplier.id) {
      await deleteSupplierProfile(supplier.id);
      await refresh();
    } else {
      mutateLocal((prev) => ({
        ...prev,
        suppliers: (prev.suppliers || []).filter((s) => s.id !== supplier.id),
      }));
    }
  };

  const updateSettings = async (
    shopProps: ShopProps,
    pricingSettings: PricingSettings,
    bookOpening: { cash: number; bank: number }
  ) => {
    const activePin = shopProps.shopPin || '2026';
    localStorage.setItem(PIN_HASH_KEY, await hashPin(activePin));
    if (isSupabaseConfigured) {
      await saveShopSettings(shopProps, pricingSettings, bookOpening);
      await refresh();
    } else {
      mutateLocal((prev) => ({
        ...prev,
        shopProps,
        pricingSettings,
        bookOpening,
      }));
    }
  };

  const seedNov2026Data = async () => {
    await seedBackupToCloud(EMBEDDED_BACKUP);
    await refresh();
  };

  const importBackup = async (parsed: BillingDatabase) => {
    await seedBackupToCloud(parsed);
    await refresh();
  };

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const d = new Date().toISOString().split('T')[0];
    a.href = url;
    a.download = `Samiksha_Billing_Backup_${d}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const { stockMap, items: stockItems, totals: stockTotals } = useMemo(
    () => buildStockMap(db),
    [db]
  );

  return (
    <BillingContext.Provider
      value={{
        user,
        authLoading,
        isCloudMode: isSupabaseConfigured,
        isPinVerified,
        setIsPinVerified,
        verifyShopPin,
        db,
        loading,
        syncing,
        lastSyncedAt,
        stockMap,
        stockItems,
        stockTotals,
        refresh,
        signOut,
        saveSale,
        deleteSale,
        savePurchase,
        deletePurchase,
        setCustomMrp,
        setOnlineRef,
        applyClearanceSale,
        revertClearanceSale,
        addExpense,
        saveExpense,
        deleteExpense,
        saveLoan,
        deleteLoan,
        addVoucher,
        saveVoucher,
        deleteVoucher,
        addMarketItem,
        deleteMarketItem,
        saveCustomer,
        deleteCustomer,
        saveSupplier,
        deleteSupplier,
        draftSalePrefill,
        setDraftSalePrefill,
        draftPurchasePrefill,
        setDraftPurchasePrefill,
        updateSettings,
        seedNov2026Data,
        importBackup,
        exportBackup,
        invoiceToPrint,
        setInvoiceToPrint,
        labelToPrint,
        setLabelToPrint,
        multiLabelOpen,
        setMultiLabelOpen,
        notify,
      }}
    >
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </BillingContext.Provider>
  );
};

export function useBilling() {
  const ctx = useContext(BillingContext);
  if (!ctx) throw new Error('useBilling must be used inside BillingProvider');
  return ctx;
}
