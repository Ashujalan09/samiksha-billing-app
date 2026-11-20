import { describe, expect, it } from 'vitest';
import {
  distributeOtherCharges,
  getBestSellingRate,
  getMRPFromAvgCost,
  getPurchaseLineTotal,
  getSmartPriceInfo,
  isInnerwear,
} from '../pricing';
import { buildPartnerLoanSummary, buildPartyLedger, buildStockMap, getPurchaseTotal } from '../ledger';
import { EMBEDDED_BACKUP } from '../seedData';

describe('Samiksha Pricing Engine (Brief Section 3 & 5)', () => {
  it('distributes other charges proportionately across all purchase bill lines', () => {
    const items = [
      { qty: 10, rate: 300, discount: 0, gstRate: 0 }, // 3000
      { qty: 10, rate: 100, discount: 0, gstRate: 0 }, // 1000
    ];
    // Total items cost = 4000. Other charges = 200 (e.g. freight).
    const allocated = distributeOtherCharges(items, 200);
    expect(allocated[0]).toBe(150);
    expect(allocated[1]).toBe(50);
  });

  it('allocates other charges into inventory landed cost and purchase total', () => {
    const customDb = {
      ...EMBEDDED_BACKUP,
      purchases: [
        {
          id: 'test-p1',
          date: '2026-11-19',
          supplier: 'Test Vendor',
          gstin: '',
          invoiceNo: 'INV-TEST-1',
          mode: 'Bank',
          otherCharges: 100,
          items: [
            { item: 'Custom Item A', category: 'General', qty: 10, rate: 100, gstRate: 0, discount: 0 }, // 1000 base + 50 other = 1050 / 10 = 105/pc
            { item: 'Custom Item B', category: 'General', qty: 5, rate: 200, gstRate: 0, discount: 0 },  // 1000 base + 50 other = 1050 / 5 = 210/pc
          ],
        },
      ],
      sales: [],
    };

    expect(getPurchaseTotal(customDb.purchases[0])).toBe(2100);
    const { stockMap } = buildStockMap(customDb);
    expect(stockMap['Custom Item A'].totalCost).toBe(1050);
    expect(stockMap['Custom Item A'].avgCost).toBe(105);
    expect(stockMap['Custom Item B'].totalCost).toBe(1050);
    expect(stockMap['Custom Item B'].avgCost).toBe(210);
  });
  it('detects innerwear by whole word only (Braso saree is NOT innerwear)', () => {
    expect(isInnerwear('Saree', 'Braso')).toBe(false);
    expect(isInnerwear('Sports Bra', '777 Bra 28/40 (150)')).toBe(true);
    expect(isInnerwear('Panty', 'Elini Pla 8090')).toBe(true);
    expect(isInnerwear('Mould Bra', 'Colourful Bra (190)')).toBe(true);
  });

  it('computes Purchase Total = (Qty * Rate - Discount) + GST on discounted price', () => {
    // Brief & Formulas tab example: 10 * 500 - 500 = 4500 + 5% (225) = 4725
    expect(getPurchaseLineTotal(10, 500, 500, 5)).toBe(4725);
  });

  it('matches all 13 benchmark items from Section 5 of the brief', () => {
    const { stockMap } = buildStockMap(EMBEDDED_BACKUP);

    // 1. Handkerchief 1400 Blossom / 500 Scare / 1350 Gopica: MRP 29, Our Price 19
    expect(stockMap['1400 Blosoom'].mrp).toBe(29);
    expect(stockMap['1400 Blosoom'].ourPrice).toBe(19);
    expect(stockMap['500 Scare'].mrp).toBe(29);
    expect(stockMap['500 Scare'].ourPrice).toBe(19);
    expect(stockMap['1350 Gopica Satin'].mrp).toBe(29);
    expect(stockMap['1350 Gopica Satin'].ourPrice).toBe(19);

    // 2. Handkerchief O G 2500 / 2600: MRP 39, Our Price 29
    expect(stockMap['O G 2500'].mrp).toBe(39);
    expect(stockMap['O G 2500'].ourPrice).toBe(29);
    expect(stockMap['O G 2600'].mrp).toBe(39);
    expect(stockMap['O G 2600'].ourPrice).toBe(29);

    // 3. 777 Bra, Tulip Bra: MRP 139, Our Price 109
    expect(stockMap['777 Bra 28/40 (150)'].mrp).toBe(139);
    expect(stockMap['777 Bra 28/40 (150)'].ourPrice).toBe(109);
    expect(stockMap['Tulip Bra 28-40 (150)'].mrp).toBe(139);
    expect(stockMap['Tulip Bra 28-40 (150)'].ourPrice).toBe(109);

    // 4. 999 Bra: MRP 149, Our Price 109
    expect(stockMap['999 Bra 28/40 (155)'].mrp).toBe(149);
    expect(stockMap['999 Bra 28/40 (155)'].ourPrice).toBe(109);

    // 5. Colourful Bra (mould): MRP 189, Our Price 129
    expect(stockMap['Colourful Bra (190)'].mrp).toBe(189);
    expect(stockMap['Colourful Bra (190)'].ourPrice).toBe(129);

    // 6. Elini Panty: MRP 99, Our Price 79
    expect(stockMap['Elini Pla 8090'].mrp).toBe(99);
    expect(stockMap['Elini Pla 8090'].ourPrice).toBe(79);

    // 7. Swifee Ankle Leggings: MRP 319, Our Price 289
    expect(stockMap['Swifee Ankle Free Size'].mrp).toBe(319);
    expect(stockMap['Swifee Ankle Free Size'].ourPrice).toBe(289);

    // 8. Lot Saree 250: MRP 439, Our Price 399
    expect(stockMap['Lot Saree 250'].mrp).toBe(439);
    expect(stockMap['Lot Saree 250'].ourPrice).toBe(399);

    // 9. Bandani, Organza: MRP 669, Our Price 599
    expect(stockMap['Bandani'].mrp).toBe(669);
    expect(stockMap['Bandani'].ourPrice).toBe(599);
    expect(stockMap['Organza'].mrp).toBe(669);
    expect(stockMap['Organza'].ourPrice).toBe(599);

    // 10. 3 PCs Mix: MRP 509, Our Price 459
    expect(stockMap['3 PCs Mix'].mrp).toBe(509);
    expect(stockMap['3 PCs Mix'].ourPrice).toBe(459);

    // 11. 3PCs: MRP 819, Our Price 739
    expect(stockMap['3PCs'].mrp).toBe(819);
    expect(stockMap['3PCs'].ourPrice).toBe(739);

    // 12. 3 PCs Heavy, Cotton 60-60: MRP 989, Our Price 889
    expect(stockMap['3 PCs Heavy'].mrp).toBe(989);
    expect(stockMap['3 PCs Heavy'].ourPrice).toBe(889);
    expect(stockMap['Cotton 60 - 60'].mrp).toBe(989);
    expect(stockMap['Cotton 60 - 60'].ourPrice).toBe(889);

    // 13. Saree 2 (no online price): MRP 1159, Our Price 1039
    expect(stockMap['Saree 2'].mrp).toBe(1159);
    expect(stockMap['Saree 2'].ourPrice).toBe(1039);
  });

  it('triggers Floor > Ceiling warning flag when online price is below minimum margin floor', () => {
    // Mould Bra cost 95, Floor = ceil9(95/0.75)=129, Online 110 * 1.15 = 126.5 -> floor9 = 119 -> Floor > Ceiling!
    const info = getSmartPriceInfo(95, 'Mould Bra', 'Colourful Bra (190)');
    expect(info.flag).toBe(true);
    expect(info.our).toBe(129);
  });

  it('respects custom online price override (0 = no limit)', () => {
    const mrp = getMRPFromAvgCost(95, 'Mould Bra', 'Colourful Bra (190)', undefined, {
      'Colourful Bra (190)': 0,
    });
    const our = getBestSellingRate(mrp, 'Mould Bra', 'Colourful Bra (190)', 95, undefined, {
      'Colourful Bra (190)': 0,
    });
    expect(our).toBe(159);
  });
});

