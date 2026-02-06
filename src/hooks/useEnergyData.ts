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
      // Add timeout to prevent infinite loading (30 seconds to allow retries)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);
      
      const { data: responseData, error: fetchError } = await supabase.functions.invoke('fetch-energy-data');
      
      clearTimeout(timeoutId);
      
      if (fetchError) {
        throw new Error(fetchError.message);
      }
      
      if (responseData?.error) {
        throw new Error(responseData.error);
      }
      
      // Handle empty data gracefully (not an error, just waiting for data)
      if (!responseData?.data || responseData.data.length === 0) {
        // If we already have data, keep it; otherwise set empty
        if (data.length === 0) {
          setData([]);
          // Show warning if provided, otherwise generic message
          if (responseData?.warning) {
            console.log('Data warning:', responseData.warning);
          }
        }
        setError(null);
        setLastUpdated(new Date());
        return;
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
      const errorMessage = err instanceof Error 
        ? (err.name === 'AbortError' ? 'Connection timeout - please try again' : err.message)
        : 'Unknown error occurred';
      // Only set error if we don't have any existing data
      if (data.length === 0) {
        setError(errorMessage);
      }
      console.error('Error fetching energy data:', err);
    } finally {
      setIsLoading(false);
    }
  }, [data.length]);

  useEffect(() => {
    // Initial fetch
    fetchData();

    // Set up polling interval using settings
    const intervalMs = settings.refreshInterval * 1000;
    const interval = setInterval(fetchData, intervalMs);

    return () => clearInterval(interval);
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
