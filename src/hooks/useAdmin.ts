import { useState, useCallback, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useProfile } from '@/context/ProfileContext';

interface FlaggedUser {
  id: string;
  user_id: string;
  username: string | null;
  reason: string;
  details: Record<string, unknown>;
  status: string;
  created_at: string;
}

export const useAdmin = () => {
  const { user } = useProfile();
  const [isAdmin, setIsAdmin] = useState(false);
  const [flaggedUsers, setFlaggedUsers] = useState<FlaggedUser[]>([]);
  const [loading, setLoading] = useState(true);

  // Check admin status
  useEffect(() => {
    if (!user) { setIsAdmin(false); setLoading(false); return; }
    
    supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .maybeSingle()
      .then(({ data }) => {
        setIsAdmin(!!data);
        setLoading(false);
      });
  }, [user]);

  const fetchFlaggedUsers = useCallback(async () => {
    if (!isAdmin) return;
    const { data } = await supabase
      .from('flagged_users')
      .select('*')
      .order('created_at', { ascending: false });
    setFlaggedUsers((data || []) as FlaggedUser[]);
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) fetchFlaggedUsers();
  }, [isAdmin, fetchFlaggedUsers]);

  const banUser = useCallback(async (flagId: string, userId: string, reason: string) => {
    if (!user) return;
    // Update flag status
    await supabase
      .from('flagged_users')
      .update({ status: 'banned', reviewed_by: user.id, reviewed_at: new Date().toISOString() })
      .eq('id', flagId);
    // Insert ban
    await supabase
      .from('banned_users')
      .upsert({ user_id: userId, reason });
    // Remove from leaderboard
    await supabase.from('weekly_xp').delete().eq('user_id', userId);
    await fetchFlaggedUsers();
  }, [user, fetchFlaggedUsers]);

  const clearUser = useCallback(async (flagId: string) => {
    if (!user) return;
    await supabase
      .from('flagged_users')
      .update({ status: 'cleared', reviewed_by: user.id, reviewed_at: new Date().toISOString() })
      .eq('id', flagId);
    await fetchFlaggedUsers();
  }, [user, fetchFlaggedUsers]);

  const unbanUser = useCallback(async (userId: string) => {
    await supabase.from('banned_users').delete().eq('user_id', userId);
    // Update any flagged records too
    await supabase
      .from('flagged_users')
      .update({ status: 'cleared' })
      .eq('user_id', userId)
      .eq('status', 'banned');
    await fetchFlaggedUsers();
  }, [fetchFlaggedUsers]);

  return { isAdmin, flaggedUsers, loading, banUser, clearUser, unbanUser, refetch: fetchFlaggedUsers };
};
