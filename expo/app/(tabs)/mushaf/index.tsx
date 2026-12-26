import { useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  useWindowDimensions,
  View,
  type ViewToken,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";

import { AudioRangeSheet } from "@/components/audio-range-sheet";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { MushafNavSheet } from "@/components/mushaf-nav-sheet";
import { MushafSettingsSheet } from "@/components/mushaf-settings-sheet";
import { PlayerBar } from "@/components/player-bar";
import { TafsirSheet } from "@/components/tafsir-sheet";
import { tick } from "@/lib/haptics";
import { recordReadingActivity } from "@/lib/progress";
import {
  applyTajweedColorsToSvg,
  clampPage,
  hizbOfPage,
  juzOfPage,
  loadMushafPage,
  pageAudioRange,
  type MushafPageData,
} from "@/lib/mushaf-data";
import { usePlayer } from "@/lib/player";
import {
  isPageBookmarked,
  togglePageBookmark,
  updatePreferences,
  usePreferences,
  type MushafEditionId,
  type MushafPaperMode,
} from "@/lib/preferences";
import { surahByNumber } from "@/lib/surahs";
import { symbolProps } from "@/lib/symbols";
import { useMushafPaperColors } from "@/lib/theme";

const ALL_PAGES = Array.from({ length: 604 }, (_, i) => i + 1);

type PageState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: MushafPageData; xml: string };

function MushafPageCanvas({
  page,
  edition,
  showTajweed,
  paper,
  width,
  height,
  onToggleChrome,
}: {
  page: number;
  edition: MushafEditionId;
  showTajweed: boolean;
  paper: MushafPaperMode;
  width: number;
  height: number;
  onToggleChrome: () => void;
}) {
  const paperColors = useMushafPaperColors(paper);
  const [state, setState] = useState<PageState>({ status: "loading" });
  const [rawData, setRawData] = useState<MushafPageData | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setState({ status: "loading" });
    setRawData(null);
    loadMushafPage(page, edition)
      .then((data) => {
        if (!alive) return;
        setRawData(data);
      })
      .catch((err: unknown) => {
        if (!alive) return;
        setState({
          status: "error",
          message: err instanceof Error ? err.message : "Could not load page.",
        });
      });
    return () => {
      alive = false;
    };
  }, [page, edition, attempt]);

  useEffect(() => {
    if (!rawData) return;
    const xml = applyTajweedColorsToSvg(rawData.svg, showTajweed, paper);
    setState({ status: "ready", data: rawData, xml });
  }, [rawData, showTajweed, paper]);

  const aspect = rawData ? rawData.meta.width / Math.max(1, rawData.meta.height) : 0.65;
  const maxContentW = width - 8;
  const maxContentH = height - 48;
  const fitW = Math.min(maxContentW, maxContentH * aspect);
  const fitH = fitW / aspect;

  const range = useMemo(() => pageAudioRange(page, edition), [page, edition]);
  const surahName = surahByNumber(range.start.surah)?.name ?? "";

  return (
    <Pressable
      onPress={onToggleChrome}
      accessibilityLabel={`Mushaf page ${page}, ${surahName}, tap to toggle controls`}
      style={{
        width,
        height,
        backgroundColor: paperColors.paper,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 16,
      }}
    >
      {/* Subtle page metadata strip */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 10,
          left: 20,
          right: 20,
          flexDirection: "row",
          justifyContent: "space-between",
        }}
      >
        <Text style={{ fontSize: 11, fontWeight: "600", color: paperColors.muted }}>Juz {juzOfPage(page)}</Text>
        <Text style={{ fontSize: 11, fontWeight: "600", color: paperColors.muted }}>{surahName}</Text>
      </View>

      {state.status === "loading" ? (
        <View style={{ alignItems: "center", gap: 12 }}>
          <ActivityIndicator color={paperColors.accent} size="large" />
          <Text style={{ fontSize: 14, color: paperColors.muted }}>Loading page {page}…</Text>
        </View>
      ) : state.status === "error" ? (
        <View style={{ alignItems: "center", gap: 14, paddingHorizontal: 32 }}>
          <Text style={{ fontSize: 15, color: paperColors.ink, textAlign: "center" }}>{state.message}</Text>
          <Pressable
            onPress={() => {
              tick();
              setAttempt((n) => n + 1);
            }}
            style={{
              paddingHorizontal: 22,
              paddingVertical: 11,
              borderRadius: 12,
              backgroundColor: paperColors.accent,
            }}
          >
            <Text style={{ fontSize: 14, fontWeight: "700", color: paper === "dark" ? "#0f170f" : "#ffffff" }}>
              Retry
            </Text>
          </Pressable>
        </View>
      ) : (
        <SvgXml xml={state.xml} width={fitW} height={fitH} />
      )}

      {/* Subtle page number footer */}
      <View pointerEvents="none" style={{ position: "absolute", bottom: 10, alignSelf: "center" }}>
        <Text style={{ fontSize: 12, fontWeight: "600", color: paperColors.muted, fontVariant: ["tabular-nums"] }}>
          {page} · Hizb {hizbOfPage(page)}
        </Text>
      </View>
    </Pressable>
  );
}

