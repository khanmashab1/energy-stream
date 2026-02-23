import { useState, useEffect, useCallback } from 'react';

interface Settings {
  powerThreshold: number;
  voltageThresholdLow: number;
  voltageThresholdHigh: number;
  dailyEnergyGoal: number;
  refreshInterval: number; // in seconds
  emailNotifications: boolean;
  notificationEmail: string;
  voltageAlerts: boolean;
  energyMilestones: boolean;
  // Energy budget & cost settings
  dailyBudgetWh: number;       // daily energy budget in Wh (e.g., 1000)
  electricityRate: number;     // cost per kWh in user's currency
  currencySymbol: string;      // e.g., "₹", "$", "€"
  budgetAlerts: boolean;       // alert when over budget
}

const DEFAULT_SETTINGS: Settings = {
  powerThreshold: 1000,
  voltageThresholdLow: 200,
  voltageThresholdHigh: 250,
  dailyEnergyGoal: 10, // kWh
  refreshInterval: 9,
  emailNotifications: false,
  notificationEmail: '',
  voltageAlerts: true,
  energyMilestones: true,
  dailyBudgetWh: 1000,
  electricityRate: 35,       // PKR 35 per kWh (Pakistan average)
  currencySymbol: 'PKR',
  budgetAlerts: true,
};

const STORAGE_KEY = 'energy-dashboard-settings';

export const useSettings = () => {
  const [settings, setSettings] = useState<Settings>(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const parsed = { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
        // Migrate old ₹ currency to PKR
        if (parsed.currencySymbol === '₹' || parsed.currencySymbol === 'Rs') {
          parsed.currencySymbol = 'PKR';
          parsed.electricityRate = 35;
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
