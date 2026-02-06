import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';

interface User {
  id: string;
  email: string;
  created_at: string;
  role: 'admin' | 'user';
}

interface UseAdminReturn {
  isAdmin: boolean;
  isLoading: boolean;
  users: User[];
  fetchUsers: () => Promise<void>;
  createUser: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  deleteUser: (userId: string) => Promise<{ success: boolean; error?: string }>;
  updateRole: (userId: string, role: 'admin' | 'user') => Promise<{ success: boolean; error?: string }>;
  resetPassword: (userId: string, newPassword: string) => Promise<{ success: boolean; error?: string }>;
}

export const useAdmin = (): UseAdminReturn => {
  const { user } = useAuth();
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [users, setUsers] = useState<User[]>([]);

  // Check if current user is admin
  useEffect(() => {
    const checkAdminStatus = async () => {
      if (!user) {
        setIsAdmin(false);
        setIsLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .eq('role', 'admin')
        .maybeSingle();

      setIsAdmin(!error && !!data);
      setIsLoading(false);
    };

    checkAdminStatus();
  }, [user]);

  const fetchUsers = useCallback(async () => {
    const { data, error } = await supabase.functions.invoke('admin-manage-users', {
      body: { action: 'list' },
    });

    if (!error && data?.users) {
      setUsers(data.users);
    }
  }, []);

  const createUser = useCallback(async (email: string, password: string) => {
    const { data, error } = await supabase.functions.invoke('admin-manage-users', {
      body: { action: 'create', email, password },
    });

    if (error || !data?.success) {
      return { success: false, error: data?.error || error?.message || 'Failed to create user' };
    }

    await fetchUsers();
    return { success: true };
  }, [fetchUsers]);

  const deleteUser = useCallback(async (userId: string) => {
    const { data, error } = await supabase.functions.invoke('admin-manage-users', {
      body: { action: 'delete', userId },
    });

    if (error || !data?.success) {
      return { success: false, error: data?.error || error?.message || 'Failed to delete user' };
    }

    await fetchUsers();
    return { success: true };
  }, [fetchUsers]);

  const updateRole = useCallback(async (userId: string, role: 'admin' | 'user') => {
    const { data, error } = await supabase.functions.invoke('admin-manage-users', {
      body: { action: 'update-role', userId, role },
    });

    if (error || !data?.success) {
      return { success: false, error: data?.error || error?.message || 'Failed to update role' };
    }

    await fetchUsers();
    return { success: true };
  }, [fetchUsers]);

  const resetPassword = useCallback(async (userId: string, newPassword: string) => {
    const { data, error } = await supabase.functions.invoke('admin-manage-users', {
      body: { action: 'reset-password', userId, newPassword },
    });

    if (error || !data?.success) {
      return { success: false, error: data?.error || error?.message || 'Failed to reset password' };
    }

    return { success: true };
  }, []);

  return {
    isAdmin,
    isLoading,
    users,
    fetchUsers,
    createUser,
    deleteUser,
    updateRole,
    resetPassword,
  };
};
