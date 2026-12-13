import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  BillingDatabase,
  ClearanceItem,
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
import { DEFAULT_PRICING_SETTINGS } from '../core/pricing';
import { DEFAULT_MARKET_CATALOG, DEFAULT_SHOP_PROPS, EMBEDDED_BACKUP } from '../core/seedData';
import { parseBillNum } from '../core/formatters';

const LOCAL_KEY = 'samiksha_cloud_fallback_v2026';

export function createEmptyDatabase(): BillingDatabase {
  return {
    sales: [],
    purchases: [],
    expenses: [],
    customSellRates: {},
    onlineRef: {},
    clearanceSales: {},
    loans: [],
    vouchers: [],
    marketCatalog: [...DEFAULT_MARKET_CATALOG],
    customers: [],
    suppliers: [],
    shopProps: { ...DEFAULT_SHOP_PROPS },
    pricingSettings: { ...DEFAULT_PRICING_SETTINGS },
    bookOpening: { cash: 0, bank: 0 },
  };
}

export async function loadDatabase(): Promise<BillingDatabase> {
  if (!isSupabaseConfigured || !supabase) {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (raw) {
      try {
        return JSON.parse(raw) as BillingDatabase;
      } catch {
        // ignore corrupt local fallback
      }
    }
    const initial = createEmptyDatabase();
    localStorage.setItem(LOCAL_KEY, JSON.stringify(initial));
    return initial;
  }

  const [
    settingsRes,
    salesRes,
    purchasesRes,
    overridesRes,
    expensesRes,
    loansRes,
    vouchersRes,
    catalogRes,
    customersRes,
    suppliersRes,
  ] = await Promise.all([
    supabase.from('shop_settings').select('*').eq('id', 'default').maybeSingle(),
    supabase
      .from('sales')
      .select('*, sale_items(*)')
      .order('bill_date', { ascending: false }),
    supabase
      .from('purchases')
      .select('*, purchase_items(*)')
      .order('purchase_date', { ascending: false }),
    supabase.from('item_overrides').select('*'),
    supabase.from('expenses').select('*').order('expense_date', { ascending: false }),
    supabase.from('loans').select('*').order('loan_date', { ascending: false }),
    supabase.from('vouchers').select('*').order('voucher_date', { ascending: false }),
    supabase.from('market_catalog').select('*'),
    supabase.from('customers').select('*').order('name', { ascending: true }),
    supabase.from('suppliers').select('*').order('name', { ascending: true }),
  ]);

  const rawCatalog = catalogRes.data || [];
  let cloudLogoUrl = '';
  let cloudShopPin = '';
  const voucherPaidByFallback: Record<string, string> = {};
  const fallbackCustomers: CustomerProfile[] = [];
  const fallbackSuppliers: SupplierProfile[] = [];
  const marketCatalog: MarketCatalogItem[] = [];

  for (const r of rawCatalog) {
    if (r.category === '__APP_CONFIG__') {
      if (r.variety === 'shop_logo') {
        cloudLogoUrl = r.market_status || '';
      } else if (r.variety === 'shop_pin') {
        cloudShopPin = r.market_status || '';
      }
    } else if (r.category === '__VOUCHER_PAID_BY__') {
      if (r.variety) voucherPaidByFallback[r.variety] = r.market_status || '';
    } else if (r.category === '__CUSTOMER_PROFILE__') {
      try {
        const parsed = JSON.parse(r.market_status || '{}') as CustomerProfile;
        if (parsed.name) fallbackCustomers.push({ ...parsed, id: parsed.id || r.variety || r.id });
      } catch {
        // ignore invalid json
      }
    } else if (r.category === '__SUPPLIER_PROFILE__') {
      try {
        const parsed = JSON.parse(r.market_status || '{}') as SupplierProfile;
        if (parsed.name) fallbackSuppliers.push({ ...parsed, id: parsed.id || r.variety || r.id });
      } catch {
        // ignore invalid json
      }
    } else {
      marketCatalog.push({
        id: r.id,
        cat: r.category,
        variety: r.variety,
        marketStatus: r.market_status,
        wholesaleRange: r.wholesale_range,
      });
    }
  }

  if (marketCatalog.length === 0) {
    marketCatalog.push(...DEFAULT_MARKET_CATALOG);
  }

  const sRow = settingsRes.data;
  const shopProps: ShopProps = sRow
    ? {
        shopName: sRow.shop_name,
        tagline: sRow.tagline,
        owner: sRow.owner,
        address: sRow.address,
        landmark: sRow.landmark,
        mobile: sRow.mobile,
        altMobile: sRow.alt_mobile,
        gstin: sRow.gstin,
        upiId: sRow.upi_id,
        billNote: sRow.bill_note,
        showGstin: sRow.show_gstin,
        logoUrl: sRow.logo_url || cloudLogoUrl || '',
        shopPin: sRow.shop_pin || cloudShopPin || '2026',
      }
    : { ...DEFAULT_SHOP_PROPS, logoUrl: cloudLogoUrl, shopPin: cloudShopPin || '2026' };

  const pricingSettings: PricingSettings = sRow
    ? {
        transportPerPc: Number(sRow.transport_per_pc ?? 20),
        overheadPct: Number(sRow.overhead_pct ?? 15),
        bestRateDiscountPct: Number(sRow.best_rate_discount_pct ?? 10),
        minPrice: Number(sRow.min_price ?? 29),
      }
    : { ...DEFAULT_PRICING_SETTINGS };

  const bookOpening = sRow
    ? { cash: Number(sRow.cash_opening ?? 0), bank: Number(sRow.bank_opening ?? 0) }
    : { cash: 0, bank: 0 };

  const sales: SaleRecord[] = (salesRes.data || []).map((r: any) => ({
    id: r.id,
    date: r.bill_date,
    billNo: r.bill_no,
    customer: r.customer_name,
    mobile: r.mobile || '',
    discount: Number(r.discount || 0),
    received: Number(r.received || 0),
    mode: r.mode || 'Cash',
    items: (r.sale_items || []).map((it: any) => ({
      id: it.id,
      item: it.item_name,
      category: it.category,
      qty: Number(it.qty || 0),
      price: Number(it.unit_price || 0),
    })),
  }));
  sales.sort((a, b) => parseBillNum(b.billNo) - parseBillNum(a.billNo));

  const purchases: PurchaseRecord[] = (purchasesRes.data || []).map((r: any) => {
    let mode = r.mode || 'Bank';
    let otherCharges = Number(r.other_charges || 0);
    if (!otherCharges && typeof mode === 'string' && mode.includes('||oc:')) {
      const parts = mode.split('||oc:');
      mode = parts[0];
      otherCharges = Number(parts[1] || 0);
    }
    return {
      id: r.id,
      date: r.purchase_date,
      supplier: r.supplier,
      gstin: r.gstin || '',
      invoiceNo: r.invoice_no,
      mode,
      otherCharges,
      items: (r.purchase_items || []).map((it: any) => ({
        id: it.id,
        item: it.item_name,
        category: it.category,
        qty: Number(it.qty || 0),
        rate: Number(it.rate || 0),
        gstRate: Number(it.gst_rate || 0),
        discount: Number(it.discount || 0),
      })),
    };
  });

  const customSellRates: Record<string, number> = {};
  const onlineRef: Record<string, number> = {};
  const clearanceSales: Record<string, ClearanceItem> = {};

  // 1. Read from market_catalog fallback if present
  for (const r of rawCatalog) {
    if (r.category === '__CLEARANCE__') {
      try {
        const parsed = JSON.parse(r.wholesale_range || '{}');
        if (parsed && Number(parsed.clearancePrice) > 0) {
          clearanceSales[r.variety] = {
            clearancePrice: Number(parsed.clearancePrice),
            originalSalePrice: Number(parsed.originalSalePrice || parsed.clearancePrice),
            discountPct: Number(parsed.discountPct || 0),
            appliedAt: parsed.appliedAt || new Date().toISOString(),
          };
        }
      } catch {
        // ignore parse error
      }
    }
  }

  // 2. Read from item_overrides if columns exist
  for (const ov of overridesRes.data || []) {
    if (ov.custom_mrp !== null && ov.custom_mrp !== undefined) {
      customSellRates[ov.item_key] = Number(ov.custom_mrp);
    }
    if (ov.online_ref_price !== null && ov.online_ref_price !== undefined) {
      onlineRef[ov.item_key] = Number(ov.online_ref_price);
    }
    if (
      ov.clearance_price !== null &&
      ov.clearance_price !== undefined &&
      Number(ov.clearance_price) > 0
    ) {
      clearanceSales[ov.item_key] = {
        clearancePrice: Number(ov.clearance_price),
        originalSalePrice: Number(ov.original_sale_price || ov.clearance_price),
        discountPct: Number(ov.clearance_discount_pct || 0),
        appliedAt: ov.clearance_applied_at || new Date().toISOString(),
      };
    }
  }

  const expenses: ExpenseRecord[] = (expensesRes.data || []).map((r: any) => ({
    id: r.id,
    date: r.expense_date,
    paidTo: r.paid_to || '-',
    paidBy: r.paid_by || 'Samiksha Ladies Fashion',
    mode: r.mode || 'Cash',
    category: r.category || '',
    desc: r.description || '',
    amount: Number(r.amount || 0),
    receivable: Number(r.receivable || 0),
  }));

  const loans: LoanRecord[] = (loansRes.data || []).map((r: any) => ({
    id: r.id,
    date: r.loan_date,
    type: r.loan_type,
    bank: r.bank_or_party,
    amount: Number(r.amount || 0),
    mode: r.mode || 'Bank',
    ref: r.ref || '',
    note: r.note || '',
    emiMonths: Number(r.emi_months || 0),
    emiAmount: Number(r.emi_amount || 0),
    emiStart: r.emi_start || '',
  }));

  const vouchers: VoucherRecord[] = (vouchersRes.data || []).map((r: any) => ({
    id: r.id,
    date: r.voucher_date,
    type: r.voucher_type,
    party: r.party,
    category: r.category || '',
    amount: Number(r.amount || 0),
    mode: r.mode || 'Bank',
    paidBy: r.paid_by || voucherPaidByFallback[r.id] || '',
    ref: r.ref || '',
    note: r.note || '',
  }));

  const customers: CustomerProfile[] = !customersRes.error
    ? (customersRes.data || []).map((r: any) => ({
        id: r.id,
        name: r.name || '',
        mobile: r.mobile || '',
        city: r.city || '',
        address: r.address || '',
        tag: r.tag || '',
        notes: r.notes || '',
      }))
    : fallbackCustomers;

  const suppliers: SupplierProfile[] = !suppliersRes.error
    ? (suppliersRes.data || []).map((r: any) => ({
        id: r.id,
        name: r.name || '',
        contactPerson: r.contact_person || '',
        mobile: r.mobile || '',
        gstin: r.gstin || '',
        city: r.city || '',
        address: r.address || '',
        notes: r.notes || '',
      }))
    : fallbackSuppliers;

  return {
    sales,
    purchases,
    expenses,
    customSellRates,
    onlineRef,
    clearanceSales,
    loans,
    vouchers,
    marketCatalog,
    customers,
    suppliers,
    shopProps,
    pricingSettings,
    bookOpening,
  };
}

