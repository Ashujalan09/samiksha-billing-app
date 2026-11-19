import type { PricingSettings } from '../types/billing';

export const DEFAULT_PRICING_SETTINGS: PricingSettings = {
  transportPerPc: 20,
  overheadPct: 15,
  bestRateDiscountPct: 10,
  minPrice: 29,
};

export const ONLINE_ITEM_DEFAULTS: Record<string, number> = {
  'lot saree 250': 340,
  bandani: 500,
  organza: 500,
  '3 pcs mix': 400,
  '3pcs': 650,
  '3 pcs heavy': 780,
  'cotton 60 - 60': 780,
  'colourful bra (190)': 110,
};

export const ONLINE_CAT_DEFAULTS: Record<string, number> = {
  handkerchief: 17,
  'sports bra': 90,
  'comfie bra': 90,
  'mould bra': 110,
  panty: 65,
  leggings: 190,
};

export function getPricingSettings(settings?: Partial<PricingSettings>): PricingSettings {
  return {
    transportPerPc: settings?.transportPerPc ?? DEFAULT_PRICING_SETTINGS.transportPerPc,
    overheadPct: settings?.overheadPct ?? DEFAULT_PRICING_SETTINGS.overheadPct,
    bestRateDiscountPct: settings?.bestRateDiscountPct ?? DEFAULT_PRICING_SETTINGS.bestRateDiscountPct,
    minPrice: settings?.minPrice ?? DEFAULT_PRICING_SETTINGS.minPrice,
  };
}

/**
 * Whole-word innerwear check so sarees named "Braso" are never treated as bras.
 */
export function isInnerwear(category?: string, itemName?: string): boolean {
  return /\b(bra|bras|panty|panties|inner|innerwear|underwear|brief|briefs)\b/i.test(
    `${category || ''} ${itemName || ''}`
  );
}

/**
 * Sliding margin curve:
 * - Innerwear: 42%
 * - Normal items: piecewise linear interpolation across
 *   (20, 60%), (60, 50%), (150, 40%), (300, 35%), (600, 33%), (1200, 29%)
 */
export function getSmartMargin(L: number, inner: boolean): number {
  if (inner) return 0.42;
  const K: [number, number][] = [
    [20, 0.6],
    [60, 0.5],
    [150, 0.4],
    [300, 0.35],
    [600, 0.33],
    [1200, 0.29],
  ];
  if (L <= K[0][0]) return K[0][1];
  for (let i = 1; i < K.length; i++) {
    if (L <= K[i][0]) {
      const a = K[i - 1];
      const b = K[i];
      return a[1] + (b[1] - a[1]) * ((L - a[0]) / (b[0] - a[0]));
    }
  }
  return K[K.length - 1][1];
}

export function charm9(v: number, min = 29): number {
  if (!(v > 0)) return min;
  return Math.max(min, Math.round((v + 1) / 10) * 10 - 1);
}

export function ceil9(v: number, min = 19): number {
  return Math.max(min, Math.ceil((v + 1) / 10) * 10 - 1);
}

export function floor9(v: number, min = 19): number {
  return Math.max(min, Math.floor((v + 1) / 10) * 10 - 1);
}

export function getPurchaseLineTotal(
  qty: number,
  rate: number,
  discount = 0,
  gstRate = 0
): number {
  const base = Number(qty || 0) * Number(rate || 0);
  const afterDisc = base - Number(discount || 0);
  const gst = afterDisc * (Number(gstRate || 0) / 100);
  return afterDisc + gst;
}

export function getPurchaseLineGST(
  qty: number,
  rate: number,
  discount = 0,
  gstRate = 0
): number {
  const base = Number(qty || 0) * Number(rate || 0);
  const afterDisc = base - Number(discount || 0);
  return afterDisc * (Number(gstRate || 0) / 100);
}

export function getPurchaseLineUnitNet(
  rate: number,
  qty: number,
  discount = 0,
  gstRate = 0
): number {
  const q = Number(qty || 1) || 1;
  const afterDiscPerPc = Number(rate || 0) - Number(discount || 0) / q;
  return afterDiscPerPc + afterDiscPerPc * (Number(gstRate || 0) / 100);
}

/**
 * Distributes total other charges (e.g. freight, transport, packaging, courier)
 * among all purchase item lines of a bill proportionately based on line total cost.
 * Returns an array of allocated charges matching the items array order.
 */
export function distributeOtherCharges(
  items: { qty: number; rate: number; discount?: number; gstRate: number }[],
  otherCharges = 0
): number[] {
  const oc = Number(otherCharges || 0);
  if (oc <= 0 || !items || items.length === 0) {
    return (items || []).map(() => 0);
  }

  const lineTotals = items.map((it) =>
    getPurchaseLineTotal(it.qty, it.rate, Number(it.discount || 0), it.gstRate)
  );
  const sumTotals = lineTotals.reduce((a, b) => a + b, 0);

  if (sumTotals > 0) {
    return lineTotals.map((lt) => (lt / sumTotals) * oc);
  }

  const totalQty = items.reduce((sum, it) => sum + Number(it.qty || 0), 0);
  if (totalQty > 0) {
    return items.map((it) => (Number(it.qty || 0) / totalQty) * oc);
  }

  return items.map(() => oc / items.length);
}

export interface OnlineRefInfo {
  ref: number;
  custom: boolean;
}

