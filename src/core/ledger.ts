import type {
  BillingDatabase,
  ExpenseRecord,
  LoanRecord,
  PurchaseRecord,
  SaleRecord,
  VoucherRecord,
} from '../types/billing';
import {
  distributeOtherCharges,
  getBestSellingRate,
  getMRPFromAvgCost,
  getOnlineRefInfo,
  getPurchaseLineTotal,
  getSmartPriceInfo,
} from './pricing';

export interface StockItemSummary {
  item: string;
  category: string;
  bought: number;
  sold: number;
  inStock: number;
  totalCost: number;
  avgCost: number;
  mrp: number;
  isCustomMrp: boolean;
  ourPrice: number;
  profitUnit: number;
  marginPct: number;
  stockVal: number;
  onlineRef: number;
  onlineCustom: boolean;
  floorAboveCeiling: boolean;
  isClearance?: boolean;
  originalSalePrice?: number;
  clearanceDiscountPct?: number;
}

export interface StockTotals {
  totalQtyInHand: number;
  totalPurchaseValue: number;
  totalSalableValue: number;
  totalMrpValue: number;
  expectedProfit: number;
}

export function getSaleNetAmount(s: SaleRecord): number {
  const gross = (s.items || []).reduce(
    (sum, item) => sum + Number(item.qty || 0) * Number(item.price || 0),
    0
  );
  return gross - Number(s.discount || 0);
}

export function getSalePendingAmount(s: SaleRecord): number {
  return Math.max(0, getSaleNetAmount(s) - Number(s.received || 0));
}

export function getCustomerPreviousBalance(
  sales: SaleRecord[],
  customer: string,
  mobile: string,
  excludeSaleId?: string,
  excludeBillNo?: string,
  asOfDate?: string
): number {
  const normMob = String(mobile || '').replace(/\D/g, '').slice(-10);
  const normName = String(customer || '').trim().toLowerCase();
  if (normMob.length < 10 && !normName) return 0;

  let prev = 0;
  for (const s of sales || []) {
    if (excludeSaleId && s.id && s.id === excludeSaleId) continue;
    if (excludeBillNo && s.billNo && s.billNo.trim() === excludeBillNo.trim()) continue;
    if (asOfDate && s.date && s.date > asOfDate) continue;

    const sMob = String(s.mobile || '').replace(/\D/g, '').slice(-10);
    const sName = String(s.customer || '').trim().toLowerCase();

    const matches =
      normMob.length === 10 && sMob.length === 10
        ? normMob === sMob
        : Boolean(normName) && sName === normName;

    if (matches) {
      prev += getSalePendingAmount(s);
    }
  }
  return prev;
}

export interface OperatingExpenseTotals {
  totalExpenses: number;
  totalRecoverable: number;
  operatingCost: number;
}

/**
 * Consolidates all day-to-day expenses from both `db.expenses` and non-loan
 * `Paid Voucher` entries in Cash Book / Bank Book so Dashboard, Monthly
 * Summary, and Expenses Register always match.
 */
export function getOperatingExpenseTotals(
  db: BillingDatabase,
  datePrefix?: string
): OperatingExpenseTotals {
  let totalExpenses = 0;
  let totalRecoverable = 0;
  let operatingCost = 0;

  for (const e of db.expenses || []) {
    if (datePrefix && !String(e.date || '').startsWith(datePrefix)) continue;
    const amt = Number(e.amount || 0);
    const cat = (e.category || '').trim().toLowerCase();
    const desc = (e.desc || '').trim().toLowerCase();
    const isLoanEntry =
      cat === 'bank loan' || desc.includes('emi') || desc.includes('loan');
    if (isLoanEntry) continue;
    const rec =
      Number(e.receivable || 0) > 0
        ? Number(e.receivable || 0)
        : cat === 'deposit'
        ? amt
        : 0;
    totalExpenses += amt;
    totalRecoverable += rec;
    if (cat !== 'deposit') {
      operatingCost += Math.max(0, amt - rec);
    }
  }

  for (const v of db.vouchers || []) {
    if (datePrefix && !String(v.date || '').startsWith(datePrefix)) continue;
    const cat = (v.category || '').trim().toLowerCase();
    if (v.type !== 'Paid Voucher' || cat.includes('loan') || cat.includes('emi')) continue;
    const amt = Number(v.amount || 0);
    totalExpenses += amt;
    if (cat === 'deposit') {
      totalRecoverable += amt;
    } else {
      operatingCost += amt;
    }
  }

  return { totalExpenses, totalRecoverable, operatingCost };
}