export function saveLocalFallback(db: BillingDatabase) {
  if (!isSupabaseConfigured) {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(db));
  }
}

export async function upsertSale(sale: SaleRecord): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  let saleId = sale.id;
  if (saleId) {
    const { error } = await supabase
      .from('sales')
      .update({
        bill_no: sale.billNo,
        bill_date: sale.date,
        customer_name: sale.customer,
        mobile: sale.mobile,
        discount: sale.discount,
        received: sale.received,
        mode: sale.mode,
      })
      .eq('id', saleId);
    if (error) throw error;
    await supabase.from('sale_items').delete().eq('sale_id', saleId);
  } else {
    const { data, error } = await supabase
      .from('sales')
      .insert({
        bill_no: sale.billNo,
        bill_date: sale.date,
        customer_name: sale.customer,
        mobile: sale.mobile,
        discount: sale.discount,
        received: sale.received,
        mode: sale.mode,
      })
      .select('id')
      .single();
    if (error) throw error;
    saleId = data.id;
  }

  if (sale.items.length > 0 && saleId) {
    const { error } = await supabase.from('sale_items').insert(
      sale.items.map((it) => ({
        sale_id: saleId,
        item_name: it.item,
        category: it.category,
        qty: it.qty,
        unit_price: it.price,
      }))
    );
    if (error) throw error;
  }
}

