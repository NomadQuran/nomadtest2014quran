import { Stack } from "expo-router";
import { Platform } from "react-native";

import { platformStackOptions } from "@/components/native";
import { useThemeColors } from "@/lib/theme";

/** A tab's own stack: the native bar with the large title, on the app's ground. */
export function TabStack({ title }: { title: string }) {
  const colors = useThemeColors();
  return (
    <Stack
      screenOptions={{
        ...platformStackOptions,
        headerShown: true,
        headerLargeTitleEnabled: true,
        headerShadowVisible: false,
        headerStyle: Platform.OS === "web" ? { backgroundColor: colors.background } : undefined,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ title }} />
    </Stack>
  );
}
