import { createMiddleware } from "@tanstack/react-start";

/**
 * Sends the signed-in learner's access token with a server-function call, the way
 * `supabase.functions.invoke` used to. The backend client is imported lazily so this
 * module stays safe to evaluate on the server.
 */
export const attachAuth = createMiddleware({ type: "function" }).client(async ({ next }) => {
  const { supabase } = await import("@/integrations/supabase/client");
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return next({ headers: token ? { Authorization: `Bearer ${token}` } : {} });
});
