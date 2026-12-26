import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { parseAyah, requestJump } from "@/lib/browse";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { surahByNumber } from "@/lib/surahs";

/** Asks for a verse number and moves the open surah to it. */
export default function GoToVerseScreen() {
  const params = useLocalSearchParams<{ surah?: string }>();
  const surah = surahByNumber(Number(params.surah));
  const insets = useSafeAreaInsets();
  const [text, setText] = useState("");
  const [refused, setRefused] = useState(false);

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  if (!surah) {
    return (
      <View className="flex-1 items-center justify-center gap-item bg-background px-margin">
        <Text className="text-center text-[17px] leading-[22px] text-foreground">That surah couldn't be found.</Text>
        <Button onPress={close}>Close</Button>
      </View>
    );
  }

  const go = () => {
    const ayah = parseAyah(text, surah);
    if (ayah === null) {
      setRefused(true);
      return;
    }
    tick();
    requestJump({ surah: surah.number, ayah });
    close();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[readable, { paddingBottom: insets.bottom + 32 }]}
      >
        <View className="gap-item px-margin pt-inset">
          <Text className="text-[22px] font-semibold leading-[28px] text-foreground">{surah.name}</Text>
          <Input
            autoFocus
            value={text}
            onChangeText={(value) => {
              setText(value);
              setRefused(false);
            }}
            onSubmitEditing={go}
            keyboardType="number-pad"
            returnKeyType="go"
            inputMode="numeric"
            maxLength={6}
            placeholder={`Verse 1 to ${surah.ayahs}`}
            accessibilityLabel={`Verse number, 1 to ${surah.ayahs}`}
            className="text-[17px]"
          />
          <Text className={refused ? "text-[15px] leading-[20px] text-destructive" : "text-[15px] leading-[20px] text-muted-foreground"}>
            {refused
              ? `${surah.name} has verses 1 to ${surah.ayahs}. Enter a number in that range.`
              : `${surah.name} has ${surah.ayahs} verses.`}
          </Text>
          <Button onPress={go}>Go</Button>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
