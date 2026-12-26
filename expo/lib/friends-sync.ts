/**
 * Exact 1:1 port of the Friends page Supabase queries and realtime hooks:
 * - src/hooks/useFriends.ts (user_follows, profiles)
 * - src/hooks/useSocial.ts (activity_feed, friend_challenges, messages, invite links)
 * - src/hooks/useLeagues.ts (friend_leagues, league_members, league_challenges,
 *   league_challenge_scores, RPC find_league_by_invite_code)
 * - src/lib/relativeTime.ts & plain-text sanitization
 */
import { useCallback, useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

export interface SocialProfile {
  id: string;
  username: string | null;
  avatar_url: string | null;
  xp: number;
  level: number;
  streak: number;
  invite_code?: string | null;
}

export interface UserFollow {
  id: string;
  follower_id: string;
  following_id: string;
  status: string;
  created_at: string;
}

export interface ActivityEvent {
  id: string;
  user_id: string;
  event_type: string;
  event_data: Record<string, unknown>;
  created_at: string;
  profile?: SocialProfile;
}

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
  challenger_profile?: SocialProfile;
  challenged_profile?: SocialProfile;
}

export interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  read: boolean;
  created_at: string;
}

export interface FriendLeague {
  id: string;
  name: string;
  description: string | null;
  creator_id: string;
  invite_code: string;
  created_at: string;
  updated_at: string;
}

export interface LeagueMemberWithProfile {
  id: string;
  league_id: string;
  user_id: string;
  role: "admin" | "member";
  joined_at: string;
  profile: SocialProfile | null;
}

export function getSafeSupabase() {
  try {
    if (!process.env.EXPO_PUBLIC_SUPABASE_URL || !process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
      return null;
    }
    return supabase;
  } catch {
    return null;
  }
}

export function resolveRemoteAvatar(stored: string | null | undefined): string | undefined {
  if (!stored) return undefined;
  if (stored.startsWith("http://") || stored.startsWith("https://")) return stored;
  return undefined;
}

export function sanitizePlainText(input: string): string {
  if (!input || typeof input !== "string") return "";
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function formatRelativeTime(input: string | number | Date): string {
  const date = input instanceof Date ? input : new Date(input);
  const ms = date.getTime();
  if (!Number.isFinite(ms)) return "";

  const diff = Date.now() - ms;
  const abs = Math.abs(diff);
  if (abs < 60 * 1000) return "less than a minute ago";

  const units: [string, number][] = [
    ["year", 1000 * 60 * 60 * 24 * 365],
    ["month", 1000 * 60 * 60 * 24 * 30],
    ["day", 1000 * 60 * 60 * 24],
    ["hour", 1000 * 60 * 60],
    ["minute", 1000 * 60],
  ];
  for (const [unit, unitMs] of units) {
    if (abs >= unitMs) {
      const value = Math.max(1, Math.round(abs / unitMs));
      const suffix = value === 1 ? "" : "s";
      return diff >= 0 ? `${value} ${unit}${suffix} ago` : `in ${value} ${unit}${suffix}`;
    }
  }
  return "less than a minute ago";
}

export function getInviteLink(inviteCode: string): string {
  return `https://nomadquran.com/?invite=${encodeURIComponent(inviteCode)}`;
}

export function useSupabaseUserId(accountStatus: "loading" | "signedOut" | "signedIn"): string | null {
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const client = getSafeSupabase();
    if (!client || accountStatus !== "signedIn") {
      setUserId(null);
      return;
    }
    void client.auth.getSession().then(({ data }) => {
      if (active) setUserId(data.session?.user.id ?? null);
    });
    return () => {
      active = false;
    };
  }, [accountStatus]);

  return userId;
}