export default function MushafScreen() {
  const params = useLocalSearchParams<{ page?: string }>();
  const prefs = usePreferences();
  const paperColors = useMushafPaperColors();
  const { now } = usePlayer();
  const insets = useSafeAreaInsets();
  const tabClearance = useTabBarClearance();
  const { width, height } = useWindowDimensions();

  const initialPage = useMemo(() => {
    const requested = Number(params.page);
    if (Number.isFinite(requested) && requested >= 1 && requested <= 604) return clampPage(requested);
    return clampPage(prefs.lastMushafPage);
  }, [params.page]); // eslint-disable-line react-hooks/exhaustive-deps

  const [currentPage, setCurrentPage] = useState(initialPage);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [navOpen, setNavOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [audioOpen, setAudioOpen] = useState(false);
  const [tafsirOpen, setTafsirOpen] = useState(false);

  const listRef = useRef<FlatList<number>>(null);

  useEffect(() => {
    const requested = Number(params.page);
    if (Number.isFinite(requested) && requested >= 1 && requested <= 604) {
      const p = clampPage(requested);
      setCurrentPage(p);
      updatePreferences({ lastMushafPage: p });
      setTimeout(() => listRef.current?.scrollToIndex({ index: p - 1, animated: false }), 40);
    }
  }, [params.page]);

  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const first = viewableItems[0]?.item as number | undefined;
    if (typeof first === "number" && first >= 1 && first <= 604) {
      setCurrentPage(first);
      updatePreferences({ lastMushafPage: first });
    }
  }).current;

  const jumpToPage = useCallback((page: number) => {
    const safe = clampPage(page);
    setCurrentPage(safe);
    updatePreferences({ lastMushafPage: safe });
    listRef.current?.scrollToIndex({ index: safe - 1, animated: false });
  }, []);

  const bookmarked = isPageBookmarked(currentPage, prefs.mushafEdition, prefs.pageBookmarks);
  const pageRange = useMemo(() => pageAudioRange(currentPage, prefs.mushafEdition), [currentPage, prefs.mushafEdition]);
  const surahInfo = surahByNumber(pageRange.start.surah);

  useEffect(() => {
    recordReadingActivity(pageRange.start.surah, pageRange.start.ayah, currentPage);
  }, [currentPage, pageRange.start.surah, pageRange.start.ayah]);

  // Height available for the full-screen canvas between safe area top and bottom.
  const canvasHeight = Math.max(300, height - insets.top - Math.max(insets.bottom, 8));

  return (
    <View style={{ flex: 1, backgroundColor: paperColors.paper, paddingTop: insets.top }}>
      <FlatList
        ref={listRef}
        data={ALL_PAGES}
        horizontal
        inverted
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={initialPage - 1}
        keyExtractor={(p) => String(p)}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={{ itemVisiblePercentThreshold: 55 }}
        windowSize={3}
        initialNumToRender={1}
        maxToRenderPerBatch={2}
        renderItem={({ item }) => (
          <MushafPageCanvas
            page={item}
            edition={prefs.mushafEdition}
            showTajweed={prefs.showTajweed}
            paper={prefs.mushafPaper}
            width={width}
            height={canvasHeight}
            onToggleChrome={() => setChromeVisible((v) => !v)}
          />
        )}
      />

      {/* Top paper-scoped chrome bar */}
      {chromeVisible ? (
        <View
          style={{
            position: "absolute",
            top: insets.top + 8,
            left: 12,
            right: 12,
            borderRadius: 18,
            backgroundColor: paperColors.chrome,
            borderWidth: 1,
            borderColor: paperColors.border,
            paddingHorizontal: 10,
            paddingVertical: 6,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Navigate Mushaf"
            onPress={() => {
              tick();
              setNavOpen(true);
            }}
            style={{ flex: 1, paddingHorizontal: 8, paddingVertical: 6 }}
          >
            <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: "700", color: paperColors.ink }}>
              {surahInfo?.name ?? "Mushaf"} · p. {currentPage}
            </Text>
            <Text numberOfLines={1} style={{ fontSize: 11, color: paperColors.muted }}>
              Juz {juzOfPage(currentPage)} · {prefs.mushafEdition === "madani_1405" ? "1405" : "1421"} · Tap to jump
            </Text>
          </Pressable>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={bookmarked ? "Remove page bookmark" : "Bookmark this page"}
              onPress={() => {
                tick();
                togglePageBookmark(currentPage, prefs.mushafEdition);
              }}
              style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 12 }}
            >
              <SymbolView
                {...symbolProps(bookmarked ? "bookmark.fill" : "bookmark")}
                tintColor={bookmarked ? paperColors.accent : paperColors.ink}
                size={20}
              />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Mushaf settings"
              onPress={() => {
                tick();
                setSettingsOpen(true);
              }}
              style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 12 }}
            >
              <SymbolView {...symbolProps("gearshape")} tintColor={paperColors.ink} size={20} />
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Bottom floating actions & mini player */}
      {chromeVisible ? (
        <View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            left: 12,
            right: 12,
            bottom: Math.max(tabClearance - 16, insets.bottom + 12),
            gap: 8,
          }}
        >
          {now ? <PlayerBar openOnPress /> : null}
          <View
            style={{
              flexDirection: "row",
              gap: 8,
              backgroundColor: paperColors.chrome,
              borderRadius: 18,
              borderWidth: 1,
              borderColor: paperColors.border,
              padding: 6,
            }}
          >
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                tick();
                setAudioOpen(true);
              }}
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                paddingVertical: 10,
                borderRadius: 12,
                backgroundColor: paperColors.badgeBg,
              }}
            >
              <SymbolView {...symbolProps("play.fill")} tintColor={paperColors.accent} size={16} />
              <Text style={{ fontSize: 13, fontWeight: "700", color: paperColors.ink }}>Play Page</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                tick();
                setTafsirOpen(true);
              }}
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                paddingVertical: 10,
                borderRadius: 12,
                backgroundColor: paperColors.badgeBg,
              }}
            >
              <SymbolView {...symbolProps("doc.text")} tintColor={paperColors.accent} size={16} />
              <Text style={{ fontSize: 13, fontWeight: "700", color: paperColors.ink }}>Tafsir</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                tick();
                setNavOpen(true);
              }}
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                paddingVertical: 10,
                borderRadius: 12,
                backgroundColor: paperColors.badgeBg,
              }}
            >
              <SymbolView {...symbolProps("list.bullet")} tintColor={paperColors.accent} size={16} />
              <Text style={{ fontSize: 13, fontWeight: "700", color: paperColors.ink }}>Jump</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <MushafNavSheet
        visible={navOpen}
        onClose={() => setNavOpen(false)}
        currentPage={currentPage}
        edition={prefs.mushafEdition}
        bookmarks={prefs.pageBookmarks}
        paperColors={paperColors}
        onJumpToPage={jumpToPage}
      />

      <MushafSettingsSheet
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        paperColors={paperColors}
      />

      <AudioRangeSheet
        visible={audioOpen}
        onClose={() => setAudioOpen(false)}
        initialStart={pageRange.start}
        initialEnd={pageRange.end}
        page={currentPage}
        edition={prefs.mushafEdition}
        paperColors={paperColors}
      />

      <TafsirSheet
        visible={tafsirOpen}
        onClose={() => setTafsirOpen(false)}
        surah={pageRange.start.surah}
        ayah={pageRange.start.ayah}
        paperColors={paperColors}
      />
    </View>
  );
}
