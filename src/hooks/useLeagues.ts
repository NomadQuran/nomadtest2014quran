import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Profile } from '@/context/ProfileContext';

export interface FriendLeague {
  id: string;
  name: string;
  description: string | null;
  creator_id: string;
  invite_code: string;
  created_at: string;
  updated_at: string;
}

export interface LeagueMember {
  id: string;
  league_id: string;
  user_id: string;
  role: 'admin' | 'member';
  joined_at: string;
}

export interface LeagueMemberWithProfile extends LeagueMember {
  profile: Profile | null;
}

export const useLeagues = (userId: string | undefined) => {
  const [leagues, setLeagues] = useState<FriendLeague[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchLeagues = useCallback(async () => {
    if (!userId) {
      setLeagues([]);
      setLoading(false);
      return;
    }

    try {
      // Only fetch leagues where the user is a member
      const { data: memberRows, error: memberError } = await supabase
        .from('league_members')
        .select('league_id')
        .eq('user_id', userId);

      if (memberError) throw memberError;

      const leagueIds = memberRows?.map(m => m.league_id) || [];
      if (leagueIds.length === 0) {
        setLeagues([]);
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('friend_leagues')
        .select('*')
        .in('id', leagueIds)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setLeagues(data || []);
    } catch (error) {
      console.error('Error fetching leagues:', error);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchLeagues();
  }, [fetchLeagues]);

  const createLeague = async (name: string, description?: string) => {
    if (!userId) return { error: new Error('Not authenticated'), data: null };

    try {
      // Create the league
      const { data: league, error: leagueError } = await supabase
        .from('friend_leagues')
        .insert({ name, description, creator_id: userId })
        .select()
        .single();

      if (leagueError) throw leagueError;

      // Add creator as admin member
      const { error: memberError } = await supabase
        .from('league_members')
        .insert({ league_id: league.id, user_id: userId, role: 'admin' });

      if (memberError) throw memberError;

      await fetchLeagues();
      return { error: null, data: league };
    } catch (error) {
      return { error, data: null };
    }
  };

  const joinLeagueById = async (leagueId: string) => {
    if (!userId) return { error: new Error('Not authenticated') };

    try {
      const { error: memberError } = await supabase
        .from('league_members')
        .insert({ league_id: leagueId, user_id: userId, role: 'member' });

      if (memberError) {
        if (memberError.code === '23505') {
          return { error: new Error('Already a member of this league') };
        }
        throw memberError;
      }

      await fetchLeagues();
      return { error: null };
    } catch (error) {
      return { error };
    }
  };

  const joinLeague = async (inviteCode: string) => {
    if (!userId) return { error: new Error('Not authenticated') };

    try {
      // Find league by invite code
      const { data: league, error: leagueError } = await supabase
        .from('friend_leagues')
        .select('id')
        .eq('invite_code', inviteCode.toLowerCase().trim())
        .maybeSingle();

      if (leagueError) throw leagueError;

      if (!league) {
        return { error: new Error('Invalid invite code') };
      }

      return joinLeagueById(league.id);
    } catch (error) {
      return { error };
    }
  };

  const leaveLeague = async (leagueId: string) => {
    if (!userId) return { error: new Error('Not authenticated') };

    try {
      const { error } = await supabase
        .from('league_members')
        .delete()
        .eq('league_id', leagueId)
        .eq('user_id', userId);

      if (error) throw error;

      await fetchLeagues();
      return { error: null };
    } catch (error) {
      return { error };
    }
  };

  const deleteLeague = async (leagueId: string) => {
    if (!userId) return { error: new Error('Not authenticated') };

    try {
      const { error } = await supabase
        .from('friend_leagues')
        .delete()
        .eq('id', leagueId);

      if (error) throw error;

      await fetchLeagues();
      return { error: null };
    } catch (error) {
      return { error };
    }
  };

  const getLeagueMembers = async (leagueId: string): Promise<LeagueMemberWithProfile[]> => {
    try {
      const { data: members, error: membersError } = await supabase
        .from('league_members')
        .select('*')
        .eq('league_id', leagueId);

      if (membersError) throw membersError;

      if (!members || members.length === 0) return [];

      const userIds = members.map(m => m.user_id);
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('*')
        .in('id', userIds);

      if (profilesError) throw profilesError;

      const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);

      return members.map(m => ({
        ...m,
        role: m.role as 'admin' | 'member',
        profile: profileMap.get(m.user_id) || null
      }));
    } catch (error) {
      console.error('Error fetching league members:', error);
      return [];
    }
  };

  const getLeagueLeaderboard = async (leagueId: string, period: 'weekly' | 'allTime' = 'weekly') => {
    try {
      const members = await getLeagueMembers(leagueId);
      const userIds = members.map(m => m.user_id);

      if (userIds.length === 0) return [];

      if (period === 'weekly') {
        const weekStart = getWeekStart();
        const { data: weeklyData, error } = await supabase
          .from('weekly_xp')
          .select('user_id, xp')
          .in('user_id', userIds)
          .eq('week_start', weekStart);

        if (error) throw error;

        const xpMap = new Map(weeklyData?.map(w => [w.user_id, w.xp]) || []);
        
        return members
          .map(m => ({
            ...m.profile!,
            weeklyXp: xpMap.get(m.user_id) || 0
          }))
          .filter(m => m.id)
          .sort((a, b) => b.weeklyXp - a.weeklyXp);
      } else {
        return members
          .map(m => m.profile!)
          .filter(p => p)
          .sort((a, b) => b.xp - a.xp);
      }
    } catch (error) {
      console.error('Error fetching league leaderboard:', error);
      return [];
    }
  };

  return {
    leagues,
    loading,
    createLeague,
    joinLeague,
    leaveLeague,
    deleteLeague,
    getLeagueMembers,
    getLeagueLeaderboard,
    refetch: fetchLeagues,
  };
};

function getWeekStart(): string {
  const now = new Date();
  const day = now.getDay();
  const diff = now.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(now.setDate(diff));
  monday.setHours(0, 0, 0, 0);
  return monday.toISOString().split('T')[0];
}
