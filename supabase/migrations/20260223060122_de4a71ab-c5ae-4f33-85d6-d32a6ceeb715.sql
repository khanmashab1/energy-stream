
-- Table to store daily energy consumption totals
CREATE TABLE public.daily_consumption (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  date DATE NOT NULL,
  device_id UUID REFERENCES public.devices(id) ON DELETE CASCADE,
  energy_start NUMERIC NOT NULL DEFAULT 0,
  energy_end NUMERIC NOT NULL DEFAULT 0,
  total_kwh NUMERIC NOT NULL DEFAULT 0,
  peak_power NUMERIC NOT NULL DEFAULT 0,
  avg_power NUMERIC NOT NULL DEFAULT 0,
  avg_voltage NUMERIC NOT NULL DEFAULT 0,
  min_voltage NUMERIC NOT NULL DEFAULT 0,
  max_voltage NUMERIC NOT NULL DEFAULT 0,
  reading_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(date, device_id)
);

-- Also allow null device_id for sheet data
CREATE UNIQUE INDEX idx_daily_consumption_date_null_device 
  ON public.daily_consumption (date) 
  WHERE device_id IS NULL;

-- Enable RLS
ALTER TABLE public.daily_consumption ENABLE ROW LEVEL SECURITY;

-- Authenticated users can read
CREATE POLICY "Authenticated users can read daily consumption"
  ON public.daily_consumption
  FOR SELECT
  USING (true);

-- Service role can insert/update (edge function)
CREATE POLICY "Service role can manage daily consumption"
  ON public.daily_consumption
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.daily_consumption;
