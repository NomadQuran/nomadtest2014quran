/**
 * "Bring your own AI key" storage and provider catalogue.
 *
 * This app never calls Lovable AI for recitation feedback: every request runs on
 * the learner's own provider key and is billed to their own account. The key is
 * therefore a *user* credential, not a project secret — it lives on the device
 * by default, and only reaches the database encrypted when the learner opts into
 * syncing it across their devices.
 */

import { supabase } from '@/integrations/supabase/client';

export type AiProvider = 'google' | 'openai';

export interface ProviderModel {
  id: string;
  label: string;
  note: string;
}

export interface ProviderInfo {
  id: AiProvider;
  label: string;
  keyPlaceholder: string;
  keyHelp: string;
  consoleUrl: string;
  models: ProviderModel[];
}

export const AI_PROVIDERS: Record<AiProvider, ProviderInfo> = {
  google: {
    id: 'google',
    label: 'Google AI Studio (Gemini)',
    keyPlaceholder: 'AIza…',
    keyHelp: 'Create a free key in Google AI Studio under "Get API key".',
    consoleUrl: 'https://aistudio.google.com/apikey',
    models: [
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', note: 'Fast and cheap — good default.' },
      { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', note: 'Slower, more careful with Arabic detail.' },
      { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite', note: 'Cheapest — quick rough checks.' },
    ],
  },
  openai: {
    id: 'openai',
    label: 'OpenAI',
    keyPlaceholder: 'sk-…',
    keyHelp: 'Create a key at platform.openai.com under "API keys". Requires credit on the account.',
    consoleUrl: 'https://platform.openai.com/api-keys',
    models: [
      { id: 'gpt-4o-transcribe', label: 'GPT-4o Transcribe', note: 'Most accurate transcription.' },
      { id: 'gpt-4o-mini-transcribe', label: 'GPT-4o Mini Transcribe', note: 'Cheaper, slightly less accurate.' },
    ],
  },
};

export interface StoredAiKey {
  provider: AiProvider;
  model: string;
  key: string;
  /** Whether it is also synced to the account. */
  synced: boolean;
}

const LOCAL_KEY = 'nomad-user-ai-key-v1';

export const maskKey = (key: string) =>
  key.length <= 8 ? '••••' : `${key.slice(0, 4)}••••${key.slice(-4)}`;

/* ------------------------------------------------------------------ *
 * Local (device-only) storage
 * ------------------------------------------------------------------ */

export function readLocalAiKey(): StoredAiKey | null {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredAiKey;
    if (!parsed?.key || !parsed.provider || !AI_PROVIDERS[parsed.provider]) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeLocalAiKey(value: StoredAiKey): void {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(value));
  } catch {
    /* storage full or blocked — the key simply won't persist */
  }
}

export function clearLocalAiKey(): void {
  localStorage.removeItem(LOCAL_KEY);
}

/* ------------------------------------------------------------------ *
 * Optional account sync — encrypted client-side before upload
 * ------------------------------------------------------------------ */

const enc = new TextEncoder();
const dec = new TextDecoder();

/**
 * Derives an AES-GCM key from the signed-in user's identity. A database read on
 * its own therefore never reveals the API key.
 */
async function deriveKey(userId: string): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', enc.encode(`nomad:${userId}`), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: enc.encode(`nomad-ai-key:${userId}`), iterations: 120_000, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

const toB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromB64 = (value: string) => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));

async function encryptKey(userId: string, plain: string): Promise<string> {
  const cryptoKey = await deriveKey(userId);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cryptoKey, enc.encode(plain)),
  );
  return `${toB64(iv)}.${toB64(cipher)}`;
}

async function decryptKey(userId: string, payload: string): Promise<string | null> {
  try {
    const [ivPart, cipherPart] = payload.split('.');
    if (!ivPart || !cipherPart) return null;
    const cryptoKey = await deriveKey(userId);
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromB64(ivPart) },
      cryptoKey,
      fromB64(cipherPart),
    );
    return dec.decode(plain);
  } catch {
    return null;
  }
}

export async function saveAiKeyToAccount(userId: string, value: StoredAiKey): Promise<void> {
  const key_ciphertext = await encryptKey(userId, value.key);
  const { error } = await supabase.from('user_ai_keys').upsert({
    user_id: userId,
    provider: value.provider,
    model: value.model,
    key_ciphertext,
    key_hint: maskKey(value.key),
  });
  if (error) throw error;
}

export async function loadAiKeyFromAccount(userId: string): Promise<StoredAiKey | null> {
  const { data } = await supabase
    .from('user_ai_keys')
    .select('provider, model, key_ciphertext')
    .eq('user_id', userId)
    .maybeSingle();
  if (!data) return null;
  const key = await decryptKey(userId, data.key_ciphertext);
  if (!key) return null;
  const provider = data.provider as AiProvider;
  if (!AI_PROVIDERS[provider]) return null;
  return { provider, model: data.model, key, synced: true };
}

export async function removeAiKeyFromAccount(userId: string): Promise<void> {
  await supabase.from('user_ai_keys').delete().eq('user_id', userId);
}

/**
 * Resolve the key to use: device storage first (no network), falling back to the
 * synced copy in the account.
 */
export async function resolveAiKey(userId?: string | null): Promise<StoredAiKey | null> {
  const local = readLocalAiKey();
  if (local) return local;
  if (!userId) return null;
  const remote = await loadAiKeyFromAccount(userId).catch(() => null);
  if (remote) writeLocalAiKey(remote);
  return remote;
}
