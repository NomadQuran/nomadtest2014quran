import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { chooseReciter, usePlayer } from "@/lib/player";
import { reciters, type Reciter } from "@/lib/recitation";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

const Separator = () => <View className="mx-margin h-hairline bg-border" />;

function ReciterRow({ reciter, chosen }: { reciter: Reciter; chosen: boolean }) {
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: chosen }}
      accessibilityLabel={`${reciter.name}, ${reciter.style}`}
      onPress={() => {
        tick();
        chooseReciter(reciter.id);
        if (router.canGoBack()) router.back();
      }}
      className="min-h-[64px] flex-row items-center gap-item px-margin py-stack active:bg-secondary"
    >
      <View className="flex-1">
        <Text className="text-[17px] leading-[22px] text-foreground">{reciter.name}</Text>
        <Text className="text-[13px] leading-[18px] text-muted-foreground">{reciter.style}</Text>
      </View>
      {chosen ? <SymbolView {...symbolProps("checkmark", { android: "check" })} tintColor={colors.primary} size={20} /> : null}
    </Pressable>
  );
}

export default function ReciterScreen() {
  const insets = useSafeAreaInsets();
  const { reciterId } = usePlayer();
  return (
    <FlatList
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      data={reciters}
      extraData={reciterId}
      keyExtractor={(reciter) => reciter.id}
      renderItem={({ item }) => <ReciterRow reciter={item} chosen={item.id === reciterId} />}
      ItemSeparatorComponent={Separator}
      contentContainerStyle={[readable, { paddingBottom: insets.bottom + 32 }]}
    />
  );
}
