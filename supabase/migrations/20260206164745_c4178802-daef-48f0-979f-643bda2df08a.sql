-- Create table to cache energy data from Google Sheets
CREATE TABLE public.energy_readings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  timestamp TIMESTAMPTZ NOT NULL,
  voltage NUMERIC NOT NULL,
  current NUMERIC NOT NULL,
  power NUMERIC NOT NULL,
  energy NUMERIC NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(timestamp)
);

-- Create index for faster queries
CREATE INDEX idx_energy_readings_timestamp ON public.energy_readings(timestamp DESC);

-- Create cache metadata table
CREATE TABLE public.energy_cache_meta (
  id TEXT PRIMARY KEY DEFAULT 'latest',
  last_fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  record_count INTEGER DEFAULT 0
);

-- Enable RLS
ALTER TABLE public.energy_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.energy_cache_meta ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read
CREATE POLICY "Authenticated users can read energy readings"
ON public.energy_readings FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated users can read cache meta"
ON public.energy_cache_meta FOR SELECT
TO authenticated
USING (true);

-- Allow service role to write (for edge function)
CREATE POLICY "Service role can insert energy readings"
ON public.energy_readings FOR INSERT
TO service_role
WITH CHECK (true);

CREATE POLICY "Service role can update cache meta"
ON public.energy_cache_meta FOR ALL
TO service_role
USING (true)
WITH CHECK (true);