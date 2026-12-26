import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import { FlatList, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { tick } from "@/lib/haptics";
import { clampPage, firstPageOfHizb, firstPageOfJuz, firstPageOfSurah, juzOfPage } from "@/lib/mushaf-data";
import type { MushafEditionId, PageBookmark } from "@/lib/preferences";
import { QURAN_FONT } from "@/lib/quran";
import { surahs } from "@/lib/surahs";
import { symbolProps } from "@/lib/symbols";
import { mushafPaperPalette, type MushafPaperTokens } from "@/lib/theme";

type Props = {
  visible: boolean;
  onClose: () => void;
  currentPage: number;
  edition: MushafEditionId;
  bookmarks: PageBookmark[];
  paperColors: MushafPaperTokens;
  onJumpToPage: (page: number) => void;
};

type NavTab = "surah" | "juz" | "hizb" | "bookmarks";

export function MushafNavSheet({
  visible,
  onClose,
  currentPage,
  edition,
  bookmarks,
  paperColors,
  onJumpToPage,
}: Props) {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<NavTab>("surah");
  const [query, setQuery] = useState("");
  const [pageInput, setPageInput] = useState("");

  const btnInk = paperColors === mushafPaperPalette.dark ? "#0f170f" : "#ffffff";

  const filteredSurahs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return surahs;
    return surahs.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.meaning.toLowerCase().includes(q) ||
        String(s.number) === q,
    );
  }, [query]);

  const jump = (page: number) => {
    tick();
    onJumpToPage(clampPage(page));
    onClose();
  };

  const handleGoPage = () => {
    const n = Number(pageInput);
    if (!Number.isFinite(n) || n < 1 || n > 604) return;
    setPageInput("");
    jump(n);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close Mushaf navigation" />
        <View
          style={{
            backgroundColor: paperColors.chrome,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            height: "84%",
            borderTopWidth: 1,
            borderColor: paperColors.border,
            paddingBottom: Math.max(insets.bottom, 16),
          }}
        >
          <View style={{ alignItems: "center", paddingTop: 10, paddingBottom: 6 }}>
            <View style={{ width: 38, height: 4, borderRadius: 2, backgroundColor: paperColors.border }} />
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 12 }}>
            <View>
              <Text style={{ fontSize: 19, fontWeight: "700", color: paperColors.ink }}>Navigate Mushaf</Text>
              <Text style={{ fontSize: 13, color: paperColors.muted, marginTop: 2 }}>
                Page {currentPage} · Juz {juzOfPage(currentPage)}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: paperColors.badgeBg }}
            >
              <SymbolView {...symbolProps("xmark")} tintColor={paperColors.ink} size={18} />
            </Pressable>
          </View>

          {/* Direct page jump */}
          <View style={{ flexDirection: "row", paddingHorizontal: 20, marginBottom: 12, gap: 8 }}>
            <TextInput
              value={pageInput}
              onChangeText={setPageInput}
              keyboardType="number-pad"
              placeholder="Jump to page (1–604)"
              placeholderTextColor={paperColors.muted}
              returnKeyType="go"
              onSubmitEditing={handleGoPage}
              style={{
                flex: 1,
                height: 42,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: paperColors.border,
                backgroundColor: paperColors.paper,
                color: paperColors.ink,
                paddingHorizontal: 14,
                fontSize: 14,
              }}
            />
            <Pressable
              onPress={handleGoPage}
              style={{
                height: 42,
                paddingHorizontal: 18,
                borderRadius: 12,
                backgroundColor: paperColors.accent,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: "700", color: btnInk }}>Go</Text>
            </Pressable>
          </View>

          {/* Tabs */}
          <View style={{ flexDirection: "row", marginHorizontal: 20, marginBottom: 12, padding: 3, borderRadius: 12, backgroundColor: paperColors.badgeBg }}>
            {(
              [
                { id: "surah", label: "Surah" },
                { id: "juz", label: "Juz" },
                { id: "hizb", label: "Hizb" },
                { id: "bookmarks", label: "Saved" },
              ] as const
            ).map((item) => {
              const active = tab === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => {
                    tick();
                    setTab(item.id);
                  }}
                  style={{
                    flex: 1,
                    paddingVertical: 8,
                    borderRadius: 9,
                    alignItems: "center",
                    backgroundColor: active ? paperColors.accent : "transparent",
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: "700", color: active ? btnInk : paperColors.muted }}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {tab === "surah" ? (
            <View style={{ flex: 1 }}>
              <View style={{ paddingHorizontal: 20, marginBottom: 8 }}>
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Filter surah by name or number"
                  placeholderTextColor={paperColors.muted}
                  style={{
                    height: 40,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: paperColors.border,
                    backgroundColor: paperColors.paper,
                    color: paperColors.ink,
                    paddingHorizontal: 12,
                    fontSize: 14,
                  }}
                />
              </View>
              <FlatList
                data={filteredSurahs}
                keyExtractor={(s) => String(s.number)}
                contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
                renderItem={({ item }) => {
                  const p = firstPageOfSurah(item.number, edition);
                  return (
                    <Pressable
                      onPress={() => jump(p)}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        paddingVertical: 11,
                        borderBottomWidth: 1,
                        borderColor: paperColors.border,
                        gap: 12,
                      }}
                    >
                      <Text style={{ width: 28, fontSize: 13, color: paperColors.muted, fontVariant: ["tabular-nums"] }}>
                        {item.number}
                      </Text>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 15, fontWeight: "600", color: paperColors.ink }}>{item.name}</Text>
                        <Text style={{ fontSize: 12, color: paperColors.muted }}>Page {p}</Text>
                      </View>
                      <Text style={{ fontFamily: QURAN_FONT, fontSize: 22, color: paperColors.ink }}>{item.arabic}</Text>
                    </Pressable>
                  );
                }}
              />
            </View>
          ) : tab === "juz" ? (
            <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24, flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              {Array.from({ length: 30 }, (_, i) => i + 1).map((juz) => {
                const p = firstPageOfJuz(juz);
                const active = juzOfPage(currentPage) === juz;
                return (
                  <Pressable
                    key={juz}
                    onPress={() => jump(p)}
                    style={{
                      width: "30.5%",
                      paddingVertical: 14,
                      borderRadius: 12,
                      alignItems: "center",
                      backgroundColor: active ? paperColors.accent : paperColors.badgeBg,
                      borderWidth: 1,
                      borderColor: active ? paperColors.accent : paperColors.border,
                    }}
                  >
                    <Text style={{ fontSize: 14, fontWeight: "700", color: active ? btnInk : paperColors.ink }}>
                      Juz {juz}
                    </Text>
                    <Text style={{ fontSize: 11, color: active ? btnInk : paperColors.muted, marginTop: 2 }}>p. {p}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : tab === "hizb" ? (
            <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24, flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {Array.from({ length: 60 }, (_, i) => i + 1).map((hizb) => {
                const p = firstPageOfHizb(hizb);
                return (
                  <Pressable
                    key={hizb}
                    onPress={() => jump(p)}
                    style={{
                      width: "22.8%",
                      paddingVertical: 12,
                      borderRadius: 10,
                      alignItems: "center",
                      backgroundColor: paperColors.badgeBg,
                      borderWidth: 1,
                      borderColor: paperColors.border,
                    }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: "700", color: paperColors.ink }}>H {hizb}</Text>
                    <Text style={{ fontSize: 11, color: paperColors.muted, marginTop: 2 }}>p. {p}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : (
            <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24, gap: 10 }}>
              {bookmarks.length === 0 ? (
                <Text style={{ fontSize: 15, color: paperColors.muted, textAlign: "center", paddingVertical: 40 }}>
                  No saved Mushaf pages yet. Tap the bookmark icon on any page to keep it here.
                </Text>
              ) : (
                bookmarks.map((b) => (
                  <Pressable
                    key={`${b.edition}:${b.page}`}
                    onPress={() => jump(b.page)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: 14,
                      borderRadius: 14,
                      backgroundColor: paperColors.badgeBg,
                      borderWidth: 1,
                      borderColor: paperColors.border,
                    }}
                  >
                    <View>
                      <Text style={{ fontSize: 15, fontWeight: "700", color: paperColors.ink }}>Page {b.page}</Text>
                      <Text style={{ fontSize: 12, color: paperColors.muted, marginTop: 2 }}>
                        Juz {juzOfPage(b.page)} · {b.edition === "madani_1405" ? "Madani 1405" : "Madani 1421"}
                      </Text>
                    </View>
                    <SymbolView {...symbolProps("bookmark.fill")} tintColor={paperColors.accent} size={20} />
                  </Pressable>
                ))
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}