export async function deleteSaleById(id: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase.from('sales').delete().eq('id', id);
  if (error) throw error;
}

export async function upsertPurchase(purchase: PurchaseRecord): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  let purchaseId = purchase.id;
  const oc = Number(purchase.otherCharges || 0);

  const basePayload: Record<string, any> = {
    purchase_date: purchase.date,
    supplier: purchase.supplier,
    gstin: purchase.gstin,
    invoice_no: purchase.invoiceNo,
    mode: purchase.mode || 'Bank',
  };

  if (purchaseId) {
    let updateSuccess = false;
    if (oc >= 0) {
      const { error: ocErr } = await supabase
        .from('purchases')
        .update({
          ...basePayload,
          other_charges: oc,
        })
        .eq('id', purchaseId);
      if (!ocErr) {
        updateSuccess = true;
      }
    }

    if (!updateSuccess) {
      const fallbackMode = oc > 0 ? `${purchase.mode || 'Bank'}||oc:${oc}` : (purchase.mode || 'Bank');
      const { error } = await supabase
        .from('purchases')
        .update({
          ...basePayload,
          mode: fallbackMode,
        })
        .eq('id', purchaseId);
      if (error) throw error;
    }
    await supabase.from('purchase_items').delete().eq('purchase_id', purchaseId);
  } else {
    let insertData: any = null;
    if (oc >= 0) {
      const { data, error: ocErr } = await supabase
        .from('purchases')
        .insert({
          ...basePayload,
          other_charges: oc,
        })
        .select('id')
        .single();
      if (!ocErr && data) {
        insertData = data;
      }
    }

    if (!insertData) {
      const fallbackMode = oc > 0 ? `${purchase.mode || 'Bank'}||oc:${oc}` : (purchase.mode || 'Bank');
      const { data, error } = await supabase
        .from('purchases')
        .insert({
          ...basePayload,
          mode: fallbackMode,
        })
        .select('id')
        .single();
      if (error) throw error;
      insertData = data;
    }
    purchaseId = insertData.id;
  }

  if (purchase.items.length > 0 && purchaseId) {
    const { error } = await supabase.from('purchase_items').insert(
      purchase.items.map((it) => ({
        purchase_id: purchaseId,
        item_name: it.item,
        category: it.category,
        qty: it.qty,
        rate: it.rate,
        gst_rate: it.gstRate,
        discount: it.discount || 0,
      }))
    );
    if (error) throw error;
  }
}

