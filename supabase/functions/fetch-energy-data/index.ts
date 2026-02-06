import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const SHEET_ID = '1pwetSD96HxJCB3RoxqtnKHTT7NBEy6TDZfFu1wj9q_o';
const CACHE_DURATION_SECONDS = 60; // Only fetch from Google Sheets every 60 seconds

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  try {
    // Check if we have recent cached data in database
    const { data: cacheMeta } = await supabase
      .from('energy_cache_meta')
      .select('last_fetched_at, record_count')
      .eq('id', 'latest')
      .single();

    const now = new Date();
    const cacheAge = cacheMeta 
      ? (now.getTime() - new Date(cacheMeta.last_fetched_at).getTime()) / 1000 
      : Infinity;

    // If cache is fresh, return data from database
    if (cacheAge < CACHE_DURATION_SECONDS && cacheMeta?.record_count > 0) {
      const { data: readings, error: readError } = await supabase
        .from('energy_readings')
        .select('timestamp, voltage, current, power, energy')
        .order('timestamp', { ascending: true })
        .limit(200);

      if (!readError && readings && readings.length > 0) {
        return new Response(
          JSON.stringify({ data: readings, error: null, cached: true }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Fetch fresh data from Google Sheets
    const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&gid=0`;
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000); // 15 second timeout
    
    let response;
    try {
      response = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; EnergyDashboard/1.0)' },
        signal: controller.signal,
      });
    } catch (fetchError) {
      clearTimeout(timeoutId);
      // On fetch error, try to return cached data from DB
      const { data: fallbackData } = await supabase
        .from('energy_readings')
        .select('timestamp, voltage, current, power, energy')
        .order('timestamp', { ascending: true })
        .limit(200);
      
      if (fallbackData && fallbackData.length > 0) {
        return new Response(
          JSON.stringify({ data: fallbackData, error: null, stale: true }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      throw fetchError;
    }
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      // On rate limit or error, return cached data
      if (response.status === 429) {
        const { data: fallbackData } = await supabase
          .from('energy_readings')
          .select('timestamp, voltage, current, power, energy')
          .order('timestamp', { ascending: true })
          .limit(200);
        
        if (fallbackData && fallbackData.length > 0) {
          return new Response(
            JSON.stringify({ data: fallbackData, error: null, rateLimited: true }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        throw new Error('Rate limited. Please wait and try again.');
      }
      throw new Error(`Google Sheets error: ${response.status}`);
    }
    
    const csvText = await response.text();
    const lines = csvText.trim().split('\n');
    
    if (lines.length <= 1) {
      return new Response(
        JSON.stringify({ data: [], error: null }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const dataLines = lines.slice(1);
    const parsedData = dataLines
      .map((line) => {
        const values = line.split(',').map(v => v.trim().replace(/^"|"$/g, ''));
        if (values.length < 5) return null;
        
        const [timestampStr, voltageStr, currentStr, powerStr, energyStr] = values;
        
        let timestamp: string;
        try {
          let date = new Date(timestampStr);
          if (isNaN(date.getTime())) {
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
        
        if ([voltage, current, power, energy].some(isNaN)) return null;
        
        return { timestamp, voltage, current, power, energy };
      })
      .filter((point) => point !== null)
      .slice(-200);

    // Store in database (upsert to avoid duplicates)
    if (parsedData.length > 0) {
      // Clear old data and insert new
      await supabase.from('energy_readings').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      
      await supabase.from('energy_readings').insert(
        parsedData.map(p => ({
          timestamp: p.timestamp,
          voltage: p.voltage,
          current: p.current,
          power: p.power,
          energy: p.energy,
        }))
      );

      // Update cache metadata
      await supabase.from('energy_cache_meta').upsert({
        id: 'latest',
        last_fetched_at: new Date().toISOString(),
        record_count: parsedData.length,
      });
    }

    return new Response(
      JSON.stringify({ data: parsedData, error: null }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error:', error);
    
    // Last resort: try to get any cached data
    try {
      const { data: fallbackData } = await supabase
        .from('energy_readings')
        .select('timestamp, voltage, current, power, energy')
        .order('timestamp', { ascending: true })
        .limit(200);
      
      if (fallbackData && fallbackData.length > 0) {
        return new Response(
          JSON.stringify({ data: fallbackData, error: null, stale: true }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    } catch {}
    
    return new Response(
      JSON.stringify({ data: null, error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
