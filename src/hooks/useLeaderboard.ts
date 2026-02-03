import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Profile } from '@/context/ProfileContext';

export interface WeeklyLeaderboardEntry {
  user_id: string;
  xp: number;
  week_start: string;
  profile: Profile | null;
}

export const useLeaderboard = (userId?: string) => {
  const [leaderboard, setLeaderboard] = useState<Profile[]>([]);
  const [weeklyLeaderboard, setWeeklyLeaderboard] = useState<WeeklyLeaderboardEntry[]>([]);
  const [friendsLeaderboard, setFriendsLeaderboard] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [weeklyLoading, setWeeklyLoading] = useState(true);
  const [friendsLoading, setFriendsLoading] = useState(true);

  const getWeekStart = () => {
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(now.setDate(diff));
    return monday.toISOString().split('T')[0];
  };

  const fetchLeaderboard = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('xp', { ascending: false })
        .limit(50);

      if (error) throw error;
      setLeaderboard(data || []);
    } catch (error) {
      console.error('Error fetching leaderboard:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchWeeklyLeaderboard = useCallback(async () => {
    try {
      const weekStart = getWeekStart();
      
      const { data: weeklyData, error: weeklyError } = await supabase
        .from('weekly_xp')
        .select('user_id, xp, week_start')
        .eq('week_start', weekStart)
        .order('xp', { ascending: false })
        .limit(50);

      if (weeklyError) throw weeklyError;

      if (weeklyData && weeklyData.length > 0) {
        const userIds = weeklyData.map(w => w.user_id);
        const { data: profiles, error: profilesError } = await supabase
          .from('profiles')
          .select('*')
          .in('id', userIds);

        if (profilesError) throw profilesError;

        const enrichedData = weeklyData.map(w => ({
          ...w,
          profile: profiles?.find(p => p.id === w.user_id) || null
        }));

        setWeeklyLeaderboard(enrichedData);
      } else {
        setWeeklyLeaderboard([]);
      }
    } catch (error) {
      console.error('Error fetching weekly leaderboard:', error);
    } finally {
      setWeeklyLoading(false);
    }
  }, []);

  const fetchFriendsLeaderboard = useCallback(async () => {
    if (!userId) {
      setFriendsLeaderboard([]);
      setFriendsLoading(false);
      return;
    }

    try {
      // Get who the user follows
      const { data: followData, error: followError } = await supabase
        .from('user_follows')
        .select('following_id')
        .eq('follower_id', userId);

      if (followError) throw followError;

      const friendIds = followData?.map(f => f.following_id) || [];
      
      // Include the current user in friends leaderboard
      const allIds = [...friendIds, userId];

      if (allIds.length > 0) {
        const { data: profiles, error: profilesError } = await supabase
          .from('profiles')
          .select('*')
          .in('id', allIds)
          .order('xp', { ascending: false });

        if (profilesError) throw profilesError;
        setFriendsLeaderboard(profiles || []);
      } else {
        setFriendsLeaderboard([]);
      }
    } catch (error) {
      console.error('Error fetching friends leaderboard:', error);
    } finally {
      setFriendsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchLeaderboard();
    fetchWeeklyLeaderboard();
  }, [fetchLeaderboard, fetchWeeklyLeaderboard]);

  useEffect(() => {
    fetchFriendsLeaderboard();
  }, [fetchFriendsLeaderboard]);

  return { 
    leaderboard, 
    weeklyLeaderboard,
    friendsLeaderboard,
    loading, 
    weeklyLoading,
    friendsLoading,
    refetch: fetchLeaderboard,
    refetchWeekly: fetchWeeklyLeaderboard,
    refetchFriends: fetchFriendsLeaderboard
  };
};