export async function deletePurchaseById(id: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase.from('purchases').delete().eq('id', id);
  if (error) throw error;
}

export async function upsertItemOverride(
  itemKey: string,
  patch: {
    customMrp?: number | null;
    onlineRefPrice?: number | null;
    clearancePrice?: number | null;
    originalSalePrice?: number | null;
    clearanceDiscountPct?: number | null;
    clearanceAppliedAt?: string | null;
  }
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const existing = await supabase
    .from('item_overrides')
    .select('*')
    .eq('item_key', itemKey)
    .maybeSingle();

  const row: Record<string, any> = {
    item_key: itemKey,
    custom_mrp:
      patch.customMrp !== undefined ? patch.customMrp : existing.data?.custom_mrp ?? null,
    online_ref_price:
      patch.onlineRefPrice !== undefined
        ? patch.onlineRefPrice
        : existing.data?.online_ref_price ?? null,
    updated_at: new Date().toISOString(),
  };

  if (patch.clearancePrice !== undefined) {
    row.clearance_price = patch.clearancePrice;
  }
  if (patch.originalSalePrice !== undefined) {
    row.original_sale_price = patch.originalSalePrice;
  }
  if (patch.clearanceDiscountPct !== undefined) {
    row.clearance_discount_pct = patch.clearanceDiscountPct;
  }
  if (patch.clearanceAppliedAt !== undefined) {
    row.clearance_applied_at = patch.clearanceAppliedAt;
  }

  try {
    const { error } = await supabase.from('item_overrides').upsert(row);
    if (error) {
      console.warn('Supabase item_overrides upsert warning (check migration 004):', error.message);
    }
  } catch (err) {
    console.warn('Error saving item override to Supabase:', err);
  }
}

