import { Stack } from "expo-router";

import { LEARN_PAPER_COLORS } from "@/lib/learn-hub";

export default function LearnLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: LEARN_PAPER_COLORS.background },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
    </Stack>
  );
}
