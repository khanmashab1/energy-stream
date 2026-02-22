import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useSettings } from './useSettings';
import { DataSource } from './useDataSource';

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

export const useEnergyData = (dataSource: DataSource = 'sheet'): UseEnergyDataReturn => {
  const { settings } = useSettings();
  const [data, setData] = useState<EnergyDataPoint[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const fetchFromSheet = useCallback(async () => {
    const { data: responseData, error: fetchError } = await supabase.functions.invoke('fetch-energy-data');
    
    if (fetchError) throw new Error(fetchError.message);
    if (responseData?.error) throw new Error(responseData.error);
    if (!responseData?.data || responseData.data.length === 0) {
      throw new Error('No valid data found in the spreadsheet');
    }
    
    return responseData.data.map((point: any) => ({
      ...point,
      timestamp: new Date(point.timestamp),
    }));
  }, []);

  const fetchFromDevices = useCallback(async (deviceId?: string) => {
    let query = supabase
      .from('energy_readings')
      .select('*')
      .order('timestamp', { ascending: true })
      .limit(200);

    // If a specific device ID is provided (not 'devices' which means all)
    if (deviceId && deviceId !== 'devices') {
      query = query.eq('device_id', deviceId);
    } else if (deviceId === 'devices') {
      // All device data - filter only those with device_id
      query = query.not('device_id', 'is', null);
    }

    const { data: rows, error: fetchError } = await query;
    
    if (fetchError) throw new Error(fetchError.message);
    if (!rows || rows.length === 0) {
      throw new Error('No device data found. Make sure your ESP32 is sending data.');
    }

    return rows.map((row: any) => ({
      timestamp: new Date(row.timestamp),
      voltage: Number(row.voltage),
      current: Number(row.current),
      power: Number(row.power),
      energy: Number(row.energy),
    }));
  }, []);

  const fetchData = useCallback(async () => {
    try {
      let parsedData: EnergyDataPoint[];

      if (dataSource === 'sheet') {
        parsedData = await fetchFromSheet();
      } else {
        parsedData = await fetchFromDevices(dataSource);
      }
      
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
  }, [dataSource, fetchFromSheet, fetchFromDevices]);

  useEffect(() => {
    setIsLoading(true);
    fetchData();

    const intervalMs = settings.refreshInterval * 1000;
    const interval = setInterval(fetchData, intervalMs);

    // Subscribe to realtime updates for immediate refresh
    const channel = supabase
      .channel('energy-readings-changes')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'energy_readings' },
        () => {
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
