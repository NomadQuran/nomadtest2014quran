import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Profile } from '@/context/ProfileContext';

export interface UserFollow {
  id: string;
  follower_id: string;
  following_id: string;
  status: string;
  created_at: string;
}

export const useFriends = (userId: string | undefined) => {
  const [friends, setFriends] = useState<Profile[]>([]);
  const [pendingReceived, setPendingReceived] = useState<(UserFollow & { profile?: Profile | undefined })[]>([]);
  const [pendingSent, setPendingSent] = useState<(UserFollow & { profile?: Profile | undefined })[]>([]);
  const [friendIds, setFriendIds] = useState<Set<string>>(new Set());
  const [pendingSentIds, setPendingSentIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const fetchFriends = useCallback(async () => {
    if (!userId) {
      setFriends([]);
      setFriendIds(new Set());
      setPendingReceived([]);
      setPendingSent([]);
      setPendingSentIds(new Set());
      setLoading(false);
      return;
    }

    try {
      // Get all follow relationships involving this user
      const { data: followData, error } = await supabase
        .from('user_follows')
        .select('*')
        .or(`follower_id.eq.${userId},following_id.eq.${userId}`);

      if (error) throw error;

      const rows = followData || [];

      // Accepted friends: where I sent and it's accepted
      const acceptedOutgoing = rows.filter(r => r.follower_id === userId && r.status === 'accepted');
      const acceptedIds = acceptedOutgoing.map(r => r.following_id);
      setFriendIds(new Set(acceptedIds));

      // Pending requests I received
      const receivedPending = rows.filter(r => r.following_id === userId && r.status === 'pending');

      // Pending requests I sent
      const sentPending = rows.filter(r => r.follower_id === userId && r.status === 'pending');
      setPendingSentIds(new Set(sentPending.map(r => r.following_id)));

      // Fetch all relevant profiles
      const allProfileIds = [
        ...acceptedIds,
        ...receivedPending.map(r => r.follower_id),
        ...sentPending.map(r => r.following_id),
      ];
      const uniqueIds = [...new Set(allProfileIds)].filter(Boolean);

      let profileMap: Record<string, Profile> = {};
      if (uniqueIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('*')
          .in('id', uniqueIds);
        if (profiles) {
          profileMap = Object.fromEntries(profiles.map(p => [p.id, p as unknown as Profile]));
        }
      }

      setFriends(acceptedIds.map(id => profileMap[id]).filter((p): p is Profile => Boolean(p)));
      setPendingReceived(receivedPending.map(r => ({ ...r, profile: profileMap[r.follower_id] }))!);
      setPendingSent(sentPending.map(r => ({ ...r, profile: profileMap[r.following_id] }))!);
    } catch (error) {
      console.error('Error fetching friends:', error);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchFriends();
  }, [fetchFriends]);

  // Realtime updates
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel('friend-requests')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'user_follows',
        filter: `follower_id=eq.${userId}`,
      }, () => { fetchFriends(); })
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'user_follows',
        filter: `following_id=eq.${userId}`,
      }, () => { fetchFriends(); })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId, fetchFriends]);

  const sendRequest = async (targetUserId: string) => {
    if (!userId || userId === targetUserId) return { error: new Error('Invalid request') };
    try {
      const { error } = await supabase
        .from('user_follows')
        .insert({ follower_id: userId, following_id: targetUserId, status: 'pending' });
      if (error) throw error;
      await fetchFriends();
      return { error: null };
    } catch (error) {
      return { error };
    }
  };

  const acceptRequest = async (requestId: string) => {
    try {
      const { error } = await supabase
        .from('user_follows')
        .update({ status: 'accepted' })
        .eq('id', requestId);
      if (error) throw error;

      // Find the request to create the reverse follow
      const request = pendingReceived.find(r => r.id === requestId);
      if (request) {
        await supabase
          .from('user_follows')
          .insert({ follower_id: userId!, following_id: request.follower_id, status: 'accepted' });
      }

      await fetchFriends();
      return { error: null };
    } catch (error) {
      return { error };
    }
  };

  const declineRequest = async (requestId: string) => {
    try {
      // Delete the request instead of keeping declined rows
      const { error } = await supabase
        .from('user_follows')
        .delete()
        .eq('id', requestId);
      if (error) throw error;
      await fetchFriends();
      return { error: null };
    } catch (error) {
      return { error };
    }
  };

  const cancelRequest = async (targetUserId: string) => {
    if (!userId) return { error: new Error('Not authenticated') };
    try {
      const { error } = await supabase
        .from('user_follows')
        .delete()
        .eq('follower_id', userId)
        .eq('following_id', targetUserId)
        .eq('status', 'pending');
      if (error) throw error;
      await fetchFriends();
      return { error: null };
    } catch (error) {
      return { error };
    }
  };

  const removeFriend = async (targetUserId: string) => {
    if (!userId) return { error: new Error('Not authenticated') };
    try {
      // Delete both directions
      await supabase
        .from('user_follows')
        .delete()
        .eq('follower_id', userId)
        .eq('following_id', targetUserId);
      await supabase
        .from('user_follows')
        .delete()
        .eq('follower_id', targetUserId)
        .eq('following_id', userId);
      await fetchFriends();
      return { error: null };
    } catch (error) {
      return { error };
    }
  };

  const isFriend = (targetUserId: string) => friendIds.has(targetUserId);
  const hasPendingSent = (targetUserId: string) => pendingSentIds.has(targetUserId);

  return {
    friends,
    pendingReceived,
    pendingSent,
    friendIds,
    loading,
    sendRequest,
    acceptRequest,
    declineRequest,
    cancelRequest,
    removeFriend,
    isFriend,
    hasPendingSent,
    // Keep old names for compatibility
    following: friends,
    followers: friends,
    followingIds: friendIds,
    isFollowing: isFriend,
    follow: sendRequest,
    unfollow: removeFriend,
    refetch: fetchFriends,
  };
};
