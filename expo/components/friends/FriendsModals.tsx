/**
 * Exact 1:1 ports of the Friends page modals and fullscreen ChatView:
 * - ChatView (src/pages/FriendsPage.tsx)
 * - Challenge Dialog (src/pages/FriendsPage.tsx)
 * - ReportUserDialog (src/components/social/ReportUserDialog.tsx)
 * - CreateLeagueDialog & JoinLeagueDialog
 */
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BackgroundLayer, HOME_COLORS } from "@/components/home/BackgroundLayer";
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  BookOpenIcon,
  FlagIcon,
  HeartIcon,
  SendIcon,
  StarIcon,
  SwordsIcon,
  XIcon,
} from "@/components/friends/FriendsIcons";
import {
  resolveRemoteAvatar,
  sanitizePlainText,
  submitUserReport,
  useMessages,
  type SocialProfile,
} from "@/lib/friends-sync";
import { surahs } from "@/lib/surahs";

export const UserAvatar: React.FC<{
  name: string | null | undefined;
  url: string | null | undefined;
  size?: number;
}> = ({ name, url, size = 40 }) => {
  const remote = resolveRemoteAvatar(url);
  const initial = (name?.charAt(0) ?? "?").toUpperCase();
  if (remote) {
    return (
      <Image
        source={{ uri: remote }}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: HOME_COLORS.primarySoftBg }}
      />
    );
  }
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: "rgba(100, 144, 110, 0.25)",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ fontSize: Math.round(size * 0.4), fontWeight: "600", color: HOME_COLORS.foreground }}>
        {initial}
      </Text>
    </View>
  );
};

// ── Chat View ──
export const ChatViewModal: React.FC<{
  visible: boolean;
  userId: string;
  friend: SocialProfile | null;
  onClose: () => void;
}> = ({ visible, userId, friend, onClose }) => {
  const insets = useSafeAreaInsets();
  const { messages, loading, sendMessage } = useMessages(userId, visible && friend ? friend.id : null);
  const [input, setInput] = useState("");
  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    }
  }, [messages.length]);

  const handleSend = async () => {
    if (!input.trim()) return;
    const sanitized = sanitizePlainText(input);
    if (!sanitized) return;
    setInput("");
    await sendMessage(sanitized);
  };

  return (
    <Modal visible={visible && Boolean(friend)} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: HOME_COLORS.background }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <BackgroundLayer />

        {/* Header */}
        <View
          style={{
            paddingTop: insets.top,
            backgroundColor: "rgba(28, 38, 31, 0.90)",
            borderBottomWidth: 1,
            borderBottomColor: HOME_COLORS.cardBorder,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 16 }}>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Back"
              style={{ width: 36, height: 36, alignItems: "center", justifyContent: "center" }}
            >
              <ArrowLeftIcon size={20} color={HOME_COLORS.foreground} />
            </Pressable>
            <UserAvatar name={friend?.username} url={friend?.avatar_url} size={32} />
            <Text style={{ fontSize: 16, fontWeight: "500", color: HOME_COLORS.foreground }}>
              {friend?.username || "Anonymous"}
            </Text>
          </View>
        </View>

        {/* Messages */}
        {loading ? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <ActivityIndicator color={HOME_COLORS.primary} />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => m.id}
            contentContainerStyle={{ padding: 16, gap: 8, flexGrow: 1 }}
            ListEmptyComponent={
              <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 48 }}>
                <Text style={{ fontSize: 14, color: HOME_COLORS.mutedForeground }}>
                  No messages yet. Say salam! 👋
                </Text>
              </View>
            }
            renderItem={({ item: msg }) => {
              const isMine = msg.sender_id === userId;
              const time = new Date(msg.created_at).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              });
              return (
                <View style={{ flexDirection: "row", justifyContent: isMine ? "flex-end" : "flex-start" }}>
                  <View
                    style={{
                      maxWidth: "75%",
                      borderRadius: 16,
                      borderBottomRightRadius: isMine ? 4 : 16,
                      borderBottomLeftRadius: isMine ? 16 : 4,
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                      backgroundColor: isMine ? HOME_COLORS.primary : HOME_COLORS.cardFrosted,
                      borderWidth: isMine ? 0 : 1,
                      borderColor: HOME_COLORS.cardBorder,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 14,
                        lineHeight: 20,
                        color: isMine ? HOME_COLORS.primaryForeground : HOME_COLORS.foreground,
                      }}
                    >
                      {msg.content}
                    </Text>
                    <Text
                      style={{
                        fontSize: 10,
                        marginTop: 4,
                        color: isMine ? "rgba(246, 243, 236, 0.75)" : HOME_COLORS.mutedForeground,
                      }}
                    >
                      {time}
                    </Text>
                  </View>
                </View>
              );
            }}
          />
        )}

        {/* Composer */}
        <View
          style={{
            paddingHorizontal: 16,
            paddingTop: 12,
            paddingBottom: Math.max(12, insets.bottom + 8),
            backgroundColor: "rgba(28, 38, 31, 0.90)",
            borderTopWidth: 1,
            borderTopColor: HOME_COLORS.cardBorder,
          }}
        >
          <View style={{ flexDirection: "row", gap: 8, maxWidth: 512, alignSelf: "center", width: "100%" }}>
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="Type a message..."
              placeholderTextColor={HOME_COLORS.mutedForeground}
              maxLength={500}
              returnKeyType="send"
              onSubmitEditing={() => void handleSend()}
              style={{
                flex: 1,
                height: 44,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: HOME_COLORS.border,
                backgroundColor: HOME_COLORS.background,
                color: HOME_COLORS.foreground,
                paddingHorizontal: 14,
                fontSize: 15,
              }}
            />
            <Pressable
              onPress={() => void handleSend()}
              disabled={!input.trim()}
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                backgroundColor: HOME_COLORS.primary,
                alignItems: "center",
                justifyContent: "center",
                opacity: input.trim() ? 1 : 0.45,
              }}
            >
              <SendIcon size={16} color={HOME_COLORS.primaryForeground} />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

// ── Send Challenge Modal ──
export const SendChallengeModal: React.FC<{
  visible: boolean;
  onClose: () => void;
  onSend: (surahNumber: number, sessionLimit: number) => Promise<void>;
}> = ({ visible, onClose, onSend }) => {
  const [challengeType, setChallengeType] = useState<"surah" | "names" | "pillars" | "iman">("surah");
  const [selectedSurah, setSelectedSurah] = useState(1);
  const [questionCount, setQuestionCount] = useState(10);
  const [sending, setSending] = useState(false);

  const surahInfo = surahs.find((s) => s.number === selectedSurah) ?? surahs[0]!;
  const maxQ = challengeType === "names" ? 99 : surahInfo.ayahs;
  const minQ = challengeType === "names" ? 5 : Math.min(10, surahInfo.ayahs);
  const clampedQ = Math.min(maxQ, Math.max(minQ, questionCount));

  const handleSubmit = async () => {
    setSending(true);
    try {
      const surahNum =
        challengeType === "names" ? 0 : challengeType === "pillars" ? -1 : challengeType === "iman" ? -2 : selectedSurah;
      const limit =
        challengeType === "pillars" ? 5 : challengeType === "iman" ? 6 : clampedQ;
      await onSend(surahNum, limit);
      onClose();
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.65)", justifyContent: "center", paddingHorizontal: 20 }}>
        <View
          style={{
            backgroundColor: HOME_COLORS.card,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: HOME_COLORS.border,
            padding: 20,
            maxHeight: "82%",
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
            <Text style={{ fontSize: 18, fontWeight: "600", color: HOME_COLORS.foreground }}>Send Challenge</Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <XIcon size={18} color={HOME_COLORS.mutedForeground} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Type grid */}
            <View style={{ gap: 8, marginBottom: 16 }}>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {(
                  [
                    { id: "surah", label: "Surah Quiz", Icon: BookOpenIcon },
                    { id: "names", label: "99 Names", Icon: StarIcon },
                  ] as const
                ).map(({ id, label, Icon }) => {
                  const active = challengeType === id;
                  return (
                    <Pressable
                      key={id}
                      onPress={() => setChallengeType(id)}
                      style={{
                        flex: 1,
                        height: 40,
                        borderRadius: 10,
                        borderWidth: 1,
                        borderColor: active ? HOME_COLORS.primary : HOME_COLORS.border,
                        backgroundColor: active ? HOME_COLORS.primary : "transparent",
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6,
                      }}
                    >
                      <Icon size={15} color={active ? HOME_COLORS.primaryForeground : HOME_COLORS.foreground} />
                      <Text style={{ fontSize: 13, fontWeight: "500", color: active ? HOME_COLORS.primaryForeground : HOME_COLORS.foreground }}>
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {(
                  [
                    { id: "pillars", label: "5 Pillars", Icon: BookOpenIcon },
                    { id: "iman", label: "6 Articles", Icon: HeartIcon },
                  ] as const
                ).map(({ id, label, Icon }) => {
                  const active = challengeType === id;
                  return (
                    <Pressable
                      key={id}
                      onPress={() => setChallengeType(id)}
                      style={{
                        flex: 1,
                        height: 40,
                        borderRadius: 10,
                        borderWidth: 1,
                        borderColor: active ? HOME_COLORS.primary : HOME_COLORS.border,
                        backgroundColor: active ? HOME_COLORS.primary : "transparent",
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6,
                      }}
                    >
                      <Icon size={15} color={active ? HOME_COLORS.primaryForeground : HOME_COLORS.foreground} />
                      <Text style={{ fontSize: 13, fontWeight: "500", color: active ? HOME_COLORS.primaryForeground : HOME_COLORS.foreground }}>
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {challengeType === "surah" ? (
              <View style={{ gap: 12, marginBottom: 16 }}>
                <Text style={{ fontSize: 13, color: HOME_COLORS.mutedForeground }}>Choose a surah to compete on:</Text>
                <ScrollView
                  style={{
                    maxHeight: 160,
                    borderWidth: 1,
                    borderColor: HOME_COLORS.border,
                    borderRadius: 12,
                    backgroundColor: HOME_COLORS.background,
                  }}
                >
                  {surahs.map((s) => {
                    const active = s.number === selectedSurah;
                    return (
                      <Pressable
                        key={s.number}
                        onPress={() => {
                          setSelectedSurah(s.number);
                          setQuestionCount(s.ayahs < 10 ? s.ayahs : Math.max(10, Math.min(questionCount, s.ayahs)));
                        }}
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 10,
                          backgroundColor: active ? HOME_COLORS.primarySoftBg : "transparent",
                          borderBottomWidth: 1,
                          borderBottomColor: "rgba(49, 63, 53, 0.35)",
                        }}
                      >
                        <Text style={{ fontSize: 13, color: active ? HOME_COLORS.primary : HOME_COLORS.foreground }}>
                          {s.number}. {s.name} ({s.ayahs} ayahs)
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ) : challengeType === "pillars" ? (
              <Text style={{ fontSize: 14, color: HOME_COLORS.mutedForeground, marginBottom: 16 }}>
                Test your knowledge of the 5 Pillars of Islam!
              </Text>
            ) : challengeType === "iman" ? (
              <Text style={{ fontSize: 14, color: HOME_COLORS.mutedForeground, marginBottom: 16 }}>
                Test your knowledge of the 6 Articles of Iman!
              </Text>
            ) : null}

            {(challengeType === "surah" && surahInfo.ayahs >= 10) || challengeType === "names" ? (
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 13, color: HOME_COLORS.mutedForeground, marginBottom: 8 }}>
                  Number of questions:{" "}
                  <Text style={{ fontWeight: "600", color: HOME_COLORS.foreground }}>
                    {challengeType === "surah" && clampedQ >= maxQ ? "All" : clampedQ}
                  </Text>
                </Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <Pressable
                    onPress={() => setQuestionCount(Math.max(minQ, clampedQ - 5))}
                    style={{
                      width: 40,
                      height: 36,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: HOME_COLORS.border,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ color: HOME_COLORS.foreground, fontSize: 18 }}>-</Text>
                  </Pressable>
                  <Text style={{ flex: 1, textAlign: "center", color: HOME_COLORS.foreground, fontSize: 15, fontWeight: "600" }}>
                    {clampedQ} / {maxQ}
                  </Text>
                  <Pressable
                    onPress={() => setQuestionCount(Math.min(maxQ, clampedQ + 5))}
                    style={{
                      width: 40,
                      height: 36,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: HOME_COLORS.border,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ color: HOME_COLORS.foreground, fontSize: 18 }}>+</Text>
                  </Pressable>
                </View>
              </View>
            ) : challengeType === "surah" ? (
              <Text style={{ fontSize: 13, color: HOME_COLORS.mutedForeground, marginBottom: 16 }}>
                Questions: <Text style={{ fontWeight: "600", color: HOME_COLORS.foreground }}>{surahInfo.ayahs} (all ayahs)</Text>
              </Text>
            ) : null}

            <Pressable
              disabled={sending}
              onPress={() => void handleSubmit()}
              style={{
                height: 44,
                borderRadius: 12,
                backgroundColor: HOME_COLORS.primary,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                opacity: sending ? 0.6 : 1,
              }}
            >
              <SwordsIcon size={16} color={HOME_COLORS.primaryForeground} />
              <Text style={{ fontSize: 15, fontWeight: "600", color: HOME_COLORS.primaryForeground }}>
                {sending ? "Sending..." : "Send Challenge"}
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

// ── Report User Modal ──
const REPORT_REASONS = [
  { id: "foul_name", label: "Inappropriate Username", icon: "🚫" },
  { id: "harassment", label: "Harassment", icon: "⚠️" },
  { id: "spam", label: "Spam / Bot", icon: "🤖" },
  { id: "cheating", label: "Cheating", icon: "🎮" },
  { id: "impersonation", label: "Impersonation", icon: "🎭" },
  { id: "other", label: "Other", icon: "📝" },
];

export const ReportUserModal: React.FC<{
  visible: boolean;
  reporterId: string;
  target: { id: string; username: string | null } | null;
  onClose: () => void;
  onSubmitted: (msg: string) => void;
}> = ({ visible, reporterId, target, onClose, onSubmitted }) => {
  const [reason, setReason] = useState<string | null>(null);
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!reason || !target) return;
    setSubmitting(true);
    const { error } = await submitUserReport(reporterId, target.id, reason, details);
    setSubmitting(false);
    if (error) {
      onSubmitted("Failed to submit report. Please try again.");
    } else {
      setReason(null);
      setDetails("");
      onClose();
      onSubmitted("Report submitted. Our team will review it.");
    }
  };

  return (
    <Modal visible={visible && Boolean(target)} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.65)", justifyContent: "center", paddingHorizontal: 20 }}>
        <View
          style={{
            backgroundColor: HOME_COLORS.card,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: HOME_COLORS.border,
            padding: 20,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <FlagIcon size={18} color={HOME_COLORS.destructive} />
              <Text style={{ fontSize: 17, fontWeight: "600", color: HOME_COLORS.foreground }}>
                Report {target?.username || "User"}
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={8}>
              <XIcon size={18} color={HOME_COLORS.mutedForeground} />
            </Pressable>
          </View>

          <Text style={{ fontSize: 13, color: HOME_COLORS.mutedForeground, marginBottom: 10 }}>
            Why are you reporting this user?
          </Text>

          <View style={{ gap: 8, marginBottom: 14 }}>
            {[0, 2, 4].map((start) => (
              <View key={start} style={{ flexDirection: "row", gap: 8 }}>
                {REPORT_REASONS.slice(start, start + 2).map((r) => {
                  const active = reason === r.id;
                  return (
                    <Pressable
                      key={r.id}
                      onPress={() => setReason(r.id)}
                      style={{
                        flex: 1,
                        padding: 10,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: active ? HOME_COLORS.primary : HOME_COLORS.border,
                        backgroundColor: active ? HOME_COLORS.primarySoftBg : HOME_COLORS.background,
                      }}
                    >
                      <Text style={{ fontSize: 12, color: active ? HOME_COLORS.foreground : HOME_COLORS.mutedForeground }}>
                        {r.icon} {r.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>

          <Text style={{ fontSize: 13, color: HOME_COLORS.mutedForeground, marginBottom: 6 }}>
            Additional details (optional)
          </Text>
          <TextInput
            value={details}
            onChangeText={setDetails}
            placeholder="Describe what happened..."
            placeholderTextColor={HOME_COLORS.mutedForeground}
            multiline
            maxLength={500}
            style={{
              height: 76,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: HOME_COLORS.border,
              backgroundColor: HOME_COLORS.background,
              color: HOME_COLORS.foreground,
              padding: 10,
              fontSize: 14,
              textAlignVertical: "top",
              marginBottom: 12,
            }}
          />

          <View
            style={{
              flexDirection: "row",
              gap: 8,
              padding: 10,
              borderRadius: 10,
              backgroundColor: "rgba(49, 63, 53, 0.35)",
              marginBottom: 14,
            }}
          >
            <AlertTriangleIcon size={16} color={HOME_COLORS.mutedForeground} />
            <Text style={{ flex: 1, fontSize: 11, color: HOME_COLORS.mutedForeground }}>
              Reports are reviewed by our team. False reports may result in action against your account.
            </Text>
          </View>

          <Pressable
            disabled={!reason || submitting}
            onPress={() => void handleSubmit()}
            style={{
              height: 44,
              borderRadius: 12,
              backgroundColor: HOME_COLORS.primary,
              alignItems: "center",
              justifyContent: "center",
              opacity: !reason || submitting ? 0.5 : 1,
            }}
          >
            <Text style={{ fontSize: 15, fontWeight: "600", color: HOME_COLORS.primaryForeground }}>
              {submitting ? "Submitting..." : "Submit Report"}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};

// ── Create League Modal ──
export const CreateLeagueModal: React.FC<{
  visible: boolean;
  onClose: () => void;
  onCreate: (name: string, description?: string) => Promise<{ error: unknown }>;
}> = ({ visible, onClose, onCreate }) => {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!name.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    const { error } = await onCreate(name.trim(), description.trim() || undefined);
    setLoading(false);
    if (error) {
      setErrorMsg(error instanceof Error ? error.message : "Could not create league");
    } else {
      setName("");
      setDescription("");
      onClose();
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.65)", justifyContent: "center", paddingHorizontal: 20 }}>
        <View
          style={{
            backgroundColor: HOME_COLORS.card,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: HOME_COLORS.border,
            padding: 20,
          }}
        >
          <Text style={{ fontSize: 17, fontWeight: "600", color: HOME_COLORS.foreground, marginBottom: 12 }}>
            Create League
          </Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="League name"
            placeholderTextColor={HOME_COLORS.mutedForeground}
            style={{
              height: 44,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: HOME_COLORS.border,
              backgroundColor: HOME_COLORS.background,
              color: HOME_COLORS.foreground,
              paddingHorizontal: 12,
              marginBottom: 10,
            }}
          />
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Description (optional)"
            placeholderTextColor={HOME_COLORS.mutedForeground}
            style={{
              height: 44,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: HOME_COLORS.border,
              backgroundColor: HOME_COLORS.background,
              color: HOME_COLORS.foreground,
              paddingHorizontal: 12,
              marginBottom: 12,
            }}
          />
          {errorMsg ? <Text style={{ color: HOME_COLORS.destructive, fontSize: 12, marginBottom: 8 }}>{errorMsg}</Text> : null}
          <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8 }}>
            <Pressable onPress={onClose} style={{ paddingHorizontal: 14, paddingVertical: 10 }}>
              <Text style={{ color: HOME_COLORS.mutedForeground, fontSize: 14 }}>Cancel</Text>
            </Pressable>
            <Pressable
              disabled={!name.trim() || loading}
              onPress={() => void handleSubmit()}
              style={{
                paddingHorizontal: 18,
                paddingVertical: 10,
                borderRadius: 10,
                backgroundColor: HOME_COLORS.primary,
                opacity: !name.trim() || loading ? 0.5 : 1,
              }}
            >
              <Text style={{ color: HOME_COLORS.primaryForeground, fontWeight: "600", fontSize: 14 }}>
                {loading ? "Creating..." : "Create"}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

// ── Join League Modal ──
export const JoinLeagueModal: React.FC<{
  visible: boolean;
  onClose: () => void;
  onJoin: (code: string) => Promise<{ error: unknown }>;
}> = ({ visible, onClose, onJoin }) => {
  const [code, setCode] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!code.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    const { error } = await onJoin(code.trim());
    setLoading(false);
    if (error) {
      setErrorMsg(error instanceof Error ? error.message : "Invalid invite code");
    } else {
      setCode("");
      onClose();
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.65)", justifyContent: "center", paddingHorizontal: 20 }}>
        <View
          style={{
            backgroundColor: HOME_COLORS.card,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: HOME_COLORS.border,
            padding: 20,
          }}
        >
          <Text style={{ fontSize: 17, fontWeight: "600", color: HOME_COLORS.foreground, marginBottom: 12 }}>
            Join League
          </Text>
          <TextInput
            value={code}
            onChangeText={setCode}
            placeholder="Enter invite code"
            placeholderTextColor={HOME_COLORS.mutedForeground}
            autoCapitalize="none"
            autoCorrect={false}
            style={{
              height: 44,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: HOME_COLORS.border,
              backgroundColor: HOME_COLORS.background,
              color: HOME_COLORS.foreground,
              paddingHorizontal: 12,
              marginBottom: 12,
            }}
          />
          {errorMsg ? <Text style={{ color: HOME_COLORS.destructive, fontSize: 12, marginBottom: 8 }}>{errorMsg}</Text> : null}
          <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8 }}>
            <Pressable onPress={onClose} style={{ paddingHorizontal: 14, paddingVertical: 10 }}>
              <Text style={{ color: HOME_COLORS.mutedForeground, fontSize: 14 }}>Cancel</Text>
            </Pressable>
            <Pressable
              disabled={!code.trim() || loading}
              onPress={() => void handleSubmit()}
              style={{
                paddingHorizontal: 18,
                paddingVertical: 10,
                borderRadius: 10,
                backgroundColor: HOME_COLORS.primary,
                opacity: !code.trim() || loading ? 0.5 : 1,
              }}
            >
              <Text style={{ color: HOME_COLORS.primaryForeground, fontWeight: "600", fontSize: 14 }}>
                {loading ? "Joining..." : "Join"}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};
