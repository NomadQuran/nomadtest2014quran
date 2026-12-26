/**
 * Exact 1:1 port of src/components/surah/SurahCard.tsx
 * Note: In the web theme --radius is 1rem (16px), so Tailwind v4's rounded-lg
 * on the 32x32 number badge renders as a perfect circle (matching the screenshot).
 */
import React from "react";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, Text, View } from "react-native";

import { HOME_COLORS } from "@/components/home/BackgroundLayer";
import { BookmarkIcon } from "@/components/home/HomeIcons";
import { QURAN_FONT } from "@/lib/quran";
import type { Surah } from "@/lib/surahs";

interface SurahCardProps {
  surah: Surah;
  progress?: number;
  index: number;
  isBookmarked?: boolean;
  onPress: (surahNumber: number) => void;
  onToggleBookmark?: (surahNumber: number) => void;
}

const SurahCard: React.FC<SurahCardProps> = ({
  surah,
  progress = 0,
  isBookmarked = false,
  onPress,
  onToggleBookmark,
}) => {
  const revelationType = surah.place === "Madinah" ? "Medinan" : "Meccan";

  return (
    <Pressable
      onPress={() => onPress(surah.number)}
      accessibilityRole="button"
      accessibilityLabel={`${surah.name}, ${surah.meaning}, ${surah.ayahs} verses, ${revelationType}`}
      className="w-full active:scale-[0.99]"
    >
      <View
        className="relative overflow-hidden rounded-[16px] border p-3"
        style={{
          backgroundColor: HOME_COLORS.cardFrosted,
          borderColor: HOME_COLORS.cardBorder,
          shadowColor: "#000000",
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.3,
          shadowRadius: 12,
          elevation: 3,
        }}
      >
        {/* Progress indicator */}
        {progress > 0 ? (
          <View
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              height: 2,
              width: `${Math.min(100, Math.max(0, progress))}%`,
              borderBottomLeftRadius: 16,
              overflow: "hidden",
            }}
          >
            <LinearGradient
              colors={[HOME_COLORS.goldGradStart, HOME_COLORS.goldGradEnd]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ flex: 1 }}
            />
          </View>
        ) : null}

        <View className="min-h-[48px] flex-row items-center gap-3">
          {/* Surah number */}
          <View className="relative h-8 w-8 shrink-0 items-center justify-center">
            <View
              className="absolute inset-0 rounded-full"
              style={{
                backgroundColor: isBookmarked ? HOME_COLORS.gold : HOME_COLORS.primary,
              }}
            />
            <Text
              className="relative text-[12px] font-semibold"
              style={{ color: HOME_COLORS.primaryForeground, fontVariant: ["tabular-nums"] }}
            >
              {surah.number}
            </Text>
          </View>

          {/* Surah info - flex grow */}
          <View className="min-w-0 flex-1">
            <Text
              numberOfLines={1}
              className="text-[14px] font-semibold leading-[18px]"
              style={{ color: HOME_COLORS.foreground }}
            >
              {surah.name}
            </Text>
            <Text
              numberOfLines={1}
              className="text-[12px] leading-[16px]"
              style={{ color: HOME_COLORS.mutedForeground }}
            >
              {surah.meaning} • {surah.ayahs} verses
            </Text>
          </View>

          {/* Arabic name, badge, and bookmark */}
          <View className="shrink-0 flex-row items-center gap-1.5">
            <View className="items-end gap-0.5">
              <Text
                style={{
                  fontFamily: QURAN_FONT,
                  fontSize: 18,
                  lineHeight: 28,
                  color: isBookmarked ? HOME_COLORS.goldLight : HOME_COLORS.arabicName,
                  writingDirection: "rtl",
                }}
              >
                {surah.arabic}
              </Text>
              <View
                className="h-[14px] items-center justify-center rounded-full px-1.5"
                style={{ backgroundColor: HOME_COLORS.primaryRevBg }}
              >
                <Text
                  className="text-[9px] font-semibold leading-[11px]"
                  style={{ color: HOME_COLORS.primary }}
                >
                  {revelationType}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                onToggleBookmark?.(surah.number);
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={isBookmarked ? `Remove bookmark for ${surah.name}` : `Bookmark ${surah.name}`}
              className="rounded-lg p-1 active:opacity-70"
            >
              <BookmarkIcon
                size={16}
                color={isBookmarked ? HOME_COLORS.goldLight : HOME_COLORS.bookmarkIcon}
                fill={isBookmarked ? HOME_COLORS.goldLight : "none"}
              />
            </Pressable>
          </View>
        </View>
      </View>
    </Pressable>
  );
};

export default React.memo(SurahCard);
