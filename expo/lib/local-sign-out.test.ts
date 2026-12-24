import { expect, test } from "bun:test";
import { createClient } from "@supabase/supabase-js";

import { signOutLocally } from "./local-sign-out";

test("offline sign-out removes the stored session and a new client stays signed out", async () => {
  const storage = new Map<string, string>();
  const key = "offline-sign-out-test";
  storage.set(key, JSON.stringify({
    access_token: "test-access-token",
    refresh_token: "test-refresh-token",
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    expires_in: 3600,
    token_type: "bearer",
    user: { id: "test-user" },
  }));
  const options = {
    auth: {
      storageKey: key,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storage: {
        getItem: (name: string) => storage.get(name) ?? null,
        setItem: (name: string, value: string) => { storage.set(name, value); },
        removeItem: (name: string) => { storage.delete(name); },
      },
    },
    global: {
      fetch: async () => new Response(JSON.stringify({ message: "Offline" }), {
        status: 503, headers: { "Content-Type": "application/json" },
      }),
    },
  };
  const client = createClient("https://offline-sign-out.example", "test-publishable-key", options);
  expect((await client.auth.getSession()).data.session).not.toBeNull();
  await signOutLocally(client.auth);
  expect(storage.has(key)).toBe(false);
  const reopened = createClient("https://offline-sign-out.example", "test-publishable-key", options);
  expect((await reopened.auth.getSession()).data.session).toBeNull();
});

test("a retained session is not reported as a successful sign-out", async () => {
  const auth = {
    signOut: async () => ({ error: new Error("Storage failure") }),
    getSession: async () => ({ data: { session: { user: { id: "previous-user" } } }, error: null }),
  };
  await expect(signOutLocally(auth)).rejects.toThrow("Couldn't sign out on this phone. Try again.");
});