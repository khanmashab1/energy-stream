import { useState, useEffect, useCallback } from 'react';

export interface SlabTier {
  from: number;
  to: number | null; // null = unlimited
  rate: number;
}

interface Settings {
  powerThreshold: number;
  voltageThresholdLow: number;
  voltageThresholdHigh: number;
  dailyEnergyGoal: number;
  refreshInterval: number;
  emailNotifications: boolean;
  notificationEmail: string;
  voltageAlerts: boolean;
  energyMilestones: boolean;
  dailyBudgetWh: number;
  electricityRate: number;
  currencySymbol: string;
  budgetAlerts: boolean;
  useSlabPricing: boolean;
  slabTiers: SlabTier[];
  // Taxes & surcharges (LESCO/WAPDA-style)
  fpaPerUnit: number;
  qtaPerUnit: number;
  electricityDutyPct: number;
  gstPct: number;
  ptvFee: number;
  meterRent: number;
  financeCostPerUnit: number;
}

const DEFAULT_SLAB_TIERS: SlabTier[] = [
  { from: 1, to: 100, rate: 12 },
  { from: 101, to: 300, rate: 35 },
  { from: 301, to: null, rate: 55 },
];

const DEFAULT_SETTINGS: Settings = {
  powerThreshold: 1000,
  voltageThresholdLow: 200,
  voltageThresholdHigh: 250,
  dailyEnergyGoal: 10,
  refreshInterval: 9,
  emailNotifications: false,
  notificationEmail: '',
  voltageAlerts: true,
  energyMilestones: true,
  dailyBudgetWh: 1000,
  electricityRate: 35,
  currencySymbol: 'PKR',
  budgetAlerts: true,
  useSlabPricing: true,
  slabTiers: DEFAULT_SLAB_TIERS,
  fpaPerUnit: 0,
  qtaPerUnit: 0,
  electricityDutyPct: 1.5,
  gstPct: 18,
  ptvFee: 35,
  meterRent: 25,
  financeCostPerUnit: 0,
};

export function calculateSlabCost(units: number, slabs: SlabTier[]): { total: number; breakdown: { tier: SlabTier; units: number; cost: number }[] } {
  const sorted = [...slabs].sort((a, b) => a.from - b.from);
  let remaining = units;
  const breakdown: { tier: SlabTier; units: number; cost: number }[] = [];

  for (const slab of sorted) {
    if (remaining <= 0) break;
    const slabSize = slab.to !== null ? (slab.to - slab.from + 1) : Infinity;
    const unitsInSlab = Math.min(remaining, slabSize);
    breakdown.push({ tier: slab, units: unitsInSlab, cost: unitsInSlab * slab.rate });
    remaining -= unitsInSlab;
  }

  return { total: breakdown.reduce((s, b) => s + b.cost, 0), breakdown };
}

const STORAGE_KEY = 'energy-dashboard-settings';

export const useSettings = () => {
  const [settings, setSettings] = useState<Settings>(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const parsed = { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
        if (parsed.currencySymbol === '₹' || parsed.currencySymbol === 'Rs') {
          parsed.currencySymbol = 'PKR';
          parsed.electricityRate = 35;
        }
        if (!parsed.slabTiers) {
          parsed.slabTiers = DEFAULT_SLAB_TIERS;
        }
        return parsed;
      } catch {
        return DEFAULT_SETTINGS;
      }
    }
    return DEFAULT_SETTINGS;
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  }, [settings]);

  const updateSettings = useCallback((newSettings: Partial<Settings>) => {
    setSettings(prev => ({ ...prev, ...newSettings }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
  }, []);

  return {
    settings,
    updateSettings,
    resetSettings,
    DEFAULT_SETTINGS,
  };
};
