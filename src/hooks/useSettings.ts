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

// Minimum refresh interval (seconds)
// Note: even if the UI polls frequently, the backend function is cached DB-first
// so it won't hit Google Sheets on every poll.
const MIN_REFRESH_INTERVAL = 9;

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
  electricityRate: 15, // Rs per kWh
};

const STORAGE_KEY = 'energy-dashboard-settings';

export const useSettings = () => {
  const [settings, setSettings] = useState<Settings>(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const parsed = { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
        // Enforce minimum refresh interval to prevent rate limiting
        if (parsed.refreshInterval < MIN_REFRESH_INTERVAL) {
          parsed.refreshInterval = MIN_REFRESH_INTERVAL;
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
    setSettings(prev => {
      const updated = { ...prev, ...newSettings };
      // Enforce minimum refresh interval
      if (updated.refreshInterval < MIN_REFRESH_INTERVAL) {
        updated.refreshInterval = MIN_REFRESH_INTERVAL;
      }
      return updated;
    });
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
  }, []);

  return {
    settings,
    updateSettings,
    resetSettings,
    DEFAULT_SETTINGS,
    MIN_REFRESH_INTERVAL,
  };
};
