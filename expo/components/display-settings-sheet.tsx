import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Modal, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { tick } from "@/lib/haptics";
import { updatePreferences, usePreferences, type AppColorMode } from "@/lib/preferences";
import { TRANSLATIONS, translationById } from "@/lib/quran";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type Props = {
  visible: boolean;
  onClose: () => void;
};

export function DisplaySettingsSheet({ visible, onClose }: Props) {
  const colors = useThemeColors();
  const prefs = usePreferences();
  const insets = useSafeAreaInsets();
  const [showTranslations, setShowTranslations] = useState(false);

  const selectedTranslation = translationById(prefs.translationId);

  const stepArabic = (delta: number) => {
    tick();
    const next = Math.min(1.5, Math.max(0.8, Math.round((prefs.arabicFontScale + delta) * 10) / 10));
    updatePreferences({ arabicFontScale: next });
  };

  const stepTranslation = (delta: number) => {
    tick();
    const next = Math.min(1.4, Math.max(0.85, Math.round((prefs.translationFontScale + delta) * 20) / 20));
    updatePreferences({ translationFontScale: next });
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close display settings" />
        <View
          style={{
            backgroundColor: colors.card,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            maxHeight: "86%",
            borderTopWidth: 1,
            borderColor: colors.border,
            paddingBottom: Math.max(insets.bottom, 16),
          }}
        >
          <View style={{ alignItems: "center", paddingTop: 10, paddingBottom: 6 }}>
            <View style={{ width: 38, height: 4, borderRadius: 2, backgroundColor: colors.border }} />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 12 }}>
            <Text style={{ fontSize: 19, fontWeight: "700", color: colors.foreground }}>Display Settings</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 20, backgroundColor: colors.secondary }}
            >
              <SymbolView {...symbolProps("xmark")} tintColor={colors.foreground} size={18} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24, gap: 16 }}>
            {/* Theme */}
            <View>
              <Text style={{ fontSize: 13, fontWeight: "600", color: colors.mutedForeground, marginBottom: 8 }}>Appearance</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {(["dark", "light", "system"] as AppColorMode[]).map((mode) => {
                  const active = prefs.colorMode === mode;
                  return (
                    <Pressable
                      key={mode}
                      onPress={() => {
                        tick();
                        updatePreferences({ colorMode: mode });
                      }}
                      style={{
                        flex: 1,
                        paddingVertical: 10,
                        borderRadius: 12,
                        alignItems: "center",
                        backgroundColor: active ? colors.primary : colors.secondary,
                        borderWidth: 1,
                        borderColor: active ? colors.primary : colors.border,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 14,
                          fontWeight: "600",
                          textTransform: "capitalize",
                          color: active ? colors.primaryForeground : colors.foreground,
                        }}
                      >
                        {mode}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Toggles */}
            <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 12 }}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={{ fontSize: 16, fontWeight: "600", color: colors.foreground }}>Translation</Text>
                  <Text style={{ fontSize: 12, color: colors.mutedForeground, marginTop: 2 }}>{selectedTranslation.name}</Text>
                </View>
                <Switch
                  value={prefs.showTranslation}
                  onValueChange={(v) => updatePreferences({ showTranslation: v })}
                  trackColor={{ false: colors.secondary, true: colors.primary }}
                />
              </View>

              <View style={{ height: 1, backgroundColor: colors.border }} />
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 12 }}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={{ fontSize: 16, fontWeight: "600", color: colors.foreground }}>Transliteration</Text>
                  <Text style={{ fontSize: 12, color: colors.mutedForeground, marginTop: 2 }}>Latin pronunciation below Arabic</Text>
                </View>
                <Switch
                  value={prefs.showTransliteration}
                  onValueChange={(v) => updatePreferences({ showTransliteration: v })}
                  trackColor={{ false: colors.secondary, true: colors.primary }}
                />
              </View>

              <View style={{ height: 1, backgroundColor: colors.border }} />
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 12 }}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={{ fontSize: 16, fontWeight: "600", color: colors.foreground }}>Word-by-Word</Text>
                  <Text style={{ fontSize: 12, color: colors.mutedForeground, marginTop: 2 }}>Show word meanings inline</Text>
                </View>
                <Switch
                  value={prefs.showWordByWord}
                  onValueChange={(v) => updatePreferences({ showWordByWord: v })}
                  trackColor={{ false: colors.secondary, true: colors.primary }}
                />
              </View>
            </View>

            {/* Translation edition selector */}
            <View>
              <Pressable
                onPress={() => {
                  tick();
                  setShowTranslations((v) => !v);
                }}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: 14,
                  borderRadius: 14,
                  backgroundColor: colors.secondary,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={{ fontSize: 12, color: colors.mutedForeground }}>Translation Edition</Text>
                  <Text style={{ fontSize: 15, fontWeight: "600", color: colors.foreground, marginTop: 2 }}>
                    {selectedTranslation.name} ({selectedTranslation.language})
                  </Text>
                </View>
                <SymbolView {...symbolProps(showTranslations ? "chevron.up" : "chevron.down")} tintColor={colors.mutedForeground} size={18} />
              </Pressable>

              {showTranslations ? (
                <View style={{ marginTop: 8, gap: 6 }}>
                  {TRANSLATIONS.map((t) => {
                    const active = t.id === prefs.translationId;
                    return (
                      <Pressable
                        key={t.id}
                        onPress={() => {
                          tick();
                          updatePreferences({ translationId: t.id, showTranslation: true });
                          setShowTranslations(false);
                        }}
                        style={{
                          paddingHorizontal: 14,
                          paddingVertical: 11,
                          borderRadius: 12,
                          borderWidth: 1,
                          borderColor: active ? colors.primary : colors.border,
                          backgroundColor: active ? colors.secondary : "transparent",
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "space-between",
                        }}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 14, fontWeight: "600", color: active ? colors.primary : colors.foreground }}>
                            {t.name}
                          </Text>
                          <Text style={{ fontSize: 12, color: colors.mutedForeground, marginTop: 1 }}>
                            {t.author} · {t.language}
                          </Text>
                        </View>
                        {active ? <SymbolView {...symbolProps("checkmark")} tintColor={colors.primary} size={18} /> : null}
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </View>

            {/* Font scaling */}
            <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 14, gap: 14 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text style={{ fontSize: 15, fontWeight: "600", color: colors.foreground }}>Arabic Size</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Pressable
                    onPress={() => stepArabic(-0.1)}
                    style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center" }}
                  >
                    <Text style={{ fontSize: 16, fontWeight: "700", color: colors.foreground }}>A-</Text>
                  </Pressable>
                  <Text style={{ width: 46, textAlign: "center", fontSize: 14, fontWeight: "600", color: colors.foreground, fontVariant: ["tabular-nums"] }}>
                    {Math.round(prefs.arabicFontScale * 100)}%
                  </Text>
                  <Pressable
                    onPress={() => stepArabic(0.1)}
                    style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center" }}
                  >
                    <Text style={{ fontSize: 16, fontWeight: "700", color: colors.foreground }}>A+</Text>
                  </Pressable>
                </View>
              </View>

              <View style={{ height: 1, backgroundColor: colors.border }} />

              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text style={{ fontSize: 15, fontWeight: "600", color: colors.foreground }}>Translation Size</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Pressable
                    onPress={() => stepTranslation(-0.05)}
                    style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center" }}
                  >
                    <Text style={{ fontSize: 15, fontWeight: "700", color: colors.foreground }}>a-</Text>
                  </Pressable>
                  <Text style={{ width: 46, textAlign: "center", fontSize: 14, fontWeight: "600", color: colors.foreground, fontVariant: ["tabular-nums"] }}>
                    {Math.round(prefs.translationFontScale * 100)}%
                  </Text>
                  <Pressable
                    onPress={() => stepTranslation(0.05)}
                    style={{ width: 38, height: 38, borderRadius: 10, backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center" }}
                  >
                    <Text style={{ fontSize: 15, fontWeight: "700", color: colors.foreground }}>a+</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
