import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Profile } from '@/context/ProfileContext';

export interface UserFollow {
  id: string;
  follower_id: string;
  following_id: string;
  created_at: string;
}

export const useFriends = (userId: string | undefined) => {
  const [following, setFollowing] = useState<Profile[]>([]);
  const [followers, setFollowers] = useState<Profile[]>([]);
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const fetchFollowing = useCallback(async () => {
    if (!userId) {
      setFollowing([]);
      setFollowingIds(new Set());
      setLoading(false);
      return;
    }

    try {
      // Get who the user follows
      const { data: followData, error: followError } = await supabase
        .from('user_follows')
        .select('following_id')
        .eq('follower_id', userId);

      if (followError) throw followError;

      const ids = followData?.map(f => f.following_id) || [];
      setFollowingIds(new Set(ids));

      if (ids.length > 0) {
        const { data: profiles, error: profilesError } = await supabase
          .from('profiles')
          .select('*')
          .in('id', ids);

        if (profilesError) throw profilesError;
        setFollowing(profiles || []);
      } else {
        setFollowing([]);
      }
    } catch (error) {
      console.error('Error fetching following:', error);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const fetchFollowers = useCallback(async () => {
    if (!userId) {
      setFollowers([]);
      return;
    }

    try {
      const { data: followerData, error: followerError } = await supabase
        .from('user_follows')
        .select('follower_id')
        .eq('following_id', userId);

      if (followerError) throw followerError;

      const ids = followerData?.map(f => f.follower_id) || [];

      if (ids.length > 0) {
        const { data: profiles, error: profilesError } = await supabase
          .from('profiles')
          .select('*')
          .in('id', ids);

        if (profilesError) throw profilesError;
        setFollowers(profiles || []);
      } else {
        setFollowers([]);
      }
    } catch (error) {
      console.error('Error fetching followers:', error);
    }
  }, [userId]);

  useEffect(() => {
    fetchFollowing();
    fetchFollowers();
  }, [fetchFollowing, fetchFollowers]);

  const follow = async (targetUserId: string) => {
    if (!userId || userId === targetUserId) return { error: new Error('Invalid follow') };

    try {
      const { error } = await supabase
        .from('user_follows')
        .insert({ follower_id: userId, following_id: targetUserId });

      if (error) throw error;

      setFollowingIds(prev => new Set([...prev, targetUserId]));
      await fetchFollowing();
      return { error: null };
    } catch (error) {
      return { error };
    }
  };

  const unfollow = async (targetUserId: string) => {
    if (!userId) return { error: new Error('Not authenticated') };

    try {
      const { error } = await supabase
        .from('user_follows')
        .delete()
        .eq('follower_id', userId)
        .eq('following_id', targetUserId);

      if (error) throw error;

      setFollowingIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(targetUserId);
        return newSet;
      });
      await fetchFollowing();
      return { error: null };
    } catch (error) {
      return { error };
    }
  };

  const isFollowing = (targetUserId: string) => followingIds.has(targetUserId);

  return {
    following,
    followers,
    followingIds,
    loading,
    follow,
    unfollow,
    isFollowing,
    refetch: fetchFollowing,
  };
};
