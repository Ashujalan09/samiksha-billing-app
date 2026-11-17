import React from 'react';

const CARDS = [
  {
    title: '1. Purchase Total — Every Purchase',
    code: 'Total = (Qty × Basic Price − Discount) + GST',
    body: 'GST is calculated only on the discounted price. Example: 10 × ₹500 = ₹5,000 − ₹500 discount = ₹4,500 + 5% GST (₹225) = ₹4,725.',
  },
  {
    title: '2. Our Price Formula — Market-Checked Pricing (FINAL)',
    code: 'Our Price = max(Floor, min(Target, Ceiling))',
    body: 'Landed Cost (L) = Purchase Cost (after discount, with GST) + Transport (smaller of ₹20 or 8% of cost; 0 for Bra/Panty). Target = L ÷ (1 − Sliding Margin): ₹20 → 60% | ₹60 → 50% | ₹150 → 40% | ₹300 → 35% | ₹600 → 33% | ₹1,200 → 29% | Bra/Panty → 42%. Ceiling = Online Price × 1.15 (Sarees × 1.20), rounded down to 9. Floor = L ÷ 0.75 (25% min margin), rounded up to 9. Red ⚠ shows when Floor > Ceiling.',
  },
  {
    title: '3. MRP on Label & Bra/Panty Exception',
    code: 'Normal: MRP = Our Price + ~10% (ending in 9) | Bra/Panty: Cost × 2 − 10 (min ₹49)',
    body: 'Customer sees about 10% saving on normal labels. Bra/Panty MRP follows the printed-MRP rule (Cost × 2 − 10, rounded up to 9, always above Our Price). Old bills and old printed labels never change when prices or formulas change.',
  },
  {
    title: '4. Innerwear Detection Rule',
    code: 'Whole words only: bra, bras, panty, panties, inner, innerwear, underwear, brief, briefs',
    body: 'A saree named "Braso" is NOT treated as innerwear because "bra" is only part of the word.',
  },
  {
    title: '5. Cash Book vs Bank Book',
    code: 'Samiksha = Bank Book | Other Person = Cash Book',
    body: 'All Sale Collections (Cash + UPI + Online) and all payments by Samiksha Ladies Fashion go to Bank Book. Payments made by another person (e.g., Upendra Rana, Nirmala Shrungare) go to Cash Book and auto-count as Loan Received from that person.',
  },
  {
    title: '6. Loan Register & Shriram EMI Rule',
    code: 'Paid By ≠ Samiksha & ≠ Bank Book → Loan Received',
    body: 'Repayments count Loan page repayments, Loan vouchers, and Expenses paid to that party with Bank Loan / EMI / Loan. The Shriram EMI (₹9,785) paid by Upendra intentionally counts twice: reduces Shriram Finance balance and adds to Upendra’s loan.',
  },
];

export const FormulasPage: React.FC = () => (
  <div className="space-y-3">
    <div className="bg-white rounded-xl p-5 shadow-xs border border-slate-200">
      <h3 className="text-base font-bold text-slate-900">
        Formulas & Business Rules Reference
      </h3>
      <p className="text-xs text-slate-500 mt-1">
        All formulas are applied automatically across Purchases, Stock & Prices, Billing, and Loan
        Register.
      </p>
    </div>
    {CARDS.map((c) => (
      <div
        key={c.title}
        className="bg-white rounded-xl p-4 shadow-xs border border-slate-200 space-y-1.5"
      >
        <h4 className="font-bold text-sm text-slate-900">{c.title}</h4>
        <div className="inline-block bg-slate-100 px-2.5 py-1 rounded text-xs font-bold text-slate-900">
          {c.code}
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">{c.body}</p>
      </div>
    ))}
  </div>
);
