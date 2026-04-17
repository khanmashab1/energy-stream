import { SlabTier } from '@/hooks/useSettings';

export interface BillCharges {
  fpaPerUnit: number;        // Fuel Price Adjustment (PKR/unit)
  qtaPerUnit: number;        // Quarterly Tariff Adjustment (PKR/unit)
  electricityDutyPct: number; // % of energy cost
  gstPct: number;            // General Sales Tax %
  ptvFee: number;            // Fixed PTV/TV license fee
  meterRent: number;         // Fixed monthly meter rent
  financeCostPerUnit: number; // Financing cost (PKR/unit) — newer LESCO bills
}

export interface SlabBreakdownLine {
  tier: SlabTier;
  units: number;
  cost: number;
}

export interface BillBreakdown {
  units: number;
  // Slab calculation
  slabBreakdown: SlabBreakdownLine[];
  energyCost: number;       // Sum of slab costs (cost of units only)
  // Per-unit charges
  fpaCharges: number;
  qtaCharges: number;
  financeCost: number;
  // Subtotal before taxes
  subtotalBeforeTax: number;
  // Taxes
  electricityDuty: number;
  gst: number;
  // Fixed
  ptvFee: number;
  meterRent: number;
  // Final
  totalPayable: number;
}

export const DEFAULT_CHARGES: BillCharges = {
  fpaPerUnit: 0,
  qtaPerUnit: 0,
  electricityDutyPct: 1.5,
  gstPct: 18,
  ptvFee: 35,
  meterRent: 25,
  financeCostPerUnit: 0,
};

export function calculateSlabCostBreakdown(units: number, slabs: SlabTier[]): { total: number; breakdown: SlabBreakdownLine[] } {
  const sorted = [...slabs].sort((a, b) => a.from - b.from);
  let remaining = units;
  const breakdown: SlabBreakdownLine[] = [];

  for (const slab of sorted) {
    if (remaining <= 0) break;
    const slabSize = slab.to !== null ? (slab.to - slab.from + 1) : Infinity;
    const unitsInSlab = Math.min(remaining, slabSize);
    breakdown.push({ tier: slab, units: unitsInSlab, cost: unitsInSlab * slab.rate });
    remaining -= unitsInSlab;
  }

  return { total: breakdown.reduce((s, b) => s + b.cost, 0), breakdown };
}

export function calculateBill(
  units: number,
  slabs: SlabTier[],
  charges: BillCharges,
  flatRate?: number, // if provided, overrides slab pricing
): BillBreakdown {
  let energyCost = 0;
  let slabBreakdown: SlabBreakdownLine[] = [];

  if (flatRate !== undefined) {
    energyCost = units * flatRate;
    slabBreakdown = [{
      tier: { from: 1, to: null, rate: flatRate },
      units,
      cost: energyCost,
    }];
  } else {
    const slabResult = calculateSlabCostBreakdown(units, slabs);
    energyCost = slabResult.total;
    slabBreakdown = slabResult.breakdown;
  }

  const fpaCharges = units * charges.fpaPerUnit;
  const qtaCharges = units * charges.qtaPerUnit;
  const financeCost = units * charges.financeCostPerUnit;

  const subtotalBeforeTax = energyCost + fpaCharges + qtaCharges + financeCost;

  const electricityDuty = subtotalBeforeTax * (charges.electricityDutyPct / 100);
  const gst = (subtotalBeforeTax + electricityDuty) * (charges.gstPct / 100);

  const totalPayable = subtotalBeforeTax + electricityDuty + gst + charges.ptvFee + charges.meterRent;

  return {
    units,
    slabBreakdown,
    energyCost,
    fpaCharges,
    qtaCharges,
    financeCost,
    subtotalBeforeTax,
    electricityDuty,
    gst,
    ptvFee: charges.ptvFee,
    meterRent: charges.meterRent,
    totalPayable,
  };
}

export function formatCurrency(amount: number, symbol: string): string {
  return `${symbol} ${amount.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