export function useFriends(userId: string | null) {
  const [friends, setFriends] = useState<SocialProfile[]>([]);
  const [pendingReceived, setPendingReceived] = useState<(UserFollow & { profile?: SocialProfile })[]>([]);
  const [pendingSent, setPendingSent] = useState<(UserFollow & { profile?: SocialProfile })[]>([]);
  const [friendIds, setFriendIds] = useState<Set<string>>(new Set());
  const [pendingSentIds, setPendingSentIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const fetchFriends = useCallback(async () => {
    const client = getSafeSupabase();
    if (!client || !userId) {
      setFriends([]);
      setFriendIds(new Set());
      setPendingReceived([]);
      setPendingSent([]);
      setPendingSentIds(new Set());
      setLoading(false);
      return;
    }

    try {
      const { data: followData, error } = await client
        .from("user_follows")
        .select("*")
        .or(`follower_id.eq.${userId},following_id.eq.${userId}`);

      if (error) throw error;

      const rows = (followData ?? []) as UserFollow[];
      const acceptedIds = rows
        .filter((r) => r.follower_id === userId && r.status === "accepted")
        .map((r) => r.following_id);
      setFriendIds(new Set(acceptedIds));

      const receivedPending = rows.filter((r) => r.following_id === userId && r.status === "pending");
      const sentPending = rows.filter((r) => r.follower_id === userId && r.status === "pending");
      setPendingSentIds(new Set(sentPending.map((r) => r.following_id)));

      const uniqueIds = Array.from(
        new Set([
          ...acceptedIds,
          ...receivedPending.map((r) => r.follower_id),
          ...sentPending.map((r) => r.following_id),
        ]),
      ).filter(Boolean);

      let profileMap: Record<string, SocialProfile> = {};
      if (uniqueIds.length > 0) {
        const { data: profiles } = await client.from("profiles").select("*").in("id", uniqueIds);
        if (Array.isArray(profiles)) {
          profileMap = Object.fromEntries(
            (profiles as SocialProfile[]).map((p) => [p.id, p]),
          );
        }
      }

      setFriends(acceptedIds.map((id) => profileMap[id]).filter((p): p is SocialProfile => Boolean(p)));
      setPendingReceived(receivedPending.map((r) => ({ ...r, profile: profileMap[r.follower_id] })));
      setPendingSent(sentPending.map((r) => ({ ...r, profile: profileMap[r.following_id] })));
    } catch (err) {
      console.error("Error fetching friends:", err);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void fetchFriends();
  }, [fetchFriends]);

  useEffect(() => {
    const client = getSafeSupabase();
    if (!client || !userId) return;
    const channel = client
      .channel(`expo-friend-requests-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "user_follows", filter: `follower_id=eq.${userId}` }, () => {
        void fetchFriends();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "user_follows", filter: `following_id=eq.${userId}` }, () => {
        void fetchFriends();
      })
      .subscribe();
    return () => {
      void client.removeChannel(channel);
    };
  }, [userId, fetchFriends]);

  const sendRequest = async (targetUserId: string) => {
    const client = getSafeSupabase();
    if (!client || !userId || userId === targetUserId) return { error: new Error("Invalid request") };
    const { error } = await client
      .from("user_follows")
      .insert({ follower_id: userId, following_id: targetUserId, status: "pending" });
    if (!error) await fetchFriends();
    return { error };
  };

  const acceptRequest = async (requestId: string) => {
    const client = getSafeSupabase();
    if (!client || !userId) return { error: new Error("Not authenticated") };
    const { error } = await client
      .from("user_follows")
      .update({ status: "accepted" })
      .eq("id", requestId);
    if (!error) {
      const request = pendingReceived.find((r) => r.id === requestId);
      if (request) {
        await client
          .from("user_follows")
          .insert({ follower_id: userId, following_id: request.follower_id, status: "accepted" });
      }
      await fetchFriends();
    }
    return { error };
  };

  const declineRequest = async (requestId: string) => {
    const client = getSafeSupabase();
    if (!client) return { error: new Error("Not authenticated") };
    const { error } = await client.from("user_follows").delete().eq("id", requestId);
    if (!error) await fetchFriends();
    return { error };
  };

  const cancelRequest = async (targetUserId: string) => {
    const client = getSafeSupabase();
    if (!client || !userId) return { error: new Error("Not authenticated") };
    const { error } = await client
      .from("user_follows")
      .delete()
      .eq("follower_id", userId)
      .eq("following_id", targetUserId)
      .eq("status", "pending");
    if (!error) await fetchFriends();
    return { error };
  };

  return {
    friends,
    pendingReceived,
    pendingSent,
    loading,
    isFriend: (id: string) => friendIds.has(id),
    hasPendingSent: (id: string) => pendingSentIds.has(id),
    sendRequest,
    acceptRequest,
    declineRequest,
    cancelRequest,
    refetch: fetchFriends,
  };
}

export function useActivityFeed(userId: string | null) {
  const [activities, setActivities] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchActivities = useCallback(async () => {
    const client = getSafeSupabase();
    if (!client || !userId) {
      setActivities([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await client
        .from("activity_feed")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;

      const rows = (data ?? []) as ActivityEvent[];
      const userIds = Array.from(new Set(rows.map((a) => a.user_id)));
      let profileMap: Record<string, SocialProfile> = {};
      if (userIds.length > 0) {
        const { data: profiles } = await client.from("profiles").select("*").in("id", userIds);
        if (Array.isArray(profiles)) {
          profileMap = Object.fromEntries((profiles as SocialProfile[]).map((p) => [p.id, p]));
        }
      }

      setActivities(
        rows.map((a) => ({
          ...a,
          event_data: (a.event_data ?? {}) as Record<string, unknown>,
          profile: profileMap[a.user_id],
        })),
      );
    } catch (err) {
      console.error("Error fetching activities:", err);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void fetchActivities();
  }, [fetchActivities]);

  return { activities, loading, refetch: fetchActivities };
}

export function useChallenges(userId: string | null) {
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchChallenges = useCallback(async () => {
    const client = getSafeSupabase();
    if (!client || !userId) {
      setChallenges([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await client
        .from("friend_challenges")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;

      const rows = (data ?? []) as Challenge[];
      const userIds = Array.from(new Set(rows.flatMap((c) => [c.challenger_id, c.challenged_id])));
      let profileMap: Record<string, SocialProfile> = {};
      if (userIds.length > 0) {
        const { data: profiles } = await client.from("profiles").select("*").in("id", userIds);
        if (Array.isArray(profiles)) {
          profileMap = Object.fromEntries((profiles as SocialProfile[]).map((p) => [p.id, p]));
        }
      }

      setChallenges(
        rows.map((c) => ({
          ...c,
          challenger_profile: profileMap[c.challenger_id],
          challenged_profile: profileMap[c.challenged_id],
        })),
      );
    } catch (err) {
      console.error("Error fetching challenges:", err);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void fetchChallenges();
  }, [fetchChallenges]);

  const createChallenge = useCallback(
    async (challengedId: string, surahNumber: number, sessionLimit = 10) => {
      const client = getSafeSupabase();
      if (!client || !userId) return null;
      const { data, error } = await client
        .from("friend_challenges")
        .insert({
          challenger_id: userId,
          challenged_id: challengedId,
          surah_number: surahNumber,
          session_limit: sessionLimit,
        })
        .select()
        .single();
      if (error) throw error;
      await fetchChallenges();
      return data;
    },
    [userId, fetchChallenges],
  );

  const respondToChallenge = useCallback(
    async (challengeId: string, accept: boolean) => {
      const client = getSafeSupabase();
      if (!client) return;
      await client
        .from("friend_challenges")
        .update({ status: accept ? "accepted" : "declined" })
        .eq("id", challengeId);
      await fetchChallenges();
    },
    [fetchChallenges],
  );

  return { challenges, loading, createChallenge, respondToChallenge, refetch: fetchChallenges };
}

export function useLeagues(userId: string | null) {
  const [leagues, setLeagues] = useState<FriendLeague[]>([]);
  const [memberCounts, setMemberCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  const fetchLeagues = useCallback(async () => {
    const client = getSafeSupabase();
    if (!client || !userId) {
      setLeagues([]);
      setMemberCounts({});
      setLoading(false);
      return;
    }
    try {
      const { data: memberRows, error: memberError } = await client
        .from("league_members")
        .select("league_id")
        .eq("user_id", userId);
      if (memberError) throw memberError;

      const leagueIds = ((memberRows ?? []) as { league_id: string }[]).map((m) => m.league_id);
      if (leagueIds.length === 0) {
        setLeagues([]);
        setMemberCounts({});
        setLoading(false);
        return;
      }

      const { data, error } = await client
        .from("friend_leagues")
        .select("*")
        .in("id", leagueIds)
        .order("created_at", { ascending: false });
      if (error) throw error;

      const rows = (data ?? []) as FriendLeague[];
      setLeagues(rows);

      const { data: allMembers } = await client
        .from("league_members")
        .select("league_id")
        .in("league_id", leagueIds);
      const counts: Record<string, number> = {};
      if (Array.isArray(allMembers)) {
        for (const m of allMembers as { league_id: string }[]) {
          counts[m.league_id] = (counts[m.league_id] ?? 0) + 1;
        }
      }
      setMemberCounts(counts);
    } catch (err) {
      console.error("Error fetching leagues:", err);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void fetchLeagues();
  }, [fetchLeagues]);

  const createLeague = async (name: string, description?: string) => {
    const client = getSafeSupabase();
    if (!client || !userId) return { error: new Error("Not authenticated"), data: null };
    try {
      const { data: league, error: leagueError } = await client
        .from("friend_leagues")
        .insert({ name, ...(description ? { description } : {}), creator_id: userId })
        .select()
        .single();
      if (leagueError) throw leagueError;

      const row = league as FriendLeague;
      const { error: memberError } = await client
        .from("league_members")
        .insert({ league_id: row.id, user_id: userId, role: "admin" });
      if (memberError) throw memberError;

      await fetchLeagues();
      return { error: null, data: row };
    } catch (error) {
      return { error, data: null };
    }
  };

  const joinLeague = async (inviteCode: string) => {
    const client = getSafeSupabase();
    if (!client || !userId) return { error: new Error("Not authenticated") };
    try {
      const { data: leagueId, error: leagueError } = await client.rpc("find_league_by_invite_code", {
        _code: inviteCode,
      });
      if (leagueError) throw leagueError;
      if (!leagueId) return { error: new Error("Invalid invite code") };

      const { error: memberError } = await client
        .from("league_members")
        .insert({ league_id: leagueId as string, user_id: userId, role: "member" });
      if (memberError) {
        if ((memberError as { code?: string }).code === "23505") {
          return { error: new Error("Already a member of this league") };
        }
        throw memberError;
      }

      await fetchLeagues();
      return { error: null };
    } catch (error) {
      return { error };
    }
  };

  return { leagues, memberCounts, loading, createLeague, joinLeague, refetch: fetchLeagues };
}

export function useMessages(userId: string | null, friendId: string | null) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchMessages = useCallback(async () => {
    const client = getSafeSupabase();
    if (!client || !userId || !friendId) {
      setMessages([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await client
        .from("messages")
        .select("*")
        .or(`and(sender_id.eq.${userId},receiver_id.eq.${friendId}),and(sender_id.eq.${friendId},receiver_id.eq.${userId})`)
        .order("created_at", { ascending: true })
        .limit(100);
      if (error) throw error;
      const rows = (data ?? []) as Message[];
      setMessages(rows);

      const unread = rows.filter((m) => m.receiver_id === userId && !m.read).map((m) => m.id);
      if (unread.length > 0) {
        await client.from("messages").update({ read: true }).in("id", unread);
      }
    } catch (err) {
      console.error("Error fetching messages:", err);
    } finally {
      setLoading(false);
    }
  }, [userId, friendId]);

  useEffect(() => {
    void fetchMessages();
  }, [fetchMessages]);

  useEffect(() => {
    const client = getSafeSupabase();
    if (!client || !userId || !friendId) return;
    const channel = client
      .channel(`expo-messages-${userId}-${friendId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (payload) => {
        const msg = payload.new as Message;
        if (
          (msg.sender_id === userId && msg.receiver_id === friendId) ||
          (msg.sender_id === friendId && msg.receiver_id === userId)
        ) {
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          if (msg.receiver_id === userId) {
            void client.from("messages").update({ read: true }).eq("id", msg.id);
          }
        }
      })
      .subscribe();
    return () => {
      void client.removeChannel(channel);
    };
  }, [userId, friendId]);

  const sendMessage = useCallback(
    async (content: string) => {
      const client = getSafeSupabase();
      if (!client || !userId || !friendId || !content.trim()) return;
      await client.from("messages").insert({
        sender_id: userId,
        receiver_id: friendId,
        content: content.trim(),
      });
    },
    [userId, friendId],
  );

  return { messages, loading, sendMessage, refetch: fetchMessages };
}

export function useUnreadCounts(userId: string | null) {
  const [total, setTotal] = useState(0);
  const [perFriend, setPerFriend] = useState<Record<string, number>>({});

  const fetchCounts = useCallback(async () => {
    const client = getSafeSupabase();
    if (!client || !userId) {
      setTotal(0);
      setPerFriend({});
      return;
    }
    const { data, error } = await client
      .from("messages")
      .select("sender_id")
      .eq("receiver_id", userId)
      .eq("read", false);
    if (error || !Array.isArray(data)) {
      setTotal(0);
      setPerFriend({});
      return;
    }
    const map: Record<string, number> = {};
    for (const row of data as { sender_id: string }[]) {
      map[row.sender_id] = (map[row.sender_id] ?? 0) + 1;
    }
    setTotal(data.length);
    setPerFriend(map);
  }, [userId]);

  useEffect(() => {
    void fetchCounts();
  }, [fetchCounts]);

  useEffect(() => {
    const client = getSafeSupabase();
    if (!client || !userId) return;
    const channel = client
      .channel(`expo-unread-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages", filter: `receiver_id=eq.${userId}` }, () => {
        void fetchCounts();
      })
      .subscribe();
    return () => {
      void client.removeChannel(channel);
    };
  }, [userId, fetchCounts]);

  return { total, perFriend, refetch: fetchCounts };
}

export async function searchProfilesByUsername(query: string, currentUserId: string): Promise<SocialProfile[]> {
  const client = getSafeSupabase();
  if (!client || !query.trim()) return [];
  const { data, error } = await client
    .from("profiles")
    .select("*")
    .ilike("username", `%${query.trim()}%`)
    .neq("id", currentUserId)
    .limit(20);
  if (error || !Array.isArray(data)) return [];
  return data as SocialProfile[];
}

export async function fetchUserInviteCode(userId: string): Promise<string> {
  const client = getSafeSupabase();
  if (!client) return "";
  const { data } = await client.from("profiles").select("invite_code").eq("id", userId).single();
  return (data as { invite_code?: string | null } | null)?.invite_code ?? "";
}

export async function submitUserReport(
  reporterId: string,
  reportedUserId: string,
  reason: string,
  details: string,
): Promise<{ error: unknown }> {
  const client = getSafeSupabase();
  if (!client) return { error: new Error("Not connected") };
  const { error } = await client.from("user_reports").insert({
    reporter_id: reporterId,
    reported_user_id: reportedUserId,
    reason,
    details: details.trim() || null,
  });
  return { error };
}
