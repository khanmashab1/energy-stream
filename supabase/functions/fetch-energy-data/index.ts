import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.95.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SHEET_ID = "1pwetSD96HxJCB3RoxqtnKHTT7NBEy6TDZfFu1wj9q_o";
const SHEET_GID = "2029829669"; // Your specific sheet tab
const MAX_ROWS = 200;

type Reading = {
  timestamp: string;
  voltage: number;
  current: number;
  power: number;
  energy: number;
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const supabase = supabaseUrl && supabaseServiceKey 
    ? createClient(supabaseUrl, supabaseServiceKey) 
    : null;

  // Try to fetch from Google Sheets
  try {
    const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&gid=${SHEET_GID}`;
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout
    
    const response = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; EnergyDashboard/1.0)" },
      signal: controller.signal,
    });
    
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Google Sheets returned ${response.status}`);
    }

    const csvText = await response.text();
    const lines = csvText.trim().split("\n");
    
    if (lines.length <= 1) {
      // No data, return from database if available
      if (supabase) {
        const { data } = await supabase
          .from("energy_readings")
          .select("timestamp, voltage, current, power, energy")
          .order("timestamp", { ascending: true })
          .limit(MAX_ROWS);
        
        if (data && data.length > 0) {
          return new Response(
            JSON.stringify({ data, error: null, source: "database" }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }
      
      return new Response(
        JSON.stringify({ data: [], error: null }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Parse CSV
    const readings: Reading[] = [];
    
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      const values = line.split(",").map((v) => v.trim().replace(/^"|"$/g, ""));
      
      if (values.length < 5) continue;

      const [timestampStr, voltageStr, currentStr, powerStr, energyStr] = values;

      let timestamp: string;
      try {
        let date = new Date(timestampStr);
        if (isNaN(date.getTime())) {
          // Try DD/MM/YYYY HH:MM:SS format
          const parts = timestampStr.match(/(\d+)\/(\d+)\/(\d+)\s+(\d+):(\d+):(\d+)/);
          if (!parts) continue;
          date = new Date(
            parseInt(parts[3]),
            parseInt(parts[2]) - 1,
            parseInt(parts[1]),
            parseInt(parts[4]),
            parseInt(parts[5]),
            parseInt(parts[6])
          );
        }
        timestamp = date.toISOString();
      } catch {
        continue;
      }

      const voltage = parseFloat(voltageStr);
      const current = parseFloat(currentStr);
      const power = parseFloat(powerStr);
      const energy = parseFloat(energyStr);

      if ([voltage, current, power, energy].some(Number.isNaN)) continue;

      readings.push({ timestamp, voltage, current, power, energy });
    }

    // Sort and limit
    const sortedReadings = readings
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
      .slice(-MAX_ROWS);

    // Cache to database (non-blocking)
    if (supabase && sortedReadings.length > 0) {
      supabase
        .from("energy_readings")
        .upsert(sortedReadings, { onConflict: "timestamp" })
        .then(({ error }) => {
          if (error) console.error("Cache error:", error);
        });
    }

    return new Response(
      JSON.stringify({ data: sortedReadings, error: null, source: "sheets" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (err) {
    console.error("Sheets fetch error:", err);
    
    // Fallback to database
    if (supabase) {
      const { data } = await supabase
        .from("energy_readings")
        .select("timestamp, voltage, current, power, energy")
        .order("timestamp", { ascending: true })
        .limit(MAX_ROWS);
      
      if (data && data.length > 0) {
        return new Response(
          JSON.stringify({ data, error: null, source: "database", stale: true }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }
    
    const message = err instanceof Error ? err.message : "Unknown error";
    return new Response(
      JSON.stringify({ data: [], error: message }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
