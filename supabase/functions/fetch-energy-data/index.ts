import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.95.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SHEET_ID = "1pwetSD96HxJCB3RoxqtnKHTT7NBEy6TDZfFu1wj9q_o";
const MAX_ROWS = 200;

// Only hit Google at most once per minute (per function instance)
const CACHE_DURATION_SECONDS = 60;

// Prevent multiple concurrent Google fetches within the same warm function instance
let inFlightFetch: Promise<Reading[]> | null = null;

type Reading = {
  timestamp: string;
  voltage: number;
  current: number;
  power: number;
  energy: number;
};

function json(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function isAbortLike(err: unknown) {
  return (
    !!err &&
    typeof err === "object" &&
    "name" in err &&
    // deno fetch aborts as DOMException sometimes
    (err as any).name === "AbortError"
  );
}

function isRateLimitedMarker(err: unknown) {
  return err instanceof Error && err.message === "RATE_LIMITED";
}

async function readDbCache(supabase: ReturnType<typeof createClient>) {
  const { data, error } = await supabase
    .from("energy_readings")
    .select("timestamp, voltage, current, power, energy")
    .order("timestamp", { ascending: true })
    .limit(MAX_ROWS);

  if (error) return { readings: null as Reading[] | null, error };
  return { readings: (data ?? []) as unknown as Reading[], error: null };
}

async function readCacheMeta(supabase: ReturnType<typeof createClient>) {
  const { data, error } = await supabase
    .from("energy_cache_meta")
    .select("id, last_fetched_at, record_count")
    .eq("id", "latest")
    .maybeSingle();

  return { meta: data, error };
}

async function fetchGoogleSheet(): Promise<Reading[]> {
  // Use Google Visualization API query to reduce payload size
  // (Assumes 5 columns: timestamp, voltage, current, power, energy)
  const tq = encodeURIComponent(`select A,B,C,D,E order by A desc limit ${MAX_ROWS}`);
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&gid=0&tq=${tq}`;

  const controller = new AbortController();
  // Sheets can be slow; give it more time before failing
  const timeoutId = setTimeout(() => controller.abort(), 45000);

  let response: Response;
  try {
    response = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; EnergyDashboard/1.0)" },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    if (response.status === 429) throw new Error("RATE_LIMITED");
    throw new Error(`Google Sheets error: ${response.status} ${response.statusText}`);
  }

  const csvText = await response.text();
  const lines = csvText.trim().split("\n");
  if (lines.length <= 1) return [];

  const parsed = lines
    .slice(1)
    .map((line) => {
      const values = line.split(",").map((v) => v.trim().replace(/^"|"$/g, ""));
      if (values.length < 5) return null;

      const [timestampStr, voltageStr, currentStr, powerStr, energyStr] = values;

      let timestamp: string;
      try {
        let date = new Date(timestampStr);
        if (isNaN(date.getTime())) {
          const parts = timestampStr.match(
            /(\d+)\/(\d+)\/(\d+)\s+(\d+):(\d+):(\d+)/
          );
          if (!parts) return null;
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
        return null;
      }

      const voltage = parseFloat(voltageStr);
      const current = parseFloat(currentStr);
      const power = parseFloat(powerStr);
      const energy = parseFloat(energyStr);
      if ([voltage, current, power, energy].some(Number.isNaN)) return null;

      return { timestamp, voltage, current, power, energy } satisfies Reading;
    })
    .filter((p): p is Reading => p !== null)
    .slice(-MAX_ROWS);

  return parsed;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !supabaseServiceKey) {
    return json({ data: null, error: "Server misconfigured" }, 500);
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  // DB-first read (also used for fallbacks)
  const [{ meta }, { readings }] = await Promise.all([
    readCacheMeta(supabase),
    readDbCache(supabase),
  ]);

  const now = Date.now();
  const lastFetchedAt = meta?.last_fetched_at ? new Date(meta.last_fetched_at).getTime() : 0;
  const cacheAgeSeconds = lastFetchedAt ? (now - lastFetchedAt) / 1000 : Infinity;

  // If cache is fresh and we have data, return immediately
  if (readings && readings.length > 0 && cacheAgeSeconds < CACHE_DURATION_SECONDS) {
    return json({ data: readings, error: null, cached: true });
  }

  // Try Google fetch; on failure, serve stale DB cache if possible
  let fresh: Reading[];
  try {
    inFlightFetch ??= fetchGoogleSheet().finally(() => {
      inFlightFetch = null;
    });
    fresh = await inFlightFetch;
  } catch (err) {
    if (readings && readings.length > 0) {
      return json({
        data: readings,
        error: null,
        stale: true,
        rateLimited: isRateLimitedMarker(err),
        aborted: isAbortLike(err),
      });
    }

    if (isRateLimitedMarker(err)) {
      return json(
        { data: null, error: "Rate limited by Google Sheets. Please wait a moment and try again." },
        429
      );
    }

    if (isAbortLike(err)) {
      return json(
        { data: null, error: "Google Sheets request timed out. Please try again." },
        504
      );
    }

    const message = err instanceof Error ? err.message : "Unknown error";
    return json({ data: null, error: message }, 500);
  }

  // Persist fresh data (upsert by timestamp) + update meta
  if (fresh.length > 0) {
    const { error: upsertErr } = await supabase
      .from("energy_readings")
      .upsert(
        fresh.map((p) => ({
          timestamp: p.timestamp,
          voltage: p.voltage,
          current: p.current,
          power: p.power,
          energy: p.energy,
        })),
        { onConflict: "timestamp" }
      );

    if (upsertErr) console.error("DB upsert failed:", upsertErr);

    await supabase.from("energy_cache_meta").upsert({
      id: "latest",
      last_fetched_at: new Date().toISOString(),
      record_count: fresh.length,
    });
  }

  return json({ data: fresh, error: null });
});