describe('Sale Clearance Price Feature', () => {
  it('applies clearance price over active sale price and preserves original sale price', () => {
    const testDb = {
      ...EMBEDDED_BACKUP,
      purchases: [
        {
          id: 'p-clearance-1',
          date: '2026-11-20',
          supplier: 'Test Supplier',
          gstin: '',
          invoiceNo: 'CLR-01',
          mode: 'Cash',
          items: [
            { item: 'Summer Kurti 2026', category: 'Kurti', qty: 20, rate: 100, gstRate: 0 },
          ],
        },
      ],
      customSellRates: { 'Summer Kurti 2026': 199 },
      clearanceSales: {
        'Summer Kurti 2026': {
          originalSalePrice: 179,
          clearancePrice: 139,
          discountPct: 22,
          appliedAt: '2026-11-20T10:00:00Z',
        },
      },
    };

    const { stockMap } = buildStockMap(testDb);
    const item = stockMap['Summer Kurti 2026'];

    expect(item).toBeDefined();
    expect(item.mrp).toBe(199);
    expect(item.isClearance).toBe(true);
    expect(item.ourPrice).toBe(139); // Clearance price becomes the active ourPrice
    expect(item.originalSalePrice).toBe(179);
    expect(item.clearanceDiscountPct).toBe(22);
    expect(item.profitUnit).toBe(139 - 100); // 39 profit based on 100 avgCost
  });

  it('restores original sale price when clearance is reverted', () => {
    const testDb = {
      ...EMBEDDED_BACKUP,
      purchases: [
        {
          id: 'p-clearance-2',
          date: '2026-11-20',
          supplier: 'Test Supplier',
          gstin: '',
          invoiceNo: 'CLR-02',
          mode: 'Cash',
          items: [
            { item: 'Designer Saree Blue', category: 'Saree', qty: 10, rate: 500, gstRate: 0 },
          ],
        },
      ],
      customSellRates: { 'Designer Saree Blue': 999 },
      clearanceSales: {}, // Reverted / cleared
    };

    const { stockMap } = buildStockMap(testDb);
    const item = stockMap['Designer Saree Blue'];

    expect(item.isClearance).toBe(false);
    expect(item.originalSalePrice).toBe(item.ourPrice);
    expect(item.clearanceDiscountPct).toBeUndefined();
  });
});

describe('Samiksha Loan Register (Brief Section 7)', () => {
  it('matches individual loan balances and Shriram Finance balance on 16 Nov 2026 data', () => {
    const partner = buildPartnerLoanSummary(EMBEDDED_BACKUP);
    const upendra = partner.rows.find((r) => r.party === 'Upendra Rana');
    const nirmala = partner.rows.find((r) => r.party === 'Nirmala Shrungare');

    expect(upendra?.payments).toBe(13);
    expect(upendra?.received).toBe(67841);
    expect(upendra?.repaid).toBe(0);
    expect(upendra?.balance).toBe(67841);

    expect(nirmala?.payments).toBe(4);
    expect(nirmala?.received).toBe(14232);
    expect(nirmala?.balance).toBe(14232);

    expect(partner.totalPayments).toBe(17);
    expect(partner.totalReceived).toBe(82073);

    const ledger = buildPartyLedger(EMBEDDED_BACKUP);
    const shriram = ledger.parties.find((p) => p.party === 'Shriram Finance');
    expect(shriram?.gave).toBe(100000);
    expect(shriram?.returned).toBe(9785);
    expect(shriram?.balance).toBe(90215);
  });
});