export function getPurchaseTotal(p: PurchaseRecord): number {
  const itemsSum = (p.items || []).reduce(
    (sum, pi) =>
      sum + getPurchaseLineTotal(pi.qty, pi.rate, Number(pi.discount || 0), pi.gstRate),
    0
  );
  return itemsSum + Number(p.otherCharges || 0);
}

export function buildStockMap(db: BillingDatabase): {
  stockMap: Record<string, StockItemSummary>;
  items: StockItemSummary[];
  totals: StockTotals;
} {
  const raw: Record<
    string,
    { item: string; category: string; bought: number; sold: number; totalCost: number }
  > = {};

  for (const p of db.purchases || []) {
    const allocated = distributeOtherCharges(p.items || [], Number(p.otherCharges || 0));
    (p.items || []).forEach((pi, idx) => {
      const key = (pi.item || '').trim();
      if (!key) return;
      if (!raw[key]) {
        raw[key] = { item: key, category: pi.category, bought: 0, sold: 0, totalCost: 0 };
      }
      raw[key].bought += Number(pi.qty || 0);
      const lineCost = getPurchaseLineTotal(
        pi.qty,
        pi.rate,
        Number(pi.discount || 0),
        pi.gstRate
      );
      raw[key].totalCost += lineCost + (allocated[idx] || 0);
    });
  }

  for (const s of db.sales || []) {
    for (const si of s.items || []) {
      const key = (si.item || '').trim();
      if (!key) continue;
      if (!raw[key]) {
        raw[key] = { item: key, category: si.category, bought: 0, sold: 0, totalCost: 0 };
      }
      raw[key].sold += Number(si.qty || 0);
    }
  }

  const stockMap: Record<string, StockItemSummary> = {};
  const totals: StockTotals = {
    totalQtyInHand: 0,
    totalPurchaseValue: 0,
    totalSalableValue: 0,
    totalMrpValue: 0,
    expectedProfit: 0,
  };

  for (const [key, st] of Object.entries(raw)) {
    const avgCost = st.bought > 0 ? st.totalCost / st.bought : 0;
    const isCustomMrp = db.customSellRates?.[key] !== undefined;
    const formulaMrp = getMRPFromAvgCost(
      avgCost,
      st.category,
      st.item,
      db.pricingSettings,
      db.onlineRef
    );
    const mrp = isCustomMrp ? db.customSellRates[key] : formulaMrp;
    const baseOurPrice = getBestSellingRate(
      mrp,
      st.category,
      st.item,
      avgCost,
      db.pricingSettings,
      db.onlineRef
    );
    const clearance = db.clearanceSales?.[key];
    const isClearance = Boolean(clearance && clearance.clearancePrice > 0);
    const ourPrice = isClearance ? clearance!.clearancePrice : baseOurPrice;
    const originalSalePrice = isClearance ? clearance!.originalSalePrice : baseOurPrice;
    const clearanceDiscountPct = isClearance ? clearance!.discountPct : undefined;

    const inStock = Math.max(0, st.bought - st.sold);
    const profitUnit = ourPrice - avgCost;
    const marginPct = ourPrice > 0 ? (profitUnit / ourPrice) * 100 : 0;
    const stockVal = inStock * avgCost;
    const refInfo = getOnlineRefInfo(st.category, st.item, db.onlineRef);
    const priceInfo = getSmartPriceInfo(
      avgCost,
      st.category,
      st.item,
      db.pricingSettings,
      db.onlineRef
    );

    stockMap[key] = {
      item: st.item,
      category: st.category,
      bought: st.bought,
      sold: st.sold,
      inStock: st.bought - st.sold,
      totalCost: st.totalCost,
      avgCost,
      mrp,
      isCustomMrp,
      ourPrice,
      profitUnit,
      marginPct,
      stockVal,
      onlineRef: refInfo.ref,
      onlineCustom: refInfo.custom,
      floorAboveCeiling: priceInfo.flag,
      isClearance,
      originalSalePrice,
      clearanceDiscountPct,
    };

    totals.totalQtyInHand += inStock;
    totals.totalPurchaseValue += stockVal;
    totals.totalSalableValue += inStock * ourPrice;
    totals.totalMrpValue += inStock * mrp;
  }

  totals.expectedProfit = totals.totalSalableValue - totals.totalPurchaseValue;

  return {
    stockMap,
    items: Object.values(stockMap),
    totals,
  };
}

export interface BookEntry {
  date: string;
  desc: string;
  ref: string;
  mode: string;
  paidBy?: string;
  credit: number;
  debit: number;
  src?: 'loan' | 'voucher' | 'expense';
  srcId?: string;
}

export function isPartnerPaidBy(paidBy?: string): boolean {
  const low = String(paidBy || '').trim().toLowerCase();
  return Boolean(
    low &&
      !low.includes('samiksha') &&
      !low.includes('cash box') &&
      low !== 'bank book'
  );
}

export function buildBankBookEntries(db: BillingDatabase): BookEntry[] {
  const entries: BookEntry[] = [];

  for (const s of db.sales || []) {
    const amount = Number(s.received || 0);
    if (amount > 0) {
      entries.push({
        date: s.date || '',
        desc: `Sale Collection - Bill ${s.billNo || '-'} (${s.customer || 'Customer'})`,
        ref: `Bill ${s.billNo || '-'}`,
        mode: s.mode || 'Cash',
        credit: amount,
        debit: 0,
      });
    }
  }

  for (const e of db.expenses || []) {
    const amount = Number(e.amount || 0);
    const isSamiksha = (e.paidBy || '').toLowerCase().includes('samiksha');
    if (amount > 0 && isSamiksha) {
      entries.push({
        date: e.date || '',
        desc: `${e.category || 'Expense'}: ${e.desc || ''} (Paid to ${e.paidTo || '-'})`,
        ref: 'Expense Voucher',
        mode: e.mode || 'Cash',
        paidBy: e.paidBy,
        credit: 0,
        debit: amount,
        src: 'expense',
        srcId: e.id,
      });
    }
  }

  for (const pu of db.purchases || []) {
    const amount = getPurchaseTotal(pu);
    if (amount > 0) {
      entries.push({
        date: pu.date || '',
        desc: `Purchase - ${pu.supplier || 'Supplier'} (Inv ${pu.invoiceNo || '-'})`,
        ref: `Purchase Inv ${pu.invoiceNo || '-'}`,
        mode: pu.mode || 'Bank',
        credit: 0,
        debit: amount,
      });
    }
  }

  for (const l of db.loans || []) {
    const amount = Number(l.amount || 0);
    if (amount > 0 && (l.mode || 'Bank') !== 'Cash') {
      const isRec = (l.type || 'Loan Received') === 'Loan Received';
      entries.push({
        date: l.date || '',
        desc: `${isRec ? 'Loan Received' : 'Loan Repayment'} - ${l.bank || 'Bank'}${
          l.ref ? ` (${l.ref})` : ''
        }${l.note ? ` - ${l.note}` : ''}`,
        ref: l.ref ? `Loan ${l.ref}` : isRec ? 'Loan Received' : 'Loan Repayment',
        mode: l.mode || 'Bank',
        credit: isRec ? amount : 0,
        debit: isRec ? 0 : amount,
        src: 'loan',
        srcId: l.id,
      });
    }
  }

  for (const v of db.vouchers || []) {
    const amount = Number(v.amount || 0);
    if (amount > 0 && (v.mode || 'Bank') !== 'Cash') {
      const isRec = (v.type || 'Received Voucher') === 'Received Voucher';
      entries.push({
        date: v.date || '',
        desc: `${isRec ? 'Received Voucher' : 'Paid Voucher'} - ${v.party || '-'} (${
          v.category || (isRec ? 'Receipt' : 'Payment')
        })${v.note ? ` - ${v.note}` : ''}`,
        ref: v.ref ? `Voucher ${v.ref}` : isRec ? 'Received Voucher' : 'Paid Voucher',
        mode: v.mode || 'Bank',
        credit: isRec ? amount : 0,
        debit: isRec ? 0 : amount,
        src: 'voucher',
        srcId: v.id,
      });
    }
  }

  entries.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  return entries;
}

export function buildCashBookEntries(db: BillingDatabase): BookEntry[] {
  const entries: BookEntry[] = [];

  for (const e of db.expenses || []) {
    const amount = Number(e.amount || 0);
    const isSamiksha = (e.paidBy || '').toLowerCase().includes('samiksha');
    if (amount > 0 && !isSamiksha) {
      entries.push({
        date: e.date || '',
        desc: `${e.category || 'Expense'}: ${e.desc || ''} (Paid to ${e.paidTo || '-'} | Paid By ${
          e.paidBy || '-'
        })`,
        ref: 'Expense Voucher',
        mode: e.mode || 'Cash',
        paidBy: e.paidBy,
        credit: 0,
        debit: amount,
        src: 'expense',
        srcId: e.id,
      });
    }
  }

  for (const l of db.loans || []) {
    const amount = Number(l.amount || 0);
    if (amount > 0 && (l.mode || 'Bank') === 'Cash') {
      const isRec = (l.type || 'Loan Received') === 'Loan Received';
      entries.push({
        date: l.date || '',
        desc: `${isRec ? 'Loan Received (Cash)' : 'Loan Repayment (Cash)'} - ${
          l.bank || 'Bank'
        }${l.ref ? ` (${l.ref})` : ''}${l.note ? ` - ${l.note}` : ''}`,
        ref: l.ref ? `Loan ${l.ref}` : isRec ? 'Loan Received' : 'Loan Repayment',
        mode: 'Cash',
        credit: isRec ? amount : 0,
        debit: isRec ? 0 : amount,
        src: 'loan',
        srcId: l.id,
      });
    }
  }

  for (const v of db.vouchers || []) {
    const amount = Number(v.amount || 0);
    if (amount > 0 && (v.mode || 'Bank') === 'Cash') {
      const isRec = (v.type || 'Received Voucher') === 'Received Voucher';
      const paidByTag =
        !isRec && v.paidBy && v.paidBy.trim() ? ` | Paid By ${v.paidBy.trim()}` : '';
      entries.push({
        date: v.date || '',
        desc: `${isRec ? 'Received Voucher (Cash)' : 'Paid Voucher (Cash)'} - ${
          v.party || '-'
        } (${v.category || (isRec ? 'Receipt' : 'Payment')}${paidByTag})${
          v.note ? ` - ${v.note}` : ''
        }`,
        ref: v.ref ? `Voucher ${v.ref}` : isRec ? 'Received Voucher' : 'Paid Voucher',
        mode: 'Cash',
        paidBy: v.paidBy,
        credit: isRec ? amount : 0,
        debit: isRec ? 0 : amount,
        src: 'voucher',
        srcId: v.id,
      });
    }
  }

  entries.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  return entries;
}

export interface PartnerLoanEntry {
  date: string;
  party: string;
  paidTo: string;
  cat: string;
  desc: string;
  mode: string;
  amount: number;
  srcId?: string;
}

export function getPartnerLoanEntries(expenses: ExpenseRecord[]): PartnerLoanEntry[] {
  const out: PartnerLoanEntry[] = [];
  for (const e of expenses || []) {
    const by = String(e.paidBy || '').trim();
    const amt = Number(e.amount || 0);
    if (!isPartnerPaidBy(by) || amt <= 0) continue;
    out.push({
      date: e.date || '',
      party: by,
      paidTo: e.paidTo || '-',
      cat: e.category || '',
      desc: e.desc || '',
      mode: e.mode || 'Cash',
      amount: amt,
      srcId: e.id,
    });
  }
  return out;
}

export interface PartnerLoanSummaryRow {
  party: string;
  payments: number;
  received: number;
  repaid: number;
  balance: number;
}

export function buildPartnerLoanSummary(db: BillingDatabase): {
  rows: PartnerLoanSummaryRow[];
  totalPayments: number;
  totalReceived: number;
  totalRepaid: number;
  totalBalance: number;
} {
  const list = getPartnerLoanEntries(db.expenses || []).sort((a, b) =>
    String(a.date).localeCompare(String(b.date))
  );
  const map: Record<string, { party: string; n: number; rec: number; paid: number }> = {};

  for (const x of list) {
    if (!map[x.party]) map[x.party] = { party: x.party, n: 0, rec: 0, paid: 0 };
    map[x.party].n += 1;
    map[x.party].rec += x.amount;
  }

  for (const v of db.vouchers || []) {
    const amt = Number(v.amount || 0);
    const by = String(v.paidBy || '').trim();
    if (
      amt > 0 &&
      (v.mode || 'Bank') === 'Cash' &&
      (v.type || 'Received Voucher') === 'Paid Voucher' &&
      isPartnerPaidBy(by)
    ) {
      if (!map[by]) map[by] = { party: by, n: 0, rec: 0, paid: 0 };
      map[by].n += 1;
      map[by].rec += amt;
    }
  }

  for (const l of db.loans || []) {
    const k = (l.bank || '').trim();
    if (map[k] && l.type === 'Loan Repayment') {
      map[k].paid += Number(l.amount || 0);
    }
  }

  for (const e of db.expenses || []) {
    const k = (e.paidTo || '').trim();
    if (!map[k]) continue;
    const c = (e.category || '').trim().toLowerCase();
    const d = (e.desc || '').toLowerCase();
    const isLoanExp = c === 'bank loan' || d.includes('emi') || d.includes('loan');
    const isRecv = d.includes('loan received') || d.includes('loan taken');
    if (isLoanExp && !isRecv) {
      map[k].paid += Number(e.amount || 0);
    }
  }

  for (const v of db.vouchers || []) {
    const k = (v.party || '').trim();
    if (
      map[k] &&
      v.type === 'Paid Voucher' &&
      String(v.category || '').toLowerCase().includes('loan')
    ) {
      map[k].paid += Number(v.amount || 0);
    }
  }

  const rows: PartnerLoanSummaryRow[] = Object.values(map).map((m) => ({
    party: m.party,
    payments: m.n,
    received: m.rec,
    repaid: m.paid,
    balance: m.rec - m.paid,
  }));

  return {
    rows,
    totalPayments: rows.reduce((s, r) => s + r.payments, 0),
    totalReceived: rows.reduce((s, r) => s + r.received, 0),
    totalRepaid: rows.reduce((s, r) => s + r.repaid, 0),
    totalBalance: rows.reduce((s, r) => s + r.balance, 0),
  };
}

export interface PartyLedgerEntry {
  date: string;
  party: string;
  desc: string;
  mode: string;
  book: string;
  rec: number;
  paid: number;
  src?: 'loan' | 'voucher' | 'expense';
  srcId?: string;
}

export interface PartySummaryRow {
  party: string;
  gave: number;
  returned: number;
  balance: number;
  lastDate: string;
}

export function buildPartyLedger(db: BillingDatabase): {
  entries: PartyLedgerEntry[];
  parties: PartySummaryRow[];
  totalReceived: number;
  totalRepaid: number;
  totalBalance: number;
} {
  const entries: PartyLedgerEntry[] = [];

  for (const l of db.loans || []) {
    const amt = Number(l.amount || 0);
    if (amt <= 0) continue;
    const isRec = (l.type || 'Loan Received') === 'Loan Received';
    entries.push({
      date: l.date || '',
      party: (l.bank || '-').trim(),
      desc: `${isRec ? 'Loan Received' : 'Loan Repayment / EMI'}${l.ref ? ` (${l.ref})` : ''}${
        l.note ? ` - ${l.note}` : ''
      }`,
      mode: l.mode || 'Bank',
      book: l.mode === 'Cash' ? 'Cash Book' : 'Bank Book',
      rec: isRec ? amt : 0,
      paid: isRec ? 0 : amt,
      src: 'loan',
      srcId: l.id,
    });
  }

  for (const e of db.expenses || []) {
    const cat = (e.category || '').trim();
    const desc = (e.desc || '').trim();
    const isLoanExp =
      cat.toLowerCase() === 'bank loan' ||
      desc.toLowerCase().includes('emi') ||
      desc.toLowerCase().includes('loan');
    if (!isLoanExp) continue;
    const amt = Number(e.amount || 0);
    if (amt <= 0) continue;
    const party = (e.paidTo || '-').trim();
    const isReceived =
      desc.toLowerCase().includes('loan received') || desc.toLowerCase().includes('loan taken');
    entries.push({
      date: e.date || '',
      party,
      desc: isReceived
        ? `Expense - Bank Loan - Loan Received (${cat} - ${desc})`
        : `Expense - Bank Loan - EMI Paid (${cat} - ${desc}) Paid By: ${e.paidBy || ''}`,
      mode: e.mode || 'Bank',
      book: 'Expenses / Bank Book',
      rec: isReceived ? amt : 0,
      paid: isReceived ? 0 : amt,
      src: 'expense',
      srcId: e.id,
    });
  }

  const loanParties = (db.loans || []).map((l) => (l.bank || '').trim().toLowerCase());
  for (const v of db.vouchers || []) {
    const amt = Number(v.amount || 0);
    if (amt <= 0) continue;
    const cat = (v.category || '').toLowerCase();
    const isLoanV =
      cat.includes('loan') ||
      cat.includes('emi') ||
      loanParties.includes((v.party || '').trim().toLowerCase());
    if (isLoanV) {
      const book = v.mode === 'Cash' ? 'Cash Book' : 'Bank Book';
      const label =
        v.category === 'Loan Voucher'
          ? 'Loan Voucher - '
          : v.mode === 'Cash'
          ? 'Cash Voucher - '
          : 'Bank Voucher - ';
      const isRec = (v.type || 'Received Voucher') === 'Received Voucher';
      entries.push({
        date: v.date || '',
        party: (v.party || '-').trim(),
        desc: isRec
          ? `${label}Received from ${v.party || '-'}${v.ref ? ` (${v.ref})` : ''}${
              v.note ? ` - ${v.note}` : ''
            }`
          : `${label}Paid to ${v.party || '-'} (${v.category || ''})${
              v.ref ? ` (${v.ref})` : ''
            }${v.note ? ` - ${v.note}` : ''}`,
        mode: v.mode || 'Bank',
        book,
        rec: isRec ? amt : 0,
        paid: isRec ? 0 : amt,
        src: 'voucher',
        srcId: v.id,
      });
    }

    // Cash Book payment made by a partner/person (e.g. Upendra, Nirmala) -> show in their loan account
    const paidBy = String(v.paidBy || '').trim();
    if (
      (v.mode || 'Bank') === 'Cash' &&
      (v.type || 'Received Voucher') === 'Paid Voucher' &&
      isPartnerPaidBy(paidBy)
    ) {
      entries.push({
        date: v.date || '',
        party: paidBy,
        desc: `Paid by ${paidBy} via Cash Book (${v.category || 'Payment'} - to ${
          v.party || '-'
        })${v.note ? ` - ${v.note}` : ''} - Loan Received`,
        mode: 'Cash',
        book: 'Cash Book',
        rec: amt,
        paid: 0,
        src: 'voucher',
        srcId: v.id,
      });
    }
  }

  for (const x of getPartnerLoanEntries(db.expenses || [])) {
    entries.push({
      date: x.date,
      party: x.party,
      desc: `Paid by ${x.party} for ${x.cat}${x.desc ? ` - ${x.desc}` : ''} (to ${
        x.paidTo
      }) - Loan Received`,
      mode: x.mode,
      book: 'Expenses',
      rec: x.amount,
      paid: 0,
      src: 'expense',
      srcId: x.srcId,
    });
  }

  const map: Record<string, PartySummaryRow> = {};
  for (const e of entries) {
    if (!map[e.party]) {
      map[e.party] = { party: e.party, gave: 0, returned: 0, balance: 0, lastDate: '' };
    }
    map[e.party].gave += e.rec;
    map[e.party].returned += e.paid;
    if (e.date && (!map[e.party].lastDate || e.date > map[e.party].lastDate)) {
      map[e.party].lastDate = e.date;
    }
  }
  for (const row of Object.values(map)) {
    row.balance = row.gave - row.returned;
  }

  const parties = Object.values(map).sort((a, b) => b.balance - a.balance);
  const totalReceived = entries.reduce((s, e) => s + e.rec, 0);
  const totalRepaid = entries.reduce((s, e) => s + e.paid, 0);

  return {
    entries,
    parties,
    totalReceived,
    totalRepaid,
    totalBalance: totalReceived - totalRepaid,
  };
}

