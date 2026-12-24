type LocalAuth = {
  signOut(options: { scope: "local" }): Promise<{ error: Error | null }>;
  getSession(): Promise<{ data: { session: unknown | null }; error: Error | null }>;
};

/** An offline revoke failure is safe only when the device's stored session is gone. */
export async function signOutLocally(auth: LocalAuth): Promise<void> {
  const { error } = await auth.signOut({ scope: "local" });
  if (!error) return;
  const current = await auth.getSession();
  if (current.error || current.data.session) {
    throw new Error("Couldn't sign out on this phone. Try again.");
  }
}