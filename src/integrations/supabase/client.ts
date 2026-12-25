// Safe Supabase client: uses the real client when env vars are set, and falls
// back to a non-crashing in-memory stub so local/preview builds boot cleanly.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './types';
import { brokeredPreviewStorage } from './previewAuthStorage';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

function createFallbackSupabaseClient(): SupabaseClient<Database> {
  const notConfiguredError = {
    message: 'Cloud account sync is not configured in this environment.',
    code: 'NOT_CONFIGURED',
    details: '',
    hint: 'Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to enable cloud sync.',
    name: 'AuthApiError',
  };

  const makeQueryBuilder = () => {
    let singleResult = false;
    const resolveResult = () =>
      singleResult
        ? { data: null, error: null, count: 0, status: 200, statusText: 'OK' }
        : { data: [], error: null, count: 0, status: 200, statusText: 'OK' };

    const builder: Record<string, unknown> = {};
    const chain = () => builder;

    for (const method of [
      'select',
      'insert',
      'update',
      'upsert',
      'delete',
      'eq',
      'neq',
      'gt',
      'gte',
      'lt',
      'lte',
      'like',
      'ilike',
      'is',
      'in',
      'contains',
      'containedBy',
      'range',
      'overlaps',
      'textSearch',
      'match',
      'not',
      'or',
      'and',
      'filter',
      'order',
      'limit',
      'offset',
      'csv',
      'returns',
      'overrideTypes',
      'throwOnError',
    ]) {
      builder[method] = chain;
    }

    builder.single = () => {
      singleResult = true;
      return Promise.resolve(resolveResult());
    };
    builder.maybeSingle = () => {
      singleResult = true;
      return Promise.resolve(resolveResult());
    };
    builder.then = (
      onFulfilled?: (v: unknown) => unknown,
      onRejected?: (e: unknown) => unknown,
    ) => Promise.resolve(resolveResult()).then(onFulfilled, onRejected);
    builder.catch = (onRejected?: (e: unknown) => unknown) =>
      Promise.resolve(resolveResult()).catch(onRejected);
    builder.finally = (onFinally?: () => void) =>
      Promise.resolve(resolveResult()).finally(onFinally);

    return builder;
  };

  const makeChannel = () => {
    const channel: Record<string, unknown> = {};
    channel.on = () => channel;
    channel.subscribe = (cb?: (status: string) => void) => {
      if (typeof cb === 'function') cb('CLOSED');
      return channel;
    };
    channel.unsubscribe = async () => 'ok';
    channel.send = async () => 'ok';
    channel.track = async () => 'ok';
    channel.untrack = async () => 'ok';
    channel.presenceState = () => ({});
    return channel;
  };

  const fallback = {
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      getUser: async () => ({ data: { user: null }, error: null }),
      getClaims: async () => ({ data: null, error: null }),
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe: () => {} } },
      }),
      signInWithPassword: async () => ({
        data: { user: null, session: null },
        error: notConfiguredError,
      }),
      signUp: async () => ({
        data: { user: null, session: null },
        error: notConfiguredError,
      }),
      signInWithOAuth: async () => ({
        data: { provider: null, url: null },
        error: notConfiguredError,
      }),
      signInWithOtp: async () => ({
        data: { user: null, session: null },
        error: notConfiguredError,
      }),
      signOut: async () => ({ error: null }),
      resetPasswordForEmail: async () => ({ data: null, error: notConfiguredError }),
      updateUser: async () => ({ data: { user: null }, error: notConfiguredError }),
      refreshSession: async () => ({ data: { session: null, user: null }, error: null }),
      setSession: async () => ({ data: { session: null, user: null }, error: null }),
    },
    from: () => makeQueryBuilder(),
    rpc: async () => ({ data: null, error: notConfiguredError }),
    channel: () => makeChannel(),
    getChannels: () => [],
    removeChannel: async () => 'ok',
    removeAllChannels: async () => [],
    storage: {
      from: () => ({
        upload: async () => ({ data: null, error: notConfiguredError }),
        download: async () => ({ data: null, error: notConfiguredError }),
        remove: async () => ({ data: null, error: notConfiguredError }),
        list: async () => ({ data: [], error: null }),
        getPublicUrl: (path: string) => ({ data: { publicUrl: path || '' } }),
        createSignedUrl: async () => ({ data: null, error: notConfiguredError }),
        createSignedUrls: async () => ({ data: [], error: notConfiguredError }),
      }),
    },
    functions: {
      invoke: async () => ({ data: null, error: notConfiguredError }),
    },
  };

  return fallback as unknown as SupabaseClient<Database>;
}

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

// Import the supabase client like this:
// import { supabase } from "@/integrations/supabase/client";
export const supabase: SupabaseClient<Database> = isSupabaseConfigured
  ? createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        storage: brokeredPreviewStorage(),
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : (() => {
      if (typeof window !== 'undefined') {
        console.warn(
          '[AI Studio] Supabase env vars missing (VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY) — running with local offline fallback client.',
        );
      }
      return createFallbackSupabaseClient();
    })();