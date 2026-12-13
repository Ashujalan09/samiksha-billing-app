export interface ShopProps {
  shopName: string;
  tagline: string;
  owner: string;
  address: string;
  landmark: string;
  mobile: string;
  altMobile: string;
  gstin: string;
  upiId: string;
  billNote: string;
  showGstin: boolean;
  logoUrl?: string;
  shopPin?: string;
}

export interface PricingSettings {
  transportPerPc: number;
  overheadPct: number;
  bestRateDiscountPct: number;
  minPrice: number;
}

export interface BookOpening {
  cash: number;
  bank: number;
}

export interface SaleItem {
  id?: string;
  item: string;
  category: string;
  qty: number;
  price: number;
}

export interface SaleRecord {
  id?: string;
  date: string;
  billNo: string;
  customer: string;
  mobile: string;
  items: SaleItem[];
  discount: number;
  received: number;
  mode: string;
}

export interface PurchaseItem {
  id?: string;
  item: string;
  category: string;
  qty: number;
  rate: number;
  gstRate: number;
  discount?: number;
}

export interface PurchaseRecord {
  id?: string;
  date: string;
  supplier: string;
  gstin: string;
  invoiceNo: string;
  mode?: string;
  items: PurchaseItem[];
  otherCharges?: number;
}

export interface ExpenseRecord {
  id?: string;
  date: string;
  paidTo: string;
  paidBy: string;
  mode: string;
  category: string;
  desc: string;
  amount: number;
  receivable?: number;
}

export interface LoanRecord {
  id?: string;
  date: string;
  type: 'Loan Received' | 'Loan Repayment';
  bank: string;
  amount: number;
  mode: string;
  ref: string;
  note: string;
  emiMonths?: number;
  emiAmount?: number;
  emiStart?: string;
}

export interface VoucherRecord {
  id?: string;
  date: string;
  type: 'Received Voucher' | 'Paid Voucher';
  party: string;
  category: string;
  amount: number;
  mode: string;
  paidBy?: string;
  ref: string;
  note: string;
}

export interface MarketCatalogItem {
  id?: string;
  cat: string;
  variety: string;
  marketStatus: string;
  wholesaleRange: string;
}

export interface ClearanceItem {
  originalSalePrice: number;
  clearancePrice: number;
  discountPct: number;
  appliedAt: string;
}

export interface CustomerProfile {
  id?: string;
  name: string;
  mobile: string;
  city?: string;
  address?: string;
  tag?: string;
  notes?: string;
}

export interface SupplierProfile {
  id?: string;
  name: string;
  contactPerson?: string;
  mobile: string;
  gstin?: string;
  city?: string;
  address?: string;
  notes?: string;
}

export interface BillingDatabase {
  sales: SaleRecord[];
  purchases: PurchaseRecord[];
  expenses: ExpenseRecord[];
  customSellRates: Record<string, number>;
  onlineRef: Record<string, number>;
  clearanceSales?: Record<string, ClearanceItem>;
  loans: LoanRecord[];
  vouchers: VoucherRecord[];
  marketCatalog: MarketCatalogItem[];
  customers?: CustomerProfile[];
  suppliers?: SupplierProfile[];
  shopProps: ShopProps;
  pricingSettings: PricingSettings;
  bookOpening: BookOpening;
}

export type TabId =
  | 'dashboard'
  | 'monthly'
  | 'sales'
  | 'receivables'
  | 'purchases'
  | 'pricing'
  | 'customers'
  | 'suppliers'
  | 'cashbook'
  | 'bankbook'
  | 'cashbank'
  | 'loans'
  | 'expenses'
  | 'planner'
  | 'reports'
  | 'formulas';