export async function saveClearanceOverrides(
  items: {
    itemKey: string;
    originalSalePrice: number;
    clearancePrice: number;
    discountPct: number;
  }[]
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const now = new Date().toISOString();
  for (const item of items) {
    try {
      await supabase.from('item_overrides').upsert({
        item_key: item.itemKey,
        clearance_price: item.clearancePrice,
        original_sale_price: item.originalSalePrice,
        clearance_discount_pct: item.discountPct,
        clearance_applied_at: now,
        updated_at: now,
      });
    } catch {
      // ignore
    }

    // Always ensure persistence via market_catalog fallback if native columns are not yet present in Supabase
    try {
      const existing = await supabase
        .from('market_catalog')
        .select('id')
        .eq('category', '__CLEARANCE__')
        .eq('variety', item.itemKey)
        .maybeSingle();

      const payload = {
        category: '__CLEARANCE__',
        variety: item.itemKey,
        market_status: 'ACTIVE',
        wholesale_range: JSON.stringify({
          originalSalePrice: item.originalSalePrice,
          clearancePrice: item.clearancePrice,
          discountPct: item.discountPct,
          appliedAt: now,
        }),
      };

      if (existing.data?.id) {
        await supabase.from('market_catalog').update(payload).eq('id', existing.data.id);
      } else {
        await supabase.from('market_catalog').insert(payload);
      }
    } catch (fallbackErr) {
      console.warn('Fallback save error:', fallbackErr);
    }
  }
}

export async function revertClearanceOverrides(itemKeys: string[]): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  for (const itemKey of itemKeys) {
    try {
      await supabase.from('item_overrides').update({
        clearance_price: null,
        original_sale_price: null,
        clearance_discount_pct: null,
        clearance_applied_at: null,
      }).eq('item_key', itemKey);
    } catch {
      // ignore
    }

    try {
      await supabase
        .from('market_catalog')
        .delete()
        .eq('category', '__CLEARANCE__')
        .eq('variety', itemKey);
    } catch {
      // ignore
    }
  }
}

export async function upsertExpense(exp: ExpenseRecord): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const payload = {
    expense_date: exp.date,
    paid_to: exp.paidTo,
    paid_by: exp.paidBy,
    mode: exp.mode,
    category: exp.category,
    description: exp.desc,
    amount: exp.amount,
    receivable: exp.receivable || 0,
  };
  if (exp.id) {
    const { error } = await supabase.from('expenses').update(payload).eq('id', exp.id);
    if (error) throw error;
  } else {
    const { error } = await supabase.from('expenses').insert(payload);
    if (error) throw error;
  }
}

export const insertExpense = upsertExpense;

export async function deleteExpenseById(id: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase.from('expenses').delete().eq('id', id);
  if (error) throw error;
}

export async function upsertLoan(loan: LoanRecord): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const payload = {
    loan_date: loan.date,
    loan_type: loan.type,
    bank_or_party: loan.bank,
    amount: loan.amount,
    mode: loan.mode,
    ref: loan.ref,
    note: loan.note,
    emi_months: loan.emiMonths || 0,
    emi_amount: loan.emiAmount || 0,
    emi_start: loan.emiStart || null,
  };
  if (loan.id) {
    const { error } = await supabase.from('loans').update(payload).eq('id', loan.id);
    if (error) throw error;
  } else {
    const { error } = await supabase.from('loans').insert(payload);
    if (error) throw error;
  }
}