export function getOnlineRefInfo(
  category?: string,
  itemName?: string,
  onlineRefMap: Record<string, number> = {}
): OnlineRefInfo {
  const key = String(itemName || '').trim();
  if (key && onlineRefMap[key] !== undefined && onlineRefMap[key] !== null) {
    return { ref: Number(onlineRefMap[key]) || 0, custom: true };
  }
  const k = key.toLowerCase();
  if (ONLINE_ITEM_DEFAULTS[k]) {
    return { ref: ONLINE_ITEM_DEFAULTS[k], custom: false };
  }
  const c = String(category || '').trim().toLowerCase();
  return { ref: ONLINE_CAT_DEFAULTS[c] || 0, custom: false };
}

export interface SmartPriceInfo {
  our: number;
  flag: boolean;
  ref: number;
  floorP: number;
  target: number;
  ceiling: number;
}

export function getSmartPriceInfo(
  cost: number,
  category?: string,
  itemName?: string,
  settings?: Partial<PricingSettings>,
  onlineRefMap: Record<string, number> = {}
): SmartPriceInfo {
  const c = Number(cost || 0);
  if (c <= 0) {
    return { our: 299, flag: false, ref: 0, floorP: 299, target: 299, ceiling: Infinity };
  }
  const s = getPricingSettings(settings);
  const inner = isInnerwear(category, itemName);
  const transport = inner ? 0 : Math.min(Number(s.transportPerPc || 20), c * 0.08);
  const L = c + transport;

  let target = charm9(L / (1 - getSmartMargin(L, inner)), s.minPrice || 29);
  if (target < L + 10) target = charm9(L + 10, s.minPrice || 29);

  const floorP = ceil9(L / 0.75, 19);
  const ref = getOnlineRefInfo(category, itemName, onlineRefMap).ref;
  const prem = String(category || '').toLowerCase().includes('saree') ? 1.2 : 1.15;
  const ceiling = ref > 0 ? floor9(ref * prem, 19) : Infinity;
  const our = Math.max(floorP, Math.min(target, ceiling));

  return {
    our,
    flag: ref > 0 && floorP > ceiling,
    ref,
    floorP,
    target,
    ceiling,
  };
}

export function getSmartOurPrice(
  cost: number,
  category?: string,
  itemName?: string,
  settings?: Partial<PricingSettings>,
  onlineRefMap: Record<string, number> = {}
): number {
  return getSmartPriceInfo(cost, category, itemName, settings, onlineRefMap).our;
}

export function getBestSellingRate(
  mrp: number,
  category?: string,
  itemName?: string,
  cost = 0,
  settings?: Partial<PricingSettings>,
  onlineRefMap: Record<string, number> = {}
): number {
  const s = getPricingSettings(settings);
  if (!mrp) return 0;
  if (cost > 0 && isInnerwear(category, itemName)) {
    let o = getSmartOurPrice(cost, category, itemName, s, onlineRefMap);
    if (o >= mrp) o = mrp - 10;
    return Math.max(19, o);
  }
  const disc = Number(s.bestRateDiscountPct || 10);
  const d = String(category || '').toLowerCase().includes('wedding')
    ? Math.max(disc, 10)
    : disc;
  const raw = mrp * (1 - d / 100);
  let best = Math.max(19, Math.round(raw / 10) * 10 - 1);
  if (best >= mrp) best = mrp - 10;
  return best;
}

export function getMrpFromOurPrice(
  our: number,
  settings?: Partial<PricingSettings>
): number {
  const s = getPricingSettings(settings);
  const d = Number(s.bestRateDiscountPct || 10) / 100;
  let start = Math.ceil(((our - 5) / (1 - d)) / 10) * 10 - 1;
  if (start <= our) start = our + 10;
  let mrp = start;
  for (let i = 0; i < 6; i++) {
    if (getBestSellingRate(mrp, '', '', 0, s) === our) return mrp;
    mrp += 10;
  }
  return start;
}

export function getInnerMrp(
  cost: number,
  category?: string,
  itemName?: string,
  settings?: Partial<PricingSettings>,
  onlineRefMap: Record<string, number> = {}
): number {
  let m = Math.ceil((cost * 2 - 10) / 10) * 10 - 1;
  if (m < 49) m = 49;
  const our = getSmartOurPrice(cost, category, itemName, settings, onlineRefMap);
  if (m <= our) m = our + 10;
  return m;
}

export function getMRPFromAvgCost(
  avgCost: number,
  category?: string,
  itemName?: string,
  settings?: Partial<PricingSettings>,
  onlineRefMap: Record<string, number> = {}
): number {
  if (!avgCost || avgCost <= 0) return 299;
  if (isInnerwear(category, itemName)) {
    return getInnerMrp(avgCost, category, itemName, settings, onlineRefMap);
  }
  return getMrpFromOurPrice(
    getSmartOurPrice(avgCost, category, itemName, settings, onlineRefMap),
    settings
  );
}

export function getMRPFromPurchase(
  rate: number,
  gstRate: number,
  discount: number,
  qty: number,
  category?: string,
  itemName?: string,
  settings?: Partial<PricingSettings>,
  onlineRefMap: Record<string, number> = {}
): number {
  const unitNet = getPurchaseLineUnitNet(rate, qty, discount, gstRate);
  return getMRPFromAvgCost(unitNet, category, itemName, settings, onlineRefMap);
}

export function getRetailMarketPrice(
  unitCost: number,
  category?: string,
  itemName?: string,
  gstRate = 0,
  settings?: Partial<PricingSettings>,
  onlineRefMap: Record<string, number> = {}
): number {
  if (!unitCost || unitCost <= 0) return 299;
  const netCost = Number(unitCost) * (1 + Number(gstRate || 0) / 100);
  return getMRPFromAvgCost(netCost, category, itemName, settings, onlineRefMap);
}
