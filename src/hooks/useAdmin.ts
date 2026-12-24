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

interface UserReport {
  id: string;
  reporter_id: string;
  reported_user_id: string;
  reason: string;
  details: string | null;
  status: string;
  created_at: string;
  reporter_username?: string | undefined;
  reported_username?: string | undefined;
}

export const useAdmin = () => {
  const { user } = useProfile();
  const [isAdmin, setIsAdmin] = useState(false);
  const [flaggedUsers, setFlaggedUsers] = useState<FlaggedUser[]>([]);
  const [reports, setReports] = useState<UserReport[]>([]);
  const [loading, setLoading] = useState(true);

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

  const fetchReports = useCallback(async () => {
    if (!isAdmin) return;
    const { data } = await supabase
      .from('user_reports')
      .select('*')
      .order('created_at', { ascending: false });

    if (!data) { setReports([]); return; }

    // Fetch profile names for reporters and reported users
    const allIds = [...new Set(data.flatMap(r => [r.reporter_id, r.reported_user_id]))];
    let profileMap: Record<string, string> = {};
    if (allIds.length > 0) {
      const { data: profiles } = await supabase.from('profiles').select('id, username').in('id', allIds);
      if (profiles) {
        profileMap = Object.fromEntries(profiles.map(p => [p.id, p.username || 'Unknown']));
      }
    }

    setReports(data.map(r => ({
      ...r,
      reporter_username: profileMap[r.reporter_id],
      reported_username: profileMap[r.reported_user_id],
    }))!);
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      fetchFlaggedUsers();
      fetchReports();
    }
  }, [isAdmin, fetchFlaggedUsers, fetchReports]);

  const banUser = useCallback(async (flagId: string, userId: string, reason: string) => {
    if (!user) return;
    await supabase
      .from('flagged_users')
      .update({ status: 'banned', reviewed_by: user.id, reviewed_at: new Date().toISOString() })
      .eq('id', flagId);
    await supabase.from('banned_users').upsert({ user_id: userId, reason });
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
    await supabase
      .from('flagged_users')
      .update({ status: 'cleared' })
      .eq('user_id', userId)
      .eq('status', 'banned');
    await fetchFlaggedUsers();
  }, [fetchFlaggedUsers]);

  const resolveReport = useCallback(async (reportId: string, action: 'dismissed' | 'actioned') => {
    if (!user) return;
    await supabase
      .from('user_reports')
      .update({ status: action, reviewed_by: user.id, reviewed_at: new Date().toISOString() })
      .eq('id', reportId);
    await fetchReports();
  }, [user, fetchReports]);

  const banFromReport = useCallback(async (reportId: string, userId: string, reason: string) => {
    if (!user) return;
    await supabase.from('banned_users').upsert({ user_id: userId, reason });
    await supabase.from('weekly_xp').delete().eq('user_id', userId);
    await supabase
      .from('user_reports')
      .update({ status: 'actioned', reviewed_by: user.id, reviewed_at: new Date().toISOString() })
      .eq('id', reportId);
    await fetchReports();
  }, [user, fetchReports]);

  return {
    isAdmin, flaggedUsers, reports, loading,
    banUser, clearUser, unbanUser,
    resolveReport, banFromReport,
    refetch: () => { fetchFlaggedUsers(); fetchReports(); },
  };
};
