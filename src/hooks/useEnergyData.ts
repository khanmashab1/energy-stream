import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useSettings } from './useSettings';

export interface EnergyDataPoint {
  timestamp: Date;
  voltage: number;
  current: number;
  power: number;
  energy: number;
}

interface UseEnergyDataReturn {
  data: EnergyDataPoint[];
  latestData: EnergyDataPoint | null;
  previousData: EnergyDataPoint | null;
  isLoading: boolean;
  error: string | null;
  lastUpdated: Date | null;
  refetch: () => Promise<void>;
}

export const useEnergyData = (): UseEnergyDataReturn => {
  const { settings } = useSettings();
  const [data, setData] = useState<EnergyDataPoint[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const { data: responseData, error: fetchError } = await supabase.functions.invoke('fetch-energy-data');
      
      if (fetchError) {
        throw new Error(fetchError.message);
      }
      
      if (responseData?.error) {
        throw new Error(responseData.error);
      }
      
      if (!responseData?.data || responseData.data.length === 0) {
        throw new Error('No valid data found in the spreadsheet');
      }
      
      // Convert ISO strings back to Date objects
      const parsedData: EnergyDataPoint[] = responseData.data.map((point: any) => ({
        ...point,
        timestamp: new Date(point.timestamp),
      }));
      
      setData(parsedData);
      setError(null);
      setLastUpdated(new Date());
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(errorMessage);
      console.error('Error fetching energy data:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    // Initial fetch
    fetchData();

    // Set up polling interval using settings
    const intervalMs = settings.refreshInterval * 1000;
    const interval = setInterval(fetchData, intervalMs);

    // Subscribe to realtime updates for immediate refresh
    const channel = supabase
      .channel('energy-readings-changes')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'energy_readings' },
        () => {
          // Immediately refetch when new data is inserted
          fetchData();
        }
      )
      .subscribe();

    return () => {
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [fetchData, settings.refreshInterval]);

  const latestData = data.length > 0 ? data[data.length - 1] : null;
  const previousData = data.length > 1 ? data[data.length - 2] : null;

  return {
    data,
    latestData,
    previousData,
    isLoading,
    error,
    lastUpdated,
    refetch: fetchData,
  };
};
