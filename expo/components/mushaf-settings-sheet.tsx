import { SymbolView } from "expo-symbols";
import { Modal, Pressable, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { tick } from "@/lib/haptics";
import { updatePreferences, usePreferences, type MushafEditionId, type MushafPaperMode } from "@/lib/preferences";
import { symbolProps } from "@/lib/symbols";
import { mushafPaperPalette, type MushafPaperTokens } from "@/lib/theme";

type Props = {
  visible: boolean;
  onClose: () => void;
  paperColors: MushafPaperTokens;
};

const PAPERS: { id: MushafPaperMode; label: string; bg: string; ink: string }[] = [
  { id: "white", label: "White", bg: "#ffffff", ink: "#1a1a1a" },
  { id: "sepia", label: "Sepia", bg: "#f4ecd8", ink: "#2c2416" },
  { id: "dark", label: "Dark", bg: "#121812", ink: "#e8e4da" },
];

const EDITIONS: { id: MushafEditionId; title: string; subtitle: string }[] = [
  { id: "madani_1421", title: "Madani 1421", subtitle: "New Madina layout (default)" },
  { id: "madani_1405", title: "Madani 1405", subtitle: "Old Madina layout" },
];

export function MushafSettingsSheet({ visible, onClose, paperColors }: Props) {
  const prefs = usePreferences();
  const insets = useSafeAreaInsets();
  const btnInk = paperColors === mushafPaperPalette.dark ? "#0f170f" : "#ffffff";

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close Mushaf settings" />
        <View
          style={{
            backgroundColor: paperColors.chrome,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            borderTopWidth: 1,
            borderColor: paperColors.border,
            paddingBottom: Math.max(insets.bottom, 20),
            paddingHorizontal: 20,
          }}
        >
          <View style={{ alignItems: "center", paddingTop: 10, paddingBottom: 6 }}>
            <View style={{ width: 38, height: 4, borderRadius: 2, backgroundColor: paperColors.border }} />
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingBottom: 16 }}>
            <Text style={{ fontSize: 19, fontWeight: "700", color: paperColors.ink }}>Mushaf Settings</Text>
            <Pressable
              onPress={onClose}
              style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: paperColors.badgeBg }}
            >
              <SymbolView {...symbolProps("xmark")} tintColor={paperColors.ink} size={18} />
            </Pressable>
          </View>

          {/* Paper mode */}
          <Text style={{ fontSize: 13, fontWeight: "600", color: paperColors.muted, marginBottom: 8 }}>Paper Theme</Text>
          <View style={{ flexDirection: "row", gap: 10, marginBottom: 20 }}>
            {PAPERS.map((p) => {
              const active = prefs.mushafPaper === p.id;
              return (
                <Pressable
                  key={p.id}
                  onPress={() => {
                    tick();
                    updatePreferences({ mushafPaper: p.id });
                  }}
                  style={{
                    flex: 1,
                    paddingVertical: 14,
                    borderRadius: 14,
                    backgroundColor: p.bg,
                    borderWidth: 2,
                    borderColor: active ? paperColors.accent : paperColors.border,
                    alignItems: "center",
                    gap: 4,
                  }}
                >
                  <Text style={{ fontSize: 15, fontWeight: "700", color: p.ink }}>{p.label}</Text>
                  <Text style={{ fontSize: 11, color: active ? paperColors.accent : p.ink, opacity: active ? 1 : 0.6 }}>
                    {active ? "Active" : "Select"}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Edition */}
          <Text style={{ fontSize: 13, fontWeight: "600", color: paperColors.muted, marginBottom: 8 }}>Mushaf Edition</Text>
          <View style={{ gap: 8, marginBottom: 20 }}>
            {EDITIONS.map((e) => {
              const active = prefs.mushafEdition === e.id;
              return (
                <Pressable
                  key={e.id}
                  onPress={() => {
                    tick();
                    updatePreferences({ mushafEdition: e.id });
                  }}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: 14,
                    borderRadius: 14,
                    backgroundColor: active ? paperColors.accent : paperColors.badgeBg,
                    borderWidth: 1,
                    borderColor: active ? paperColors.accent : paperColors.border,
                  }}
                >
                  <View>
                    <Text style={{ fontSize: 15, fontWeight: "700", color: active ? btnInk : paperColors.ink }}>{e.title}</Text>
                    <Text style={{ fontSize: 12, color: active ? btnInk : paperColors.muted, opacity: active ? 0.85 : 1, marginTop: 2 }}>
                      {e.subtitle}
                    </Text>
                  </View>
                  {active ? <SymbolView {...symbolProps("checkmark")} tintColor={btnInk} size={18} /> : null}
                </Pressable>
              );
            })}
          </View>

          {/* Tajweed toggle */}
          <View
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
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={{ fontSize: 15, fontWeight: "600", color: paperColors.ink }}>Tajweed Color Coding</Text>
              <Text style={{ fontSize: 12, color: paperColors.muted, marginTop: 2 }}>Dar Al-Maarifah pronunciation colors</Text>
            </View>
            <Switch
              value={prefs.showTajweed}
              onValueChange={(v) => updatePreferences({ showTajweed: v })}
              trackColor={{ false: paperColors.border, true: paperColors.accent }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
