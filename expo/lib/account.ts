import type { Session } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { AppState } from "react-native";

import { supabase } from "@/integrations/supabase/client";

import { ApiError, getAccount, updateSavedVerses } from "./api.gen";
import { setLessonPlansUser, syncLessonPlans } from "./lesson-plans";
import { setProgressUser, syncProgress } from "./progress";
import { adoptAccount, applyAccountSaved, onPendingSaved, pendingSaved, readingReady, releaseAccount } from "./reading";
import { signOutLocally } from "./local-sign-out";
import { signIn } from "./supabase-auth";

type Profile = { username: string | null; level: number; xp: number };
type Account = {
  status: "loading" | "signedOut" | "signedIn";
  email: string | null;
  profile: Profile | null;
  /** Whether the last attempt to reach the account worked; false keeps changes waiting on this phone. */
  online: boolean;
  /** Shown once on the sign-in form, e.g. after a suspended account was signed out. */
  notice: string | null;
};

let account: Account = { status: "loading", email: null, profile: null, online: true, notice: null };
let userId: string | null = null;
let syncing = false;
let syncAgain = false;
let started = false;
const listeners = new Set<() => void>();

function set(patch: Partial<Account>) {
  account = { ...account, ...patch };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useAccount(): Account {
  return useSyncExternalStore(subscribe, () => account, () => account);
}

/** Sends what changed on this phone and takes the account's saved verses back. Failures wait for the next try. */
export async function syncSaved(): Promise<void> {
  const id = userId;
  if (!id) return;
  if (syncing) {
    syncAgain = true;
    return;
  }
  syncing = true;
  try {
    const sent = pendingSaved();
    const strip = ({ surah, ayah }: { surah: number; ayah: number }) => ({ surah, ayah });
    const { saved } = await updateSavedVerses({
      add: sent.filter((c) => c.saved).map(strip),
      remove: sent.filter((c) => !c.saved).map(strip),
    });
    applyAccountSaved(id, saved, sent);
    set({ online: true });
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) await leave("This account has been suspended.");
    else set({ online: false });
  } finally {
    syncing = false;
    if (syncAgain) {
      syncAgain = false;
      void syncSaved();
    }
  }
}

async function loadProfile(): Promise<void> {
  const id = userId;
  if (!id) return;
  try {
    const { suspended, ...profile } = await getAccount();
    if (userId !== id) return;
    if (suspended) await leave("This account has been suspended.");
    else set({ profile });
  } catch {
    // The name and progress are not needed to read; the screen keeps what it has and the next refresh retries.
  }
}

export function refreshAccount() {
  void loadProfile();
  void syncSaved();
  void syncLessonPlans();
  void syncProgress();
}

async function leave(notice: string | null) {
  await signOutLocally(supabase.auth);
  userId = null;
  setLessonPlansUser(null);
  setProgressUser(null);
  releaseAccount();
  set({ status: "signedOut", email: null, profile: null, online: true, notice });
}

async function onSession(session: Session | null) {
  await readingReady;
  const id = session?.user.id ?? null;
  if (!id) {
    // A session that lapsed keeps the verses on the phone; only signing out removes them.
    userId = null;
    setLessonPlansUser(null);
    setProgressUser(null);
    if (account.status !== "signedOut") set({ status: "signedOut", email: null, profile: null });
    return;
  }
  const changed = id !== userId;
  userId = id;
  setLessonPlansUser(id);
  setProgressUser(id);
  adoptAccount(id);
  set({ status: "signedIn", email: session?.user.email ?? null, notice: null, ...(changed ? { profile: null } : {}) });
  if (changed) refreshAccount();
}

/** Starts following the session; called once from the root layout. */
export function startAccount() {
  if (started) return;
  started = true;
  onPendingSaved(() => void syncSaved());
  void supabase.auth.getSession().then(({ data }) => onSession(data.session));
  // Deferred: the auth client holds a lock while it notifies, and the sync calls ask it for the token.
  supabase.auth.onAuthStateChange((_event, session) => {
    setTimeout(() => void onSession(session), 0);
  });
  AppState.addEventListener("change", (state) => {
    if (state === "active" && userId) refreshAccount();
  });
}

/** Signs in with the website account; returns a plain reason when it does not work, or null when it does. */
export async function signInToAccount(email: string, password: string): Promise<string | null> {
  try {
    await signIn(email.trim(), password);
    return null;
  } catch (error) {
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    if (message.includes("invalid login")) return "That email or password isn't right.";
    if (message.includes("not confirmed")) return "Confirm your email first. The link is in your inbox.";
    if (message.includes("rate") || message.includes("too many")) return "Too many tries. Wait a minute and try again.";
    return "Couldn't reach Nomad Quran. Check your connection and try again.";
  }
}

export function signOutOfAccount(): Promise<void> {
  return leave(null);
}
