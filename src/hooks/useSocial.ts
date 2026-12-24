import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Profile } from '@/context/ProfileContext';

// ── Activity Feed ──
export interface ActivityEvent {
  id: string;
  user_id: string;
  event_type: string;
  event_data: Record<string, unknown>;
  created_at: string;
  profile?: Profile | undefined;
}

export const useActivityFeed = (userId: string | undefined) => {
  const [activities, setActivities] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchActivities = useCallback(async () => {
    if (!userId) { setLoading(false); return; }
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('activity_feed')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;

      // Fetch profiles for all unique user_ids
      const userIds = [...new Set((data || []).map(a => a.user_id))];
      let profileMap: Record<string, Profile> = {};
      if (userIds.length > 0) {
        const { data: profiles } = await supabase.from('profiles').select('*').in('id', userIds);
        if (profiles) {
          profileMap = Object.fromEntries(profiles.map(p => [p.id, p as unknown as Profile]));
        }
      }

      setActivities((data || []).map(a => ({
        ...a,
        event_data: (a.event_data || {}) as Record<string, unknown>,
        profile: profileMap[a.user_id],
      }))!);
    } catch (err) {
      console.error('Error fetching activities:', err);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchActivities();
  }, [fetchActivities]);

  // Realtime subscription
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel('activity-feed')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'activity_feed' }, () => {
        fetchActivities();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId, fetchActivities]);

  const postActivity = useCallback(async (eventType: string, eventData: Record<string, unknown>) => {
    if (!userId) return;
    await supabase.from('activity_feed').insert([{
      user_id: userId,
      event_type: eventType,
      event_data: eventData as unknown as NonNullable<import('@/integrations/supabase/types').Json>,
    }]);
  }, [userId]);

  return { activities, loading, postActivity, refetch: fetchActivities };
};

// ── Challenges ──
export interface Challenge {
  id: string;
  challenger_id: string;
  challenged_id: string;
  surah_number: number;
  session_limit: number;
  challenger_score: number | null;
  challenged_score: number | null;
  status: string;
  created_at: string;
  updated_at: string;
  challenger_profile?: Profile | undefined;
  challenged_profile?: Profile | undefined;
}

export const useChallenges = (userId: string | undefined) => {
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchChallenges = useCallback(async () => {
    if (!userId) { setLoading(false); return; }
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('friend_challenges')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;

      const userIds = [...new Set((data || []).flatMap(c => [c.challenger_id, c.challenged_id]))];
      let profileMap: Record<string, Profile> = {};
      if (userIds.length > 0) {
        const { data: profiles } = await supabase.from('profiles').select('*').in('id', userIds);
        if (profiles) {
          profileMap = Object.fromEntries(profiles.map(p => [p.id, p as unknown as Profile]));
        }
      }

      setChallenges((data || []).map(c => ({
        ...c,
        challenger_profile: profileMap[c.challenger_id],
        challenged_profile: profileMap[c.challenged_id],
      }))!);
    } catch (err) {
      console.error('Error fetching challenges:', err);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => { fetchChallenges(); }, [fetchChallenges]);

  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel('challenges')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'friend_challenges' }, () => {
        fetchChallenges();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId, fetchChallenges]);

  const createChallenge = useCallback(async (challengedId: string, surahNumber: number, sessionLimit = 5) => {
    if (!userId) return null;
    const { data, error } = await supabase
      .from('friend_challenges')
      .insert({
        challenger_id: userId,
        challenged_id: challengedId,
        surah_number: surahNumber,
        session_limit: sessionLimit,
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  }, [userId]);

  const respondToChallenge = useCallback(async (challengeId: string, accept: boolean) => {
    await supabase
      .from('friend_challenges')
      .update({ status: accept ? 'accepted' : 'declined' })
      .eq('id', challengeId);
    fetchChallenges();
  }, [fetchChallenges]);

  const submitScore = useCallback(async (challengeId: string, score: number) => {
    if (!userId) return;
    const challenge = challenges.find(c => c.id === challengeId);
    if (!challenge) return;

    const isChallenger = challenge.challenger_id === userId;
    const update: Record<string, unknown> = isChallenger
      ? { challenger_score: score }
      : { challenged_score: score };

    // Check if both scores are now in
    const otherScore = isChallenger ? challenge.challenged_score : challenge.challenger_score;
    if (otherScore !== null) {
      update["status"] = 'completed';
    }

    await supabase.from('friend_challenges').update(update).eq('id', challengeId);

    // Post activity feed event when challenge completes
    if (otherScore !== null) {
      const myScore = score;
      const opponentId = isChallenger ? challenge.challenged_id : challenge.challenger_id;
      const opponentProfile = isChallenger ? challenge.challenged_profile : challenge.challenger_profile;
      const surahName = challenge.surah_number === 0 ? '99 Names of Allah' : ((await import('@/data/surahs')).surahMap.get(challenge.surah_number)?.englishName || 'a surah');

      if (myScore > otherScore) {
        await supabase.from('activity_feed').insert([{
          user_id: userId,
          event_type: 'challenge_won',
          event_data: {
            opponent: opponentProfile?.username || 'a friend',
            opponentId,
            surahName,
            myScore,
            theirScore: otherScore,
          } as unknown as NonNullable<import('@/integrations/supabase/types').Json>,
        }]);
      } else if (myScore < otherScore) {
        // The opponent won — post for them
        await supabase.from('activity_feed').insert([{
          user_id: opponentId,
          event_type: 'challenge_won',
          event_data: {
            opponent: (await supabase.from('profiles').select('username').eq('id', userId).single()).data?.username || 'a friend',
            opponentId: userId,
            surahName,
            myScore: otherScore,
            theirScore: myScore,
          } as unknown as NonNullable<import('@/integrations/supabase/types').Json>,
        }]);
      }
    }

    fetchChallenges();
  }, [userId, challenges, fetchChallenges]);

  return { challenges, loading, createChallenge, respondToChallenge, submitScore, refetch: fetchChallenges };
};

// ── Messages ──
export interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  read: boolean;
  created_at: string;
}

