import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const SHEET_ID = '1pwetSD96HxJCB3RoxqtnKHTT7NBEy6TDZfFu1wj9q_o';

// Simple in-memory cache
let cachedData: any = null;
let cacheTimestamp: number = 0;
const CACHE_DURATION_MS = 5000; // Cache for 5 seconds to reduce API calls

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Return cached data if still valid
    const now = Date.now();
    if (cachedData && (now - cacheTimestamp) < CACHE_DURATION_MS) {
      return new Response(
        JSON.stringify({ data: cachedData, error: null, cached: true }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Use Google Visualization API for public sheets with timeout
    const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&gid=0`;
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000); // 8 second timeout
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; EnergyDashboard/1.0)',
      },
      signal: controller.signal,
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      // If rate limited, return cached data or throw
      if (response.status === 429) {
        if (cachedData) {
          return new Response(
            JSON.stringify({ data: cachedData, error: null, rateLimited: true }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        throw new Error('Rate limited by Google Sheets. Please wait a moment and try again.');
      }
      throw new Error(`Failed to fetch from Google Sheets: ${response.status} ${response.statusText}`);
    }
    
    const csvText = await response.text();
    
    // Parse CSV data
    const lines = csvText.trim().split('\n');
    
    if (lines.length <= 1) {
      return new Response(
        JSON.stringify({ data: [], error: null }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const dataLines = lines.slice(1); // Skip header
    const MAX_ROWS = 200;
    
    const parsedData = dataLines
      .map((line) => {
        const values = line.split(',').map(v => v.trim().replace(/^"|"$/g, ''));
        
        if (values.length < 5) return null;
        
        const [timestampStr, voltageStr, currentStr, powerStr, energyStr] = values;
        
        // Parse timestamp
        let timestamp: string;
        try {
          let date = new Date(timestampStr);
          if (isNaN(date.getTime())) {
            // Try DD/MM/YYYY HH:MM:SS format
            const parts = timestampStr.match(/(\d+)\/(\d+)\/(\d+)\s+(\d+):(\d+):(\d+)/);
            if (parts) {
              date = new Date(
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
          timestamp = date.toISOString();
        } catch {
          return null;
        }
        
        const voltage = parseFloat(voltageStr);
        const current = parseFloat(currentStr);
        const power = parseFloat(powerStr);
        const energy = parseFloat(energyStr);
        
        if ([voltage, current, power, energy].some(isNaN)) {
          return null;
        }
        
        return { timestamp, voltage, current, power, energy };
      })
      .filter((point) => point !== null)
      .slice(-MAX_ROWS);

    // Update cache
    cachedData = parsedData;
    cacheTimestamp = Date.now();

    return new Response(
      JSON.stringify({ data: parsedData, error: null }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error fetching energy data:', error);
    
    // Return cached data if available, even if stale
    if (cachedData) {
      return new Response(
        JSON.stringify({ data: cachedData, error: null, stale: true }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    return new Response(
      JSON.stringify({ data: null, error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
