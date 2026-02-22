
-- Create devices table to track connected ESP32s
CREATE TABLE public.devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL DEFAULT 'ESP32 Device',
  device_key text NOT NULL DEFAULT encode(gen_random_bytes(16), 'hex'),
  connection_type text NOT NULL DEFAULT 'serial' CHECK (connection_type IN ('serial', 'wifi')),
  status text NOT NULL DEFAULT 'offline' CHECK (status IN ('online', 'offline')),
  last_seen_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(device_key)
);

-- Add optional device_id to energy_readings (nullable to not break existing data)
ALTER TABLE public.energy_readings ADD COLUMN device_id uuid REFERENCES public.devices(id) ON DELETE SET NULL;

-- Enable RLS
ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;

-- Users can manage their own devices
CREATE POLICY "Users can view their own devices"
ON public.devices FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own devices"
ON public.devices FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own devices"
ON public.devices FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own devices"
ON public.devices FOR DELETE
USING (auth.uid() = user_id);

-- Allow service role to update device status (from edge function)
CREATE POLICY "Service role can manage devices"
ON public.devices FOR ALL
USING (true)
WITH CHECK (true);
