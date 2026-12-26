import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import type { SFSymbol } from "expo-symbols";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { tick } from "@/lib/haptics";
import { skipVerse, stop, togglePlayback, usePlayer } from "@/lib/player";
import { OPENING, reciterById } from "@/lib/recitation";
import { surahByNumber } from "@/lib/surahs";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

/** The bar's height, for whatever scrolls beneath it. */
export const PLAYER_BAR_HEIGHT = 64;

function Control({
  symbol,
  label,
  onPress,
  strong,
}: {
  symbol: SFSymbol;
  label: string;
  onPress: () => void;
  strong?: boolean;
}) {
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tick();
        onPress();
      }}
      className="min-h-[44px] min-w-[44px] items-center justify-center rounded-control active:bg-secondary"
    >
      <SymbolView {...symbolProps(symbol)} tintColor={strong ? colors.primary : colors.foreground} size={strong ? 26 : 22} />
    </Pressable>
  );
}

/**
 * The active recitation, range loop, or Somali audio Tafsir lesson. Draws nothing while idle.
 */
export function PlayerBar({ openOnPress = true }: { openOnPress?: boolean }) {
  const colors = useThemeColors();
  const { now, reciterId, speed, rangeState } = usePlayer();
  if (!now) return null;

  const isExternal = Boolean(now.externalUrl);
  const surah = !isExternal ? surahByNumber(now.surah) : undefined;
  if (!isExternal && !surah) return null;

  const place = isExternal
    ? (now.externalTitle ?? "Audio")
    : now.ayah === OPENING
      ? `${surah!.name}, opening`
      : `${surah!.name}, verse ${now.ayah}`;

  const badges: string[] = [];
  if (rangeState) {
    badges.push(rangeState.config.loop ? "Loop" : `Pass ${rangeState.currentCycle}/${rangeState.config.rangeRepeat}`);
    if (rangeState.config.ayahRepeat > 1) badges.push(`${rangeState.config.ayahRepeat}×/ayah`);
  }
  if (Math.abs(speed - 1) >= 0.01) badges.push(`${speed}×`);

  const baseDetail = now.failed
    ? "Couldn't load. Check your connection."
    : isExternal
      ? (now.externalSubtitle ?? "")
      : reciterById(reciterId).name;
  const detail = badges.length > 0 ? `${badges.join(" · ")} · ${baseDetail}` : baseDetail;

  const busy = now.playing || now.loading;
  const canOpen = openOnPress && !isExternal;

  return (
    <View
      className="flex-row items-center rounded-card border-hairline border-foreground/10 bg-card pl-inset pr-inline"
      style={{ minHeight: PLAYER_BAR_HEIGHT }}
    >
      <Pressable
        accessibilityRole={canOpen ? "button" : "text"}
        accessibilityLabel={`Playing ${place}. ${detail}`}
        disabled={!canOpen}
        onPress={() =>
          router.push({
            pathname: "/surah/[id]",
            params: { id: String(now.surah), ayah: String(Math.max(1, now.ayah)) },
          })
        }
        className="min-h-[44px] flex-1 justify-center py-stack active:opacity-70"
      >
        <Text numberOfLines={1} className="text-[15px] font-semibold leading-[20px] text-foreground">
          {place}
        </Text>
        <Text numberOfLines={1} className="text-[13px] leading-[18px] text-muted-foreground">
          {detail}
        </Text>
      </Pressable>
      {!isExternal ? <Control symbol="backward.end.fill" label="Previous verse" onPress={() => skipVerse(-1)} /> : null}
      {now.loading ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Loading audio. Pause"
          onPress={togglePlayback}
          className="min-h-[44px] min-w-[44px] items-center justify-center rounded-control active:bg-secondary"
        >
          <ActivityIndicator color={colors.primary} />
        </Pressable>
      ) : (
        <Control
          symbol={busy ? "pause.fill" : "play.fill"}
          label={now.failed ? "Try again" : busy ? "Pause" : "Play"}
          onPress={togglePlayback}
          strong
        />
      )}
      {!isExternal ? <Control symbol="forward.end.fill" label="Next verse" onPress={() => skipVerse(1)} /> : null}
      <Control symbol="xmark" label="Stop playback" onPress={stop} />
    </View>
  );
}