export async function deleteLoanById(id: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase.from('loans').delete().eq('id', id);
  if (error) throw error;
}

async function syncVoucherPaidByFallback(voucherId: string, paidBy: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase || !voucherId) return;
  try {
    await supabase
      .from('market_catalog')
      .delete()
      .eq('category', '__VOUCHER_PAID_BY__')
      .eq('variety', voucherId);
    if (paidBy.trim()) {
      await supabase.from('market_catalog').insert({
        category: '__VOUCHER_PAID_BY__',
        variety: voucherId,
        market_status: paidBy.trim(),
        wholesale_range: '',
      });
    }
  } catch (err) {
    console.warn('Voucher paidBy fallback sync error:', err);
  }
}

export async function upsertVoucher(v: VoucherRecord): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const basePayload = {
    voucher_date: v.date,
    voucher_type: v.type,
    party: v.party,
    category: v.category,
    amount: v.amount,
    mode: v.mode,
    ref: v.ref,
    note: v.note,
  };
  const payloadWithPaidBy = {
    ...basePayload,
    paid_by: v.paidBy || '',
  };

  if (v.id) {
    const { error } = await supabase.from('vouchers').update(payloadWithPaidBy).eq('id', v.id);
    if (!error) {
      await syncVoucherPaidByFallback(v.id, '');
      return;
    }
    // Fallback if paid_by column isn't migrated yet
    const { error: fallbackErr } = await supabase.from('vouchers').update(basePayload).eq('id', v.id);
    if (fallbackErr) throw fallbackErr;
    await syncVoucherPaidByFallback(v.id, v.paidBy || '');
  } else {
    const { error } = await supabase
      .from('vouchers')
      .insert(payloadWithPaidBy);
    if (!error) return;
    const { data: fbData, error: fallbackErr } = await supabase
      .from('vouchers')
      .insert(basePayload)
      .select('id')
      .single();
    if (fallbackErr) throw fallbackErr;
    if (fbData?.id && v.paidBy?.trim()) {
      await syncVoucherPaidByFallback(fbData.id, v.paidBy);
    }
  }
}

export const insertVoucher = upsertVoucher;

export async function deleteVoucherById(id: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase.from('vouchers').delete().eq('id', id);
  if (error) throw error;
  await syncVoucherPaidByFallback(id, '');
}

export async function insertMarketCatalogItem(item: MarketCatalogItem): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase.from('market_catalog').insert({
    category: item.cat,
    variety: item.variety,
    market_status: item.marketStatus,
    wholesale_range: item.wholesaleRange,
  });
  if (error) throw error;
}

export async function deleteMarketCatalogItemById(id: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase.from('market_catalog').delete().eq('id', id);
  if (error) throw error;
}

