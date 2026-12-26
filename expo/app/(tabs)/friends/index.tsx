/**
 * Exact 1:1 port of src/pages/FriendsPage.tsx:
 * - Signed-out state matches the attached screenshot pixel-for-pixel.
 * - Signed-in state connects to real Supabase tables (user_follows, profiles,
 *   friend_leagues, league_members, activity_feed, friend_challenges, messages).
 */
import React, { useEffect, useState } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import {
  ActivityIcon,
  BookOpenIcon,
  CheckIcon,
  ClockIcon,
  CopyIcon,
  FlagIcon,
  FlameIcon,
  MessageCircleIcon,
  PlusIcon,
  SearchIcon,
  Share2Icon,
  SwordsIcon,
  TrophyIcon,
  UserCheckIcon,
  UserPlusIcon,
  UsersIcon,
  XIcon,
  ZapIcon,
} from "@/components/friends/FriendsIcons";
import {
  ChatViewModal,
  CreateLeagueModal,
  JoinLeagueModal,
  ReportUserModal,
  SendChallengeModal,
  UserAvatar,
} from "@/components/friends/FriendsModals";
import { BackgroundLayer, HOME_COLORS } from "@/components/home/BackgroundLayer";
import { useAccount } from "@/lib/account";
import {
  fetchUserInviteCode,
  formatRelativeTime,
  getInviteLink,
  searchProfilesByUsername,
  useActivityFeed,
  useChallenges,
  useFriends,
  useLeagues,
  useSupabaseUserId,
  useUnreadCounts,
  type Challenge,
  type SocialProfile,
} from "@/lib/friends-sync";
import { surahByNumber } from "@/lib/surahs";

type FriendsTab = "friends" | "leagues" | "feed" | "challenges" | "chat";

const cardStyle = {
  backgroundColor: HOME_COLORS.cardFrosted,
  borderColor: HOME_COLORS.cardBorder,
  borderWidth: 1,
  borderRadius: 16,
} as const;

