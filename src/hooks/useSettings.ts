import { useState, useEffect, useCallback } from 'react';

interface Settings {
  powerThreshold: number;
  refreshInterval: number; // in seconds
  emailNotifications: boolean;
  notificationEmail: string;
}

const DEFAULT_SETTINGS: Settings = {
  powerThreshold: 1000,
  refreshInterval: 5,
  emailNotifications: false,
  notificationEmail: '',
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