export async function saveShopSettings(
  shopProps: ShopProps,
  pricingSettings: PricingSettings,
  bookOpening: { cash: number; bank: number }
): Promise<void> {
  // Always update local cache so logo is immediately available
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      parsed.shopProps = shopProps;
      parsed.pricingSettings = pricingSettings;
      parsed.bookOpening = bookOpening;
      localStorage.setItem(LOCAL_KEY, JSON.stringify(parsed));
    }
  } catch {}

  if (!isSupabaseConfigured || !supabase) return;

  const baseRow: Record<string, any> = {
    id: 'default',
    shop_name: shopProps.shopName,
    tagline: shopProps.tagline,
    owner: shopProps.owner,
    address: shopProps.address,
    landmark: shopProps.landmark,
    mobile: shopProps.mobile,
    alt_mobile: shopProps.altMobile,
    gstin: shopProps.gstin,
    upi_id: shopProps.upiId,
    bill_note: shopProps.billNote,
    show_gstin: shopProps.showGstin,
    transport_per_pc: pricingSettings.transportPerPc,
    overhead_pct: pricingSettings.overheadPct,
    best_rate_discount_pct: pricingSettings.bestRateDiscountPct,
    min_price: pricingSettings.minPrice,
    cash_opening: bookOpening.cash,
    bank_opening: bookOpening.bank,
    updated_at: new Date().toISOString(),
  };

  if (shopProps.shopPin !== undefined) {
    baseRow.shop_pin = shopProps.shopPin;
  }

  // Try saving to shop_settings with logo_url if column exists
  let savedWithLogo = false;
  if (shopProps.logoUrl !== undefined) {
    const { error: logoColErr } = await supabase.from('shop_settings').upsert({
      ...baseRow,
      logo_url: shopProps.logoUrl || null,
    });
    if (!logoColErr) {
      savedWithLogo = true;
    }
  }

  if (!savedWithLogo) {
    const { error } = await supabase.from('shop_settings').upsert(baseRow);
    if (error) throw error;
  }

  // Also store logo in cloud table to guarantee sync across all Supabase setups
  if (shopProps.logoUrl !== undefined) {
    const existing = await supabase
      .from('market_catalog')
      .select('id')
      .eq('category', '__APP_CONFIG__')
      .eq('variety', 'shop_logo')
      .maybeSingle();

    if (existing.data?.id) {
      await supabase
        .from('market_catalog')
        .update({ market_status: shopProps.logoUrl || '' })
        .eq('id', existing.data.id);
    } else if (shopProps.logoUrl) {
      await supabase.from('market_catalog').insert({
        category: '__APP_CONFIG__',
        variety: 'shop_logo',
        market_status: shopProps.logoUrl,
        wholesale_range: 'config',
      });
    }
  }

  // Also store shop_pin in cloud fallback table to guarantee sync across all Supabase setups
  if (shopProps.shopPin !== undefined) {
    const existing = await supabase
      .from('market_catalog')
      .select('id')
      .eq('category', '__APP_CONFIG__')
      .eq('variety', 'shop_pin')
      .maybeSingle();

    if (existing.data?.id) {
      await supabase
        .from('market_catalog')
        .update({ market_status: shopProps.shopPin || '2026' })
        .eq('id', existing.data.id);
    } else {
      await supabase.from('market_catalog').insert({
        category: '__APP_CONFIG__',
        variety: 'shop_pin',
        market_status: shopProps.shopPin || '2026',
        wholesale_range: 'config',
      });
    }
  }
}

export async function seedBackupToCloud(backup: BillingDatabase = EMBEDDED_BACKUP): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(backup));
    return;
  }

  // Clear existing data cleanly in dependency order before importing/seeding
  await Promise.all([
    supabase.from('sale_items').delete().neq('id', '00000000-0000-0000-0000-000000000000'),
    supabase.from('purchase_items').delete().neq('id', '00000000-0000-0000-0000-000000000000'),
  ]);
  await Promise.all([
    supabase.from('sales').delete().neq('id', '00000000-0000-0000-0000-000000000000'),
    supabase.from('purchases').delete().neq('id', '00000000-0000-0000-0000-000000000000'),
    supabase.from('expenses').delete().neq('id', '00000000-0000-0000-0000-000000000000'),
    supabase.from('loans').delete().neq('id', '00000000-0000-0000-0000-000000000000'),
    supabase.from('vouchers').delete().neq('id', '00000000-0000-0000-0000-000000000000'),
    supabase.from('item_overrides').delete().neq('item_key', '__none__'),
    supabase.from('market_catalog').delete().neq('id', '00000000-0000-0000-0000-000000000000'),
  ]);

  await saveShopSettings(
    backup.shopProps || DEFAULT_SHOP_PROPS,
    backup.pricingSettings || DEFAULT_PRICING_SETTINGS,
    backup.bookOpening || { cash: 0, bank: 0 }
  );

  for (const s of backup.sales || []) {
    await upsertSale({ ...s, id: undefined });
  }
  for (const p of backup.purchases || []) {
    await upsertPurchase({ ...p, id: undefined });
  }
  for (const e of backup.expenses || []) {
    await insertExpense(e);
  }
  for (const l of backup.loans || []) {
    await upsertLoan({ ...l, id: undefined });
  }
  for (const v of backup.vouchers || []) {
    await insertVoucher(v);
  }
  for (const cat of backup.marketCatalog || DEFAULT_MARKET_CATALOG) {
    await insertMarketCatalogItem(cat);
  }

  const keys = new Set([
    ...Object.keys(backup.customSellRates || {}),
    ...Object.keys(backup.onlineRef || {}),
    ...Object.keys(backup.clearanceSales || {}),
  ]);
  for (const k of keys) {
    const cl = backup.clearanceSales?.[k];
    await upsertItemOverride(k, {
      customMrp: backup.customSellRates?.[k] ?? null,
      onlineRefPrice: backup.onlineRef?.[k] ?? null,
      clearancePrice: cl?.clearancePrice ?? null,
      originalSalePrice: cl?.originalSalePrice ?? null,
      clearanceDiscountPct: cl?.discountPct ?? null,
      clearanceAppliedAt: cl?.appliedAt ?? null,
    });
  }
}