export interface EmiScheduleRow {
  no: number;
  due: string;
  emi: number;
  paid: number;
  paidDate: string;
  desc: string;
}

export function getEmiScheduleForParty(
  party: string,
  loans: LoanRecord[],
  vouchers: VoucherRecord[],
  expenses: ExpenseRecord[]
) {
  const loan = [...loans]
    .filter((l) => (l.bank || '').trim() === party && (l.type || 'Loan Received') === 'Loan Received')
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))[0];

  const paidEntries: { date: string; amount: number; desc: string }[] = [];
  for (const l of loans) {
    if ((l.bank || '').trim() === party && l.type === 'Loan Repayment') {
      paidEntries.push({
        date: l.date,
        amount: Number(l.amount || 0),
        desc: `Loan Repayment${l.ref ? ` (${l.ref})` : ''}`,
      });
    }
  }
  for (const v of vouchers) {
    if ((v.party || '').trim() === party && v.type !== 'Received Voucher') {
      paidEntries.push({
        date: v.date,
        amount: Number(v.amount || 0),
        desc: `Voucher Paid${v.ref ? ` (${v.ref})` : ''}`,
      });
    }
  }
  for (const e of expenses) {
    if (
      (e.paidTo || '').trim() === party &&
      ((e.category || '').trim().toLowerCase() === 'bank loan' ||
        (e.desc || '').toLowerCase().includes('emi'))
    ) {
      paidEntries.push({
        date: e.date,
        amount: Number(e.amount || 0),
        desc: `Expense - Bank Loan EMI (${e.category} - ${e.desc})`,
      });
    }
  }
  paidEntries.sort((a, b) => String(a.date).localeCompare(String(b.date)));

  if (!loan) return null;

  const principal = Number(loan.amount || 0);
  const months = Number(loan.emiMonths || 0);
  const emiAmt = Number(loan.emiAmount || 0) || (paidEntries[0]?.amount ?? 0);
  const start = loan.emiStart || loan.date || '';

  if (!months) {
    const paidTotal = paidEntries.reduce((s, x) => s + x.amount, 0);
    return {
      loan,
      months: 0,
      emiAmt,
      rows: paidEntries.map((x, i) => ({
        no: i + 1,
        due: x.date,
        emi: emiAmt,
        paid: x.amount,
        paidDate: x.date,
        desc: x.desc,
      })),
      totalPayable: principal,
      totalInterest: 0,
      rate: 0,
      principal,
      noEmiMonths: true,
      paidTotal,
      pendingLoan: principal - paidTotal,
    };
  }

  const rows: EmiScheduleRow[] = [];
  for (let i = 1; i <= months; i++) {
    let due = '';
    if (start) {
      const d = new Date(`${start}T00:00:00`);
      d.setMonth(d.getMonth() + (i - 1));
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      due = `${y}-${m}-${dd}`;
    }
    const paid = paidEntries[i - 1] || null;
    rows.push({
      no: i,
      due,
      emi: emiAmt,
      paid: paid ? paid.amount : 0,
      paidDate: paid ? paid.date : '',
      desc: paid ? paid.desc : '',
    });
  }

  const totalPayable = emiAmt * months;
  const totalInterest = totalPayable - principal;
  const rate = principal > 0 ? (totalInterest / principal) * (12 / months) * 100 : 0;

  return {
    loan,
    months,
    emiAmt,
    rows,
    totalPayable,
    totalInterest,
    rate,
    principal,
    noEmiMonths: false,
    paidTotal: paidEntries.reduce((s, x) => s + x.amount, 0),
    pendingLoan: principal - paidEntries.reduce((s, x) => s + x.amount, 0),
  };
}
