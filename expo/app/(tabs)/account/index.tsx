import * as Linking from "expo-linking";
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  type TextInputInstance,
} from "react-native";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { signInToAccount, signOutOfAccount, useAccount } from "@/lib/account";
import { getLinks } from "@/lib/api.gen";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useReading } from "@/lib/reading";
import { useThemeColors } from "@/lib/theme";

function SignIn({ notice }: { notice: string | null }) {
  const colors = useThemeColors();
  const passwordRef = useRef<TextInputInstance>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [linkProblem, setLinkProblem] = useState(false);

  async function submit() {
    if (busy) return;
    if (!email.trim() || !password) {
      setProblem("Enter your email and password.");
      return;
    }
    setBusy(true);
    setProblem(null);
    const reason = await signInToAccount(email, password);
    setBusy(false);
    if (reason) setProblem(reason);
  }

  async function openSignUp() {
    setLinkProblem(false);
    try {
      const { signUpUrl } = await getLinks();
      await Linking.openURL(signUpUrl);
    } catch {
      setLinkProblem(true);
    }
  }

  const message = problem ?? notice;
  return (
    <View className="gap-item px-margin pt-item">
      <Text className="pb-stack text-[17px] leading-[22px] text-muted-foreground">
        Sign in with your Nomad Quran account to keep your saved verses on this phone and the website.
      </Text>
      <Input
        accessibilityLabel="Email"
        placeholder="Email"
        placeholderTextColor={colors.mutedForeground}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        keyboardType="email-address"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <Input
        ref={passwordRef}
        accessibilityLabel="Password"
        placeholder="Password"
        placeholderTextColor={colors.mutedForeground}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
      />
      {message ? (
        <Text accessibilityLiveRegion="polite" className="text-[15px] leading-[20px] text-destructive">
          {message}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Sign in"
        accessibilityState={{ busy }}
        onPress={() => {
          tick();
          void submit();
        }}
        className="mt-stack min-h-[50px] items-center justify-center rounded-control bg-primary px-margin active:bg-primary/90"
      >
        {busy ? (
          <ActivityIndicator color={colors.primaryForeground} />
        ) : (
          <Text className="text-[17px] font-semibold text-primary-foreground">Sign in</Text>
        )}
      </Pressable>
      <Button variant="ghost" className="mt-group" onPress={() => void openSignUp()}>
        Create an account on the website
      </Button>
      {linkProblem ? (
        <Text className="text-center text-[15px] leading-[20px] text-muted-foreground">
          Couldn't open the website. Check your connection and try again.
        </Text>
      ) : null}
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-h-[52px] flex-row items-center justify-between gap-item">
      <Text className="text-[17px] text-foreground">{label}</Text>
      <Text className="text-[17px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
        {value}
      </Text>
    </View>
  );
}

function SignedIn() {
  const { email, profile, online } = useAccount();
  const { saved } = useReading();
  const [leaving, setLeaving] = useState(false);
  const [leaveProblem, setLeaveProblem] = useState(false);
  return (
    <View className="px-margin pt-item">
      {profile ? (
        <Text className="text-[28px] font-bold leading-[34px] text-foreground">{profile.username ?? "Nomad reader"}</Text>
      ) : (
        <View accessibilityLabel="Loading your account" className="h-[28px] w-1/2 rounded-full bg-muted" />
      )}
      {email ? <Text className="mt-inline text-[15px] leading-[20px] text-muted-foreground">{email}</Text> : null}

      <View className="mt-group">
        <Row label="Level" value={profile ? String(profile.level) : "–"} />
        <View className="h-hairline bg-border" />
        <Row label="XP" value={profile ? profile.xp.toLocaleString() : "–"} />
        <View className="h-hairline bg-border" />
        <Row label="Saved verses" value={String(saved.length)} />
      </View>
      <Text className="mt-item text-[15px] leading-[20px] text-muted-foreground">
        {online
          ? "Saved verses are shared with the website."
          : "No connection. Changes are kept on this phone and sent when you are back online."}
      </Text>

      <Button
        variant="tinted"
        className="mt-pause"
        disabled={leaving}
        onPress={() => {
          setLeaving(true);
          setLeaveProblem(false);
          void signOutOfAccount().catch(() => setLeaveProblem(true)).finally(() => setLeaving(false));
        }}
      >
        Sign out
      </Button>
      {leaveProblem ? (
        <Text accessibilityLiveRegion="polite" className="mt-item text-center text-[15px] leading-[20px] text-destructive">
          Couldn't sign out on this phone. Try again.
        </Text>
      ) : null}
      <Text className="mt-item text-center text-[13px] leading-[18px] text-muted-foreground">
        Your saved verses stay in your account.
      </Text>
    </View>
  );
}

export default function AccountScreen() {
  const { status, notice } = useAccount();
  const clearance = useTabBarClearance();
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[readable, { paddingBottom: clearance, flexGrow: 1 }]}
      >
        {status === "signedIn" ? (
          <SignedIn />
        ) : status === "signedOut" ? (
          <SignIn notice={notice} />
        ) : (
          <View accessibilityLabel="Loading" className="gap-item px-margin pt-item">
            <View className="h-[28px] w-1/2 rounded-full bg-muted" />
            <View className="h-[44px] rounded-control bg-muted" />
            <View className="h-[44px] rounded-control bg-muted" />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