export default function FriendsScreen() {
  const insets = useSafeAreaInsets();
  const tabBarClearance = useTabBarClearance();
  const account = useAccount();
  const userId = useSupabaseUserId(account.status);
  const isAuthenticated = account.status === "signedIn";

  const {
    friends,
    pendingReceived,
    pendingSent,
    isFriend,
    hasPendingSent,
    sendRequest,
    acceptRequest,
    declineRequest,
    cancelRequest,
  } = useFriends(userId);
  const { activities, loading: activityLoading } = useActivityFeed(userId);
  const { challenges, createChallenge, respondToChallenge } = useChallenges(userId);
  const { leagues, memberCounts, loading: leaguesLoading, createLeague, joinLeague } = useLeagues(userId);
  const { total: unreadCount, perFriend: unreadPerFriend, refetch: refetchUnread } = useUnreadCounts(userId);

  const [activeTab, setActiveTab] = useState<FriendsTab>("friends");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SocialProfile[]>([]);
  const [searching, setSearching] = useState(false);
  const [inviteCode, setInviteCode] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [chatFriend, setChatFriend] = useState<SocialProfile | null>(null);
  const [challengeTarget, setChallengeTarget] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<{ id: string; username: string | null } | null>(null);
  const [showCreateLeague, setShowCreateLeague] = useState(false);
  const [showJoinLeague, setShowJoinLeague] = useState(false);

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage((prev) => (prev === msg ? null : prev)), 2600);
  };

  useEffect(() => {
    if (!userId) {
      setInviteCode("");
      return;
    }
    void fetchUserInviteCode(userId).then(setInviteCode);
  }, [userId]);

  const handleSearch = async () => {
    if (!searchQuery.trim() || !userId) return;
    setSearching(true);
    try {
      const results = await searchProfilesByUsername(searchQuery, userId);
      setSearchResults(results);
    } finally {
      setSearching(false);
    }
  };

  const handleShareInvite = async () => {
    if (!inviteCode) {
      showToast("Invite link unavailable");
      return;
    }
    try {
      await Share.share({ message: getInviteLink(inviteCode) });
    } catch {
      // cancelled
    }
  };

  const getEventIcon = (type: string) => {
    switch (type) {
      case "memorize":
        return <BookOpenIcon size={16} color={HOME_COLORS.primary} />;
      case "ayah_memorized":
        return <CheckIcon size={16} color={HOME_COLORS.primary} />;
      case "surah_completed":
      case "hafiz_badge":
        return <TrophyIcon size={16} color={HOME_COLORS.gold} />;
      case "streak":
        return <FlameIcon size={16} color="#f97316" />;
      case "level_up":
        return <ZapIcon size={16} color={HOME_COLORS.primary} />;
      case "xp_milestone":
        return <ZapIcon size={16} color={HOME_COLORS.gold} />;
      case "challenge_won":
        return <SwordsIcon size={16} color={HOME_COLORS.primary} />;
      default:
        return <ActivityIcon size={16} color={HOME_COLORS.mutedForeground} />;
    }
  };

  const getEventText = (type: string, data: Record<string, unknown>) => {
    switch (type) {
      case "memorize":
        return `completed a memorization session in ${data["surahName"] || "a surah"} (${data["count"] || 1} ayahs, ${data["accuracy"] || 0}% accuracy)`;
      case "ayah_memorized":
        return `marked Ayah ${data["ayahNumber"] || "?"} of ${data["surahName"] || "a surah"} as memorized ✅`;
      case "surah_completed":
        return `completed memorizing ${data["surahName"] || "a surah"} (${data["totalAyahs"] || "?"} ayahs) 🎉🕌`;
      case "hafiz_badge":
        return `earned Hafiz badge for ${data["surahName"] || "a surah"} 🎓`;
      case "streak":
        return `reached a ${data["days"] || 0} day streak! 🔥`;
      case "level_up":
        return `leveled up to Level ${data["level"] || 1}!`;
      case "xp_milestone":
        return `reached ${data["xp"] || 0} XP!`;
      case "challenge_won":
        return `won a challenge against ${data["opponent"] || "a friend"}!`;
      default:
        return "had some activity";
    }
  };

  const getChallengeStatus = (c: Challenge) => {
    if (c.status === "pending" && c.challenged_id === userId) return "incoming";
    if (c.status === "pending") return "sent";
    if (c.status === "accepted") return "active";
    if (c.status === "completed") return "completed";
    return c.status;
  };

  const headerSubtitle = isAuthenticated
    ? `${friends.length} friend${friends.length !== 1 ? "s" : ""}`
    : "Connect & compete";

  const renderHeader = () => (
    <LinearGradient
      colors={["rgba(20, 27, 22, 0.78)", "rgba(20, 27, 22, 0.55)", "rgba(20, 27, 22, 0)"]}
      locations={[0, 0.7, 1]}
      style={{ paddingTop: insets.top }}
    >
      <View
        style={{
          height: 64,
          paddingHorizontal: 16,
          maxWidth: 512,
          width: "100%",
          alignSelf: "center",
          justifyContent: "center",
        }}
      >
        <Text style={{ fontSize: 18, fontWeight: "600", color: HOME_COLORS.foreground, lineHeight: 24 }}>
          Friends
        </Text>
        <Text style={{ fontSize: 14, color: HOME_COLORS.mutedForeground, lineHeight: 20 }}>
          {headerSubtitle}
        </Text>
      </View>
    </LinearGradient>
  );

  // ── Signed-out view (exact match to screenshot) ──
  if (!isAuthenticated) {
    return (
      <View style={{ flex: 1, backgroundColor: HOME_COLORS.background }}>
        <BackgroundLayer />
        {renderHeader()}
        <View
          style={{
            maxWidth: 512,
            width: "100%",
            alignSelf: "center",
            paddingHorizontal: 16,
            paddingTop: 32,
            paddingBottom: 80 + tabBarClearance,
            alignItems: "center",
          }}
        >
          <View style={{ marginBottom: 16 }}>
            <UsersIcon size={64} color={HOME_COLORS.mutedForeground} strokeWidth={1.8} />
          </View>
          <Text
            style={{
              fontSize: 20,
              fontWeight: "600",
              color: HOME_COLORS.foreground,
              marginBottom: 8,
              textAlign: "center",
            }}
          >
            Sign in to connect
          </Text>
          <Text
            style={{
              fontSize: 16,
              lineHeight: 24,
              color: HOME_COLORS.mutedForeground,
              marginBottom: 24,
              textAlign: "center",
            }}
          >
            Create an account to add friends and compete together.
          </Text>
          <Pressable
            onPress={() => router.push("/account")}
            accessibilityRole="button"
            accessibilityLabel="Sign In"
            style={({ pressed }) => ({
              backgroundColor: HOME_COLORS.primary,
              borderRadius: 16,
              height: 44,
              paddingHorizontal: 24,
              alignItems: "center",
              justifyContent: "center",
              opacity: pressed ? 0.88 : 1,
            })}
          >
            <Text style={{ fontSize: 15, fontWeight: "500", color: HOME_COLORS.primaryForeground }}>
              Sign In
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  // ── Signed-in view ──
  return (
    <View style={{ flex: 1, backgroundColor: HOME_COLORS.background }}>
      <BackgroundLayer />
      {renderHeader()}

      <ScrollView
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          maxWidth: 512,
          width: "100%",
          alignSelf: "center",
          paddingHorizontal: 16,
          paddingTop: 16,
          paddingBottom: Math.max(96, tabBarClearance + 24),
        }}
      >
        {/* 5-Tab Bar */}
        <View
          style={{
            flexDirection: "row",
            borderRadius: 12,
            backgroundColor: "rgba(28, 38, 31, 0.85)",
            borderWidth: 1,
            borderColor: HOME_COLORS.cardBorder,
            padding: 4,
            marginBottom: 16,
          }}
        >
          {(
            [
              { id: "friends", label: "Friends", badge: pendingReceived.length },
              { id: "leagues", label: "Leagues", badge: 0 },
              { id: "feed", label: "Feed", badge: 0 },
              { id: "challenges", label: "Battles", badge: 0 },
              { id: "chat", label: "Chat", badge: unreadCount },
            ] as const
          ).map((t) => {
            const active = activeTab === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => setActiveTab(t.id)}
                style={{
                  position: "relative",
                  flex: 1,
                  paddingVertical: 8,
                  borderRadius: 8,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: active ? HOME_COLORS.primary : "transparent",
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: active ? "600" : "500",
                    color: active ? HOME_COLORS.primaryForeground : HOME_COLORS.mutedForeground,
                  }}
                >
                  {t.label}
                </Text>
                {t.badge > 0 ? (
                  <View
                    style={{
                      position: "absolute",
                      top: -4,
                      right: 2,
                      minWidth: 16,
                      height: 16,
                      paddingHorizontal: 4,
                      borderRadius: 8,
                      backgroundColor: HOME_COLORS.destructive,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ fontSize: 10, fontWeight: "700", color: "#fff" }}>{t.badge}</Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>

        {/* FRIENDS TAB */}
        {activeTab === "friends" ? (
          <View style={{ gap: 16 }}>
            {/* Invite card */}
            <View style={{ ...cardStyle, padding: 16, flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: HOME_COLORS.primarySoftBg,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Share2Icon size={20} color={HOME_COLORS.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: "500", color: HOME_COLORS.foreground }}>
                  Invite Friends
                </Text>
                <Text style={{ fontSize: 12, color: HOME_COLORS.mutedForeground }}>
                  Share your link to connect
                </Text>
              </View>
              <Pressable
                onPress={() => void handleShareInvite()}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: 12,
                  height: 36,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: HOME_COLORS.border,
                }}
              >
                <CopyIcon size={14} color={HOME_COLORS.foreground} />
                <Text style={{ fontSize: 13, color: HOME_COLORS.foreground, fontWeight: "500" }}>
                  Copy Link
                </Text>
              </Pressable>
            </View>

            {/* Search */}
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search by username..."
                placeholderTextColor={HOME_COLORS.mutedForeground}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                onSubmitEditing={() => void handleSearch()}
                style={{
                  flex: 1,
                  height: 44,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: HOME_COLORS.border,
                  backgroundColor: HOME_COLORS.searchBg,
                  color: HOME_COLORS.foreground,
                  paddingHorizontal: 14,
                  fontSize: 15,
                }}
              />
              <Pressable
                onPress={() => void handleSearch()}
                disabled={searching}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  backgroundColor: HOME_COLORS.primary,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: searching ? 0.6 : 1,
                }}
              >
                <SearchIcon size={16} color={HOME_COLORS.primaryForeground} />
              </Pressable>
            </View>

            {/* Search Results */}
            {searchResults.length > 0 ? (
              <View style={{ gap: 8 }}>
                <Text style={{ fontSize: 12, color: HOME_COLORS.mutedForeground }}>
                  {searchResults.length} results
                </Text>
                {searchResults.map((p) => {
                  const state = isFriend(p.id) ? "friend" : hasPendingSent(p.id) ? "pending" : "none";
                  return (
                    <View key={p.id} style={{ ...cardStyle, padding: 12, flexDirection: "row", alignItems: "center", gap: 12 }}>
                      <UserAvatar name={p.username} url={p.avatar_url} size={40} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: "500", color: HOME_COLORS.foreground }}>
                          {p.username || "Anonymous"}
                        </Text>
                        <Text style={{ fontSize: 12, color: HOME_COLORS.mutedForeground }}>
                          Lvl {p.level} • {p.xp} XP
                        </Text>
                      </View>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        {state === "friend" ? (
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 4, borderWidth: 1, borderColor: HOME_COLORS.border, borderRadius: 9999, paddingHorizontal: 8, paddingVertical: 4 }}>
                            <UserCheckIcon size={12} color={HOME_COLORS.foreground} />
                            <Text style={{ fontSize: 10, color: HOME_COLORS.foreground }}>Friends</Text>
                          </View>
                        ) : state === "pending" ? (
                          <Pressable
                            onPress={async () => {
                              await cancelRequest(p.id);
                              showToast("Request cancelled");
                            }}
                            style={{ flexDirection: "row", alignItems: "center", gap: 4, borderWidth: 1, borderColor: HOME_COLORS.border, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 }}
                          >
                            <ClockIcon size={12} color={HOME_COLORS.mutedForeground} />
                            <Text style={{ fontSize: 12, color: HOME_COLORS.foreground }}>Pending</Text>
                          </Pressable>
                        ) : (
                          <Pressable
                            onPress={async () => {
                              await sendRequest(p.id);
                              showToast("Friend request sent!");
                            }}
                            style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: HOME_COLORS.primary, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 }}
                          >
                            <UserPlusIcon size={14} color={HOME_COLORS.primaryForeground} />
                            <Text style={{ fontSize: 12, fontWeight: "500", color: HOME_COLORS.primaryForeground }}>Add Friend</Text>
                          </Pressable>
                        )}
                        <Pressable onPress={() => setReportTarget({ id: p.id, username: p.username })} style={{ padding: 6 }}>
                          <FlagIcon size={14} color={HOME_COLORS.mutedForeground} />
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : null}

            {/* Pending Received */}
            {pendingReceived.length > 0 ? (
              <View>
                <Text style={{ fontSize: 14, fontWeight: "600", color: HOME_COLORS.mutedForeground, marginBottom: 10 }}>
                  Friend Requests ({pendingReceived.length})
                </Text>
                <View style={{ gap: 8 }}>
                  {pendingReceived.map((req) => (
                    <View key={req.id} style={{ ...cardStyle, padding: 12, flexDirection: "row", alignItems: "center", gap: 12 }}>
                      <UserAvatar name={req.profile?.username} url={req.profile?.avatar_url} size={40} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: "500", color: HOME_COLORS.foreground }}>
                          {req.profile?.username || "Anonymous"}
                        </Text>
                        <Text style={{ fontSize: 12, color: HOME_COLORS.mutedForeground }}>
                          Wants to be your friend
                        </Text>
                      </View>
                      <View style={{ flexDirection: "row", gap: 6 }}>
                        <Pressable
                          onPress={async () => {
                            await acceptRequest(req.id);
                            showToast(`You and ${req.profile?.username || "user"} are now friends!`);
                          }}
                          style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: HOME_COLORS.primary, alignItems: "center", justifyContent: "center" }}
                        >
                          <CheckIcon size={16} color={HOME_COLORS.primaryForeground} />
                        </Pressable>
                        <Pressable
                          onPress={async () => {
                            await declineRequest(req.id);
                            showToast("Request declined");
                          }}
                          style={{ width: 34, height: 34, borderRadius: 10, borderWidth: 1, borderColor: HOME_COLORS.border, alignItems: "center", justifyContent: "center" }}
                        >
                          <XIcon size={16} color={HOME_COLORS.foreground} />
                        </Pressable>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {/* Pending Sent */}
            {pendingSent.length > 0 ? (
              <View>
                <Text style={{ fontSize: 14, fontWeight: "600", color: HOME_COLORS.mutedForeground, marginBottom: 10 }}>
                  Sent Requests ({pendingSent.length})
                </Text>
                <View style={{ gap: 8 }}>
                  {pendingSent.map((req) => (
                    <View key={req.id} style={{ ...cardStyle, padding: 12, flexDirection: "row", alignItems: "center", gap: 12 }}>
                      <UserAvatar name={req.profile?.username} url={req.profile?.avatar_url} size={32} />
                      <Text style={{ flex: 1, fontSize: 14, color: HOME_COLORS.foreground }} numberOfLines={1}>
                        {req.profile?.username || "Anonymous"}
                      </Text>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 4, borderWidth: 1, borderColor: HOME_COLORS.border, borderRadius: 9999, paddingHorizontal: 8, paddingVertical: 3 }}>
                        <ClockIcon size={11} color={HOME_COLORS.mutedForeground} />
                        <Text style={{ fontSize: 10, color: HOME_COLORS.mutedForeground }}>Pending</Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {/* Friends list */}
            <View>
              <Text style={{ fontSize: 14, fontWeight: "600", color: HOME_COLORS.mutedForeground, marginBottom: 10 }}>
                Friends ({friends.length})
              </Text>
              {friends.length === 0 ? (
                <View style={{ ...cardStyle, padding: 24, alignItems: "center" }}>
                  <View style={{ marginBottom: 8 }}>
                    <UsersIcon size={40} color={HOME_COLORS.mutedForeground} />
                  </View>
                  <Text style={{ fontSize: 14, color: HOME_COLORS.mutedForeground, textAlign: "center" }}>
                    No friends yet. Search for users or share your invite link!
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 8 }}>
                  {friends.map((friend) => (
                    <View key={friend.id} style={{ ...cardStyle, padding: 12, flexDirection: "row", alignItems: "center", gap: 12 }}>
                      <UserAvatar name={friend.username} url={friend.avatar_url} size={40} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: "500", color: HOME_COLORS.foreground }}>
                          {friend.username || "Anonymous"}
                        </Text>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 }}>
                          <Text style={{ fontSize: 12, color: HOME_COLORS.mutedForeground }}>Lvl {friend.level}</Text>
                          <Text style={{ fontSize: 12, color: HOME_COLORS.mutedForeground }}>•</Text>
                          <Text style={{ fontSize: 12, color: HOME_COLORS.mutedForeground }}>{friend.xp} XP</Text>
                          <Text style={{ fontSize: 12, color: HOME_COLORS.mutedForeground }}>•</Text>
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
                            <FlameIcon size={12} color="#f97316" />
                            <Text style={{ fontSize: 12, color: HOME_COLORS.mutedForeground }}>{friend.streak}</Text>
                          </View>
                        </View>
                      </View>
                      <View style={{ flexDirection: "row", gap: 4 }}>
                        <Pressable onPress={() => setChatFriend(friend)} style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}>
                          <MessageCircleIcon size={16} color={HOME_COLORS.foreground} />
                        </Pressable>
                        <Pressable onPress={() => setChallengeTarget(friend.id)} style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}>
                          <SwordsIcon size={16} color={HOME_COLORS.primary} />
                        </Pressable>
                        <Pressable onPress={() => setReportTarget({ id: friend.id, username: friend.username })} style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}>
                          <FlagIcon size={14} color={HOME_COLORS.mutedForeground} />
                        </Pressable>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </View>
        ) : null}

        {/* LEAGUES TAB */}
        {activeTab === "leagues" ? (
          <View style={{ gap: 14 }}>
            <View style={{ flexDirection: "row", justifyContent: "center", gap: 8 }}>
              <Pressable
                onPress={() => setShowJoinLeague(true)}
                style={{
                  height: 38,
                  paddingHorizontal: 16,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: HOME_COLORS.border,
                  backgroundColor: HOME_COLORS.cardFrosted,
                  justifyContent: "center",
                }}
              >
                <Text style={{ fontSize: 14, color: HOME_COLORS.foreground, fontWeight: "500" }}>Join League</Text>
              </Pressable>
              <Pressable
                onPress={() => setShowCreateLeague(true)}
                style={{
                  height: 38,
                  paddingHorizontal: 16,
                  borderRadius: 12,
                  backgroundColor: HOME_COLORS.primary,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <PlusIcon size={15} color={HOME_COLORS.primaryForeground} />
                <Text style={{ fontSize: 14, color: HOME_COLORS.primaryForeground, fontWeight: "600" }}>Create League</Text>
              </Pressable>
            </View>

            {leaguesLoading ? (
              <View style={{ paddingVertical: 32, alignItems: "center" }}>
                <ActivityIndicator color={HOME_COLORS.primary} />
              </View>
            ) : leagues.length === 0 ? (
              <View style={{ ...cardStyle, padding: 24, alignItems: "center" }}>
                <View style={{ marginBottom: 8 }}>
                  <TrophyIcon size={40} color={HOME_COLORS.mutedForeground} />
                </View>
                <Text style={{ fontSize: 14, color: HOME_COLORS.mutedForeground, textAlign: "center" }}>
                  No leagues yet. Join one with an invite code or create your own!
                </Text>
              </View>
            ) : (
              leagues.map((league) => (
                <View key={league.id} style={{ ...cardStyle, padding: 16, flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: HOME_COLORS.primarySoftBg, alignItems: "center", justifyContent: "center" }}>
                    <TrophyIcon size={20} color={HOME_COLORS.gold} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: "600", color: HOME_COLORS.foreground }}>{league.name}</Text>
                    <Text style={{ fontSize: 12, color: HOME_COLORS.mutedForeground }}>
                      {memberCounts[league.id] ?? 0} member{(memberCounts[league.id] ?? 0) === 1 ? "" : "s"} · Code: {league.invite_code}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>
        ) : null}

        {/* FEED TAB */}
        {activeTab === "feed" ? (
          <View style={{ gap: 10 }}>
            {activityLoading ? (
              <View style={{ paddingVertical: 32, alignItems: "center" }}>
                <ActivityIndicator color={HOME_COLORS.primary} />
              </View>
            ) : activities.length === 0 ? (
              <View style={{ ...cardStyle, padding: 24, alignItems: "center" }}>
                <View style={{ marginBottom: 8 }}>
                  <ActivityIcon size={40} color={HOME_COLORS.mutedForeground} />
                </View>
                <Text style={{ fontSize: 14, color: HOME_COLORS.mutedForeground, textAlign: "center" }}>
                  No activity yet. Add friends to see their progress!
                </Text>
              </View>
            ) : (
              activities.map((a) => (
                <View key={a.id} style={{ ...cardStyle, padding: 12, flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
                  <UserAvatar name={a.profile?.username} url={a.profile?.avatar_url} size={32} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ fontSize: 14, color: HOME_COLORS.foreground, lineHeight: 20 }}>
                      <Text style={{ fontWeight: "600" }}>{a.profile?.username || "User"}</Text>{" "}
                      {getEventText(a.event_type, a.event_data)}
                    </Text>
                    <Text style={{ fontSize: 10, color: HOME_COLORS.mutedForeground, marginTop: 4 }}>
                      {formatRelativeTime(a.created_at)}
                    </Text>
                  </View>
                  {getEventIcon(a.event_type)}
                </View>
              ))
            )}
          </View>
        ) : null}

        {/* BATTLES (CHALLENGES) TAB */}
        {activeTab === "challenges" ? (
          <View style={{ gap: 12 }}>
            {challenges.length === 0 ? (
              <View style={{ ...cardStyle, padding: 24, alignItems: "center" }}>
                <View style={{ marginBottom: 8 }}>
                  <SwordsIcon size={40} color={HOME_COLORS.mutedForeground} />
                </View>
                <Text style={{ fontSize: 14, color: HOME_COLORS.mutedForeground, textAlign: "center" }}>
                  No challenges yet. Challenge a friend from the Friends tab!
                </Text>
              </View>
            ) : (
              challenges.map((c) => {
                const status = getChallengeStatus(c);
                const opponent = c.challenger_id === userId ? c.challenged_profile : c.challenger_profile;
                const surah = surahByNumber(c.surah_number);
                const myScore = c.challenger_id === userId ? c.challenger_score : c.challenged_score;
                const theirScore = c.challenger_id === userId ? c.challenged_score : c.challenger_score;
                const title =
                  c.surah_number === 0
                    ? "99 Names of Allah"
                    : c.surah_number === -1
                      ? "5 Pillars of Islam"
                      : c.surah_number === -2
                        ? "6 Articles of Iman"
                        : surah?.name ?? `Surah ${c.surah_number}`;

                return (
                  <View key={c.id} style={{ ...cardStyle, padding: 16 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8 }}>
                      <UserAvatar name={opponent?.username} url={opponent?.avatar_url} size={32} />
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 14, fontWeight: "500", color: HOME_COLORS.foreground }}>
                          {opponent?.username || "User"}
                        </Text>
                        <Text style={{ fontSize: 12, color: HOME_COLORS.mutedForeground }}>
                          {title} • {c.session_limit} questions
                        </Text>
                      </View>
                      <View style={{ backgroundColor: "rgba(100, 144, 110, 0.22)", borderRadius: 9999, paddingHorizontal: 8, paddingVertical: 3 }}>
                        <Text style={{ fontSize: 10, color: HOME_COLORS.foreground }}>
                          {status === "incoming" ? "New!" : status === "sent" ? "Sent" : status === "active" ? "Active" : status === "completed" ? "Done" : c.status}
                        </Text>
                      </View>
                    </View>

                    {status === "incoming" ? (
                      <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
                        <Pressable
                          onPress={() => void respondToChallenge(c.id, true)}
                          style={{ flex: 1, height: 36, borderRadius: 10, backgroundColor: HOME_COLORS.primary, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}
                        >
                          <CheckIcon size={14} color={HOME_COLORS.primaryForeground} />
                          <Text style={{ fontSize: 13, fontWeight: "600", color: HOME_COLORS.primaryForeground }}>Accept</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => void respondToChallenge(c.id, false)}
                          style={{ flex: 1, height: 36, borderRadius: 10, borderWidth: 1, borderColor: HOME_COLORS.border, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}
                        >
                          <XIcon size={14} color={HOME_COLORS.foreground} />
                          <Text style={{ fontSize: 13, color: HOME_COLORS.foreground }}>Decline</Text>
                        </Pressable>
                      </View>
                    ) : null}

                    {status === "active" && myScore !== null ? (
                      <View style={{ marginTop: 6, padding: 10, borderRadius: 10, backgroundColor: "rgba(49, 63, 53, 0.35)", alignItems: "center" }}>
                        <Text style={{ fontSize: 13, color: HOME_COLORS.mutedForeground }}>
                          Your score: <Text style={{ fontWeight: "700", color: HOME_COLORS.foreground }}>{myScore}</Text>
                        </Text>
                        <Text style={{ fontSize: 12, color: HOME_COLORS.mutedForeground, marginTop: 2 }}>
                          Waiting for {opponent?.username || "opponent"}...
                        </Text>
                      </View>
                    ) : null}

                    {status === "completed" ? (
                      <View style={{ flexDirection: "row", alignItems: "center", marginTop: 6, padding: 10, borderRadius: 10, backgroundColor: "rgba(49, 63, 53, 0.35)" }}>
                        <View style={{ flex: 1, alignItems: "center" }}>
                          <Text style={{ fontSize: 18, fontWeight: "700", color: HOME_COLORS.foreground }}>{myScore ?? "-"}</Text>
                          <Text style={{ fontSize: 10, color: HOME_COLORS.mutedForeground }}>You</Text>
                        </View>
                        <Text style={{ fontSize: 13, color: HOME_COLORS.mutedForeground }}>vs</Text>
                        <View style={{ flex: 1, alignItems: "center" }}>
                          <Text style={{ fontSize: 18, fontWeight: "700", color: HOME_COLORS.foreground }}>{theirScore ?? "-"}</Text>
                          <Text style={{ fontSize: 10, color: HOME_COLORS.mutedForeground }}>{opponent?.username}</Text>
                        </View>
                      </View>
                    ) : null}
                  </View>
                );
              })
            )}
          </View>
        ) : null}

        {/* CHAT TAB */}
        {activeTab === "chat" ? (
          <View style={{ gap: 8 }}>
            {friends.length === 0 ? (
              <View style={{ ...cardStyle, padding: 24, alignItems: "center" }}>
                <View style={{ marginBottom: 8 }}>
                  <MessageCircleIcon size={40} color={HOME_COLORS.mutedForeground} />
                </View>
                <Text style={{ fontSize: 14, color: HOME_COLORS.mutedForeground, textAlign: "center" }}>
                  Add friends to start chatting!
                </Text>
              </View>
            ) : (
              friends.map((friend) => {
                const unread = unreadPerFriend[friend.id] ?? 0;
                return (
                  <Pressable
                    key={friend.id}
                    onPress={() => setChatFriend(friend)}
                    style={{ ...cardStyle, padding: 12, flexDirection: "row", alignItems: "center", gap: 12 }}
                  >
                    <UserAvatar name={friend.username} url={friend.avatar_url} size={40} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: "500", color: HOME_COLORS.foreground }}>
                        {friend.username || "Anonymous"}
                      </Text>
                      <Text style={{ fontSize: 12, color: HOME_COLORS.mutedForeground }}>Tap to chat</Text>
                    </View>
                    {unread > 0 ? (
                      <View style={{ minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, backgroundColor: HOME_COLORS.destructive, alignItems: "center", justifyContent: "center" }}>
                        <Text style={{ fontSize: 11, fontWeight: "600", color: "#fff" }}>{unread}</Text>
                      </View>
                    ) : (
                      <MessageCircleIcon size={16} color={HOME_COLORS.mutedForeground} />
                    )}
                  </Pressable>
                );
              })
            )}
          </View>
        ) : null}
      </ScrollView>

      {/* Inline Toast Banner */}
      {statusMessage ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: 24,
            right: 24,
            bottom: Math.max(96, tabBarClearance + 24),
            alignItems: "center",
          }}
        >
          <View
            style={{
              backgroundColor: HOME_COLORS.card,
              borderWidth: 1,
              borderColor: HOME_COLORS.border,
              borderRadius: 12,
              paddingHorizontal: 16,
              paddingVertical: 10,
            }}
          >
            <Text style={{ fontSize: 13, color: HOME_COLORS.foreground }}>{statusMessage}</Text>
          </View>
        </View>
      ) : null}

      {/* Modals */}
      {userId ? (
        <>
          <ChatViewModal
            visible={Boolean(chatFriend)}
            userId={userId}
            friend={chatFriend}
            onClose={() => {
              setChatFriend(null);
              void refetchUnread();
            }}
          />
          <SendChallengeModal
            visible={Boolean(challengeTarget)}
            onClose={() => setChallengeTarget(null)}
            onSend={async (surahNum, limit) => {
              if (!challengeTarget) return;
              try {
                await createChallenge(challengeTarget, surahNum, limit);
                showToast("Challenge sent!");
              } catch {
                showToast("Failed to send challenge");
              }
            }}
          />
          <ReportUserModal
            visible={Boolean(reportTarget)}
            reporterId={userId}
            target={reportTarget}
            onClose={() => setReportTarget(null)}
            onSubmitted={showToast}
          />
          <CreateLeagueModal
            visible={showCreateLeague}
            onClose={() => setShowCreateLeague(false)}
            onCreate={createLeague}
          />
          <JoinLeagueModal
            visible={showJoinLeague}
            onClose={() => setShowJoinLeague(false)}
            onJoin={joinLeague}
          />
        </>
      ) : null}
    </View>
  );
}
