import { useState, useEffect, useCallback } from 'react';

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

const SHEET_ID = '1pwetSD96HxJCB3RoxqtnKHTT7NBEy6TDZfFu1wj9q_o';
const MAX_ROWS = 200;
const REFRESH_INTERVAL = 5000; // 5 seconds

// Parse Google Sheets published CSV format
const parseCSVData = (csvText: string): EnergyDataPoint[] => {
  const lines = csvText.trim().split('\n');
  
  // Skip header row
  if (lines.length <= 1) return [];
  
  const dataLines = lines.slice(1);
  
  return dataLines
    .map((line) => {
      // Handle CSV with potential quoted fields
      const values = line.split(',').map(v => v.trim().replace(/^"|"$/g, ''));
      
      if (values.length < 5) return null;
      
      const [timestampStr, voltageStr, currentStr, powerStr, energyStr] = values;
      
      // Parse timestamp - handle various formats
      let timestamp: Date;
      try {
        // Try parsing as ISO or standard date format
        timestamp = new Date(timestampStr);
        if (isNaN(timestamp.getTime())) {
          // Try DD/MM/YYYY HH:MM:SS format
          const parts = timestampStr.match(/(\d+)\/(\d+)\/(\d+)\s+(\d+):(\d+):(\d+)/);
          if (parts) {
            timestamp = new Date(
              parseInt(parts[3]),
              parseInt(parts[2]) - 1,
              parseInt(parts[1]),
              parseInt(parts[4]),
              parseInt(parts[5]),
              parseInt(parts[6])
            );
          } else {
            return null;
          }
        }
      } catch {
        return null;
      }
      
      const voltage = parseFloat(voltageStr);
      const current = parseFloat(currentStr);
      const power = parseFloat(powerStr);
      const energy = parseFloat(energyStr);
      
      // Validate numeric values
      if ([voltage, current, power, energy].some(isNaN)) {
        return null;
      }
      
      return { timestamp, voltage, current, power, energy };
    })
    .filter((point): point is EnergyDataPoint => point !== null)
    .slice(-MAX_ROWS); // Keep only recent data
};

export const useEnergyData = (): UseEnergyDataReturn => {
  const [data, setData] = useState<EnergyDataPoint[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const fetchData = useCallback(async () => {
    try {
      // Use Google Sheets published CSV format (no API key needed for public sheets)
      const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=0`;
      
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch data: ${response.status} ${response.statusText}`);
      }
      
      const csvText = await response.text();
      const parsedData = parseCSVData(csvText);
      
      if (parsedData.length === 0) {
        throw new Error('No valid data found in the spreadsheet');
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
