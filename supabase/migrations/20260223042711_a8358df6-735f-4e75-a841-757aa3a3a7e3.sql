-- Drop the restrictive policies
DROP POLICY "Users can view their own devices" ON public.devices;
DROP POLICY "Users can create their own devices" ON public.devices;
DROP POLICY "Users can update their own devices" ON public.devices;
DROP POLICY "Users can delete their own devices" ON public.devices;

-- Recreate as permissive (default) policies
CREATE POLICY "Users can view their own devices" 
ON public.devices FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own devices" 
ON public.devices FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own devices" 
ON public.devices FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own devices" 
ON public.devices FOR DELETE TO authenticated
USING (auth.uid() = user_id);