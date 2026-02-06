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
  electricityRate: number; // cost per kWh
}

const DEFAULT_SETTINGS: Settings = {
  powerThreshold: 1000,
  voltageThresholdLow: 200,
  voltageThresholdHigh: 250,
  dailyEnergyGoal: 10, // kWh
  refreshInterval: 30, // 30 seconds to avoid Google Sheets rate limiting
  emailNotifications: false,
  notificationEmail: '',
  voltageAlerts: true,
  energyMilestones: true,
  electricityRate: 15, // Rs per kWh
};

const STORAGE_KEY = 'energy-dashboard-settings';

export const useSettings = () => {
  const [settings, setSettings] = useState<Settings>(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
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