export const useMessages = (userId: string | undefined, friendId: string | undefined) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchMessages = useCallback(async () => {
    if (!userId || !friendId) { setLoading(false); return; }
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .or(`and(sender_id.eq.${userId},receiver_id.eq.${friendId}),and(sender_id.eq.${friendId},receiver_id.eq.${userId})`)
        .order('created_at', { ascending: true })
        .limit(100);
      if (error) throw error;
      setMessages(data || []);

      // Mark unread messages as read
      if (data && data.length > 0) {
        const unread = data.filter(m => m.receiver_id === userId && !m.read).map(m => m.id);
        if (unread.length > 0) {
          await supabase.from('messages').update({ read: true }).in('id', unread);
        }
      }
    } catch (err) {
      console.error('Error fetching messages:', err);
    } finally {
      setLoading(false);
    }
  }, [userId, friendId]);

  useEffect(() => { fetchMessages(); }, [fetchMessages]);

  useEffect(() => {
    if (!userId || !friendId) return;
    const channel = supabase
      .channel(`messages-${userId}-${friendId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
        const msg = payload.new as Message;
        if ((msg.sender_id === userId && msg.receiver_id === friendId) ||
            (msg.sender_id === friendId && msg.receiver_id === userId)) {
          setMessages(prev => [...prev, msg]);
          // Mark as read if received
          if (msg.receiver_id === userId) {
            supabase.from('messages').update({ read: true }).eq('id', msg.id);
          }
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId, friendId]);

  const sendMessage = useCallback(async (content: string) => {
    if (!userId || !friendId || !content.trim()) return;
    await supabase.from('messages').insert({
      sender_id: userId,
      receiver_id: friendId,
      content: content.trim(),
    });
  }, [userId, friendId]);

  return { messages, loading, sendMessage, refetch: fetchMessages };
};

// ── Unread count ──
export const useUnreadCount = (userId: string | undefined) => {
  const [count, setCount] = useState(0);

  const fetchCount = useCallback(async () => {
    if (!userId) return;
    const { count: unread, error } = await supabase
      .from('messages')
      .select('*', { count: 'exact', head: true })
      .eq('receiver_id', userId)
      .eq('read', false);
    if (!error && unread !== null) setCount(unread);
  }, [userId]);

  useEffect(() => { fetchCount(); }, [fetchCount]);

  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel('unread-counter')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `receiver_id=eq.${userId}` }, () => {
        fetchCount();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId, fetchCount]);

  return { count, refetch: fetchCount };
};

// ── Per-friend unread counts ──
export const useUnreadPerFriend = (userId: string | undefined) => {
  const [counts, setCounts] = useState<Record<string, number>>({});

  const fetchCounts = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase
      .from('messages')
      .select('sender_id')
      .eq('receiver_id', userId)
      .eq('read', false);
    if (error || !data) { setCounts({}); return; }
    const map: Record<string, number> = {};
    data.forEach(m => {
      map[m.sender_id] = (map[m.sender_id] || 0) + 1;
    });
    setCounts(map);
  }, [userId]);

  useEffect(() => { fetchCounts(); }, [fetchCounts]);

  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel('unread-per-friend')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `receiver_id=eq.${userId}` }, () => {
        fetchCounts();
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId, fetchCounts]);

  return { counts, refetch: fetchCounts };
};

// ── Invite link helpers ──
export const getInviteLink = (inviteCode: string) => {
  return `${window.location.origin}?invite=${inviteCode}`;
};

export const findUserByInviteCode = async (code: string): Promise<Profile | null> => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('invite_code', code)
    .single();
  if (error || !data) return null;
  return data as unknown as Profile;
};
