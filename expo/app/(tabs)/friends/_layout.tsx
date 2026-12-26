import { Stack } from "expo-router";

import { HOME_COLORS } from "@/components/home/BackgroundLayer";

export default function FriendsLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: HOME_COLORS.background },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
    </Stack>
  );
}
