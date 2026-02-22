import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { toast } from 'sonner';

export interface Device {
  id: string;
  name: string;
  device_key: string;
  connection_type: 'serial' | 'wifi';
  status: 'online' | 'offline';
  last_seen_at: string | null;
  created_at: string;
}

export const useDevices = () => {
  const { user } = useAuth();
  const [devices, setDevices] = useState<Device[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchDevices = useCallback(async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('devices')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setDevices((data as unknown as Device[]) || []);
    } catch (err) {
      console.error('Error fetching devices:', err);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchDevices();
  }, [fetchDevices]);

  const addDevice = async (name: string, connectionType: 'serial' | 'wifi') => {
    if (!user) return null;
    try {
      const { data, error } = await supabase
        .from('devices')
        .insert({ name, connection_type: connectionType, user_id: user.id })
        .select()
        .single();

      if (error) throw error;
      await fetchDevices();
      toast.success(`Device "${name}" added`);
      return data as unknown as Device;
    } catch (err: any) {
      toast.error('Failed to add device: ' + err.message);
      return null;
    }
  };

  const removeDevice = async (id: string) => {
    try {
      const { error } = await supabase.from('devices').delete().eq('id', id);
      if (error) throw error;
      await fetchDevices();
      toast.success('Device removed');
    } catch (err: any) {
      toast.error('Failed to remove device: ' + err.message);
    }
  };

  const updateDevice = async (id: string, updates: Partial<Pick<Device, 'name' | 'status'>>) => {
    try {
      const { error } = await supabase.from('devices').update(updates).eq('id', id);
      if (error) throw error;
      await fetchDevices();
    } catch (err: any) {
      toast.error('Failed to update device: ' + err.message);
    }
  };

  return { devices, isLoading, addDevice, removeDevice, updateDevice, refetch: fetchDevices };
};
