import { useState, useCallback, useRef } from 'react';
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
  const [loading, setLoading] = useState(false);
  const [weeklyLoading, setWeeklyLoading] = useState(false);
  const [friendsLoading, setFriendsLoading] = useState(false);

  // Track which tabs have been fetched to avoid refetching
  const fetchedTabs = useRef<Set<string>>(new Set());

  const getWeekStart = () => {
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(now.setDate(diff));
    return monday.toISOString().split('T')[0];
  };

  const fetchLeaderboard = useCallback(async () => {
    if (fetchedTabs.current.has('alltime')) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('xp', { ascending: false })
        .limit(50);

      if (error) throw error;
      setLeaderboard((data || []) as unknown as Profile[]);
      fetchedTabs.current.add('alltime');
    } catch (error) {
      console.error('Error fetching leaderboard:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchWeeklyLeaderboard = useCallback(async () => {
    if (fetchedTabs.current.has('weekly')) return;
    setWeeklyLoading(true);
    try {
      const weekStart = getWeekStart();
      
      const { data: weeklyData, error: weeklyError } = await supabase
        .from('weekly_xp')
        .select('user_id, xp, week_start')
        .eq('week_start', weekStart!)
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

        // O(1) profile lookup
        const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);
        const enrichedData = weeklyData.map(w => ({
          ...w,
          profile: profileMap.get(w.user_id) || null
        }));

        setWeeklyLeaderboard(enrichedData as unknown as WeeklyLeaderboardEntry[]);
      } else {
        setWeeklyLeaderboard([]);
      }
      fetchedTabs.current.add('weekly');
    } catch (error) {
      console.error('Error fetching weekly leaderboard:', error);
    } finally {
      setWeeklyLoading(false);
    }
  }, []);

  const fetchFriendsLeaderboard = useCallback(async () => {
    if (!userId) {
      setFriendsLeaderboard([]);
      return;
    }
    if (fetchedTabs.current.has('friends')) return;
    setFriendsLoading(true);

    try {
      const { data: followData, error: followError } = await supabase
        .from('user_follows')
        .select('following_id')
        .eq('follower_id', userId);

      if (followError) throw followError;

      const friendIds = followData?.map(f => f.following_id) || [];
      const allIds = [...friendIds, userId];

      if (allIds.length > 0) {
        const { data: profiles, error: profilesError } = await supabase
          .from('profiles')
          .select('*')
          .in('id', allIds)
          .order('xp', { ascending: false });

        if (profilesError) throw profilesError;
        setFriendsLeaderboard((profiles || []) as unknown as Profile[]);
      } else {
        setFriendsLeaderboard([]);
      }
      fetchedTabs.current.add('friends');
    } catch (error) {
      console.error('Error fetching friends leaderboard:', error);
    } finally {
      setFriendsLoading(false);
    }
  }, [userId]);

  return { 
    leaderboard, 
    weeklyLeaderboard,
    friendsLeaderboard,
    loading, 
    weeklyLoading,
    friendsLoading,
    refetch: fetchLeaderboard,
    refetchWeekly: fetchWeeklyLeaderboard,
    refetchFriends: fetchFriendsLeaderboard,
    // Lazy fetch triggers for tab switching
    fetchLeaderboard,
    fetchWeeklyLeaderboard,
    fetchFriendsLeaderboard,
  };
};