export async function upsertCustomerProfile(customer: CustomerProfile): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const payload = {
    name: customer.name.trim(),
    mobile: customer.mobile.trim(),
    city: (customer.city || '').trim(),
    address: (customer.address || '').trim(),
    tag: (customer.tag || '').trim(),
    notes: (customer.notes || '').trim(),
    updated_at: new Date().toISOString(),
  };

  if (customer.id) {
    const { error } = await supabase.from('customers').update(payload).eq('id', customer.id);
    if (!error) return;
  } else {
    const { error } = await supabase.from('customers').insert(payload);
    if (!error) return;
  }

  // Fallback to market_catalog if customers table is not yet migrated
  const profileId = customer.id || crypto.randomUUID();
  await supabase
    .from('market_catalog')
    .delete()
    .eq('category', '__CUSTOMER_PROFILE__')
    .eq('variety', profileId);
  const { error: fbErr } = await supabase.from('market_catalog').insert({
    category: '__CUSTOMER_PROFILE__',
    variety: profileId,
    market_status: JSON.stringify({ ...customer, id: profileId }),
    wholesale_range: '',
  });
  if (fbErr) throw fbErr;
}

export async function deleteCustomerProfile(id: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase || !id) return;
  await supabase.from('customers').delete().eq('id', id);
  await supabase
    .from('market_catalog')
    .delete()
    .eq('category', '__CUSTOMER_PROFILE__')
    .eq('variety', id);
}

export async function upsertSupplierProfile(supplier: SupplierProfile): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const payload = {
    name: supplier.name.trim(),
    contact_person: (supplier.contactPerson || '').trim(),
    mobile: supplier.mobile.trim(),
    gstin: (supplier.gstin || '').trim().toUpperCase(),
    city: (supplier.city || '').trim(),
    address: (supplier.address || '').trim(),
    notes: (supplier.notes || '').trim(),
    updated_at: new Date().toISOString(),
  };

  if (supplier.id) {
    const { error } = await supabase.from('suppliers').update(payload).eq('id', supplier.id);
    if (!error) return;
  } else {
    const { error } = await supabase.from('suppliers').insert(payload);
    if (!error) return;
  }

  // Fallback to market_catalog if suppliers table is not yet migrated
  const profileId = supplier.id || crypto.randomUUID();
  await supabase
    .from('market_catalog')
    .delete()
    .eq('category', '__SUPPLIER_PROFILE__')
    .eq('variety', profileId);
  const { error: fbErr } = await supabase.from('market_catalog').insert({
    category: '__SUPPLIER_PROFILE__',
    variety: profileId,
    market_status: JSON.stringify({ ...supplier, id: profileId }),
    wholesale_range: '',
  });
  if (fbErr) throw fbErr;
}

export async function deleteSupplierProfile(id: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase || !id) return;
  await supabase.from('suppliers').delete().eq('id', id);
  await supabase
    .from('market_catalog')
    .delete()
    .eq('category', '__SUPPLIER_PROFILE__')
    .eq('variety', id);
}
