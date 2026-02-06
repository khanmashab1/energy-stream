import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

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
  isLoading: boolean;
  error: string | null;
  lastUpdated: Date | null;
  refetch: () => Promise<void>;
}

const REFRESH_INTERVAL = 5000; // 5 seconds

export const useEnergyData = (): UseEnergyDataReturn => {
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

    // Set up polling interval
    const interval = setInterval(fetchData, REFRESH_INTERVAL);

    return () => clearInterval(interval);
  }, [fetchData]);

  const latestData = data.length > 0 ? data[data.length - 1] : null;

  return {
    data,
    latestData,
    isLoading,
    error,
    lastUpdated,
    refetch: fetchData,
  };
};
