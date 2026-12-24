/**
 * Sharing a full-surah recitation with friends and leagues.
 *
 * The audio itself is uploaded once to the `recitations` bucket; a row in
 * `shared_recitations` carries the ayah timings and the sender's own pass /
 * needs-review marks so the recipient gets exactly the same review session the
 * sender had — auto-advancing cards and ayah-for-ayah reciter comparison.
 *
 * Chat messages only carry the row id inside the `__nomad_recitation::v1::`
 * envelope, so nothing heavy ever lands in the message table.
 */
import { supabase } from '@/integrations/supabase/client';
import { recitationCleanup } from '@/lib/recitationCleanup.functions';
import type { AyahMark, AyahTiming } from '@/lib/lessonPlanReview';

export const RECITATION_MESSAGE_PREFIX = '__nomad_recitation::v1::';

export interface SharedRecitationPayload {
  id: string;
}

export interface SharedRecitation {
  id: string;
  userId: string;
  surahNumber: number;
  audioPath: string;
  durationSeconds: number;
  totalAyahs: number;
  ayahTimings: Record<number, AyahTiming>;
  marks: Record<number, AyahMark>;
  targetType: 'friend' | 'league';
  targetId: string;
  createdAt: string;
  senderName?: string | null | undefined;
  /** League posts expire; one-to-one sends have no deadline (they burn on download). */
  expiresAt?: string | null | undefined;
  /** Set once the cloud copy of the audio has been removed. */
  audioDeletedAt?: string | null | undefined;
}

/** How long a recitation posted in a league stays in the cloud. */
export const LEAGUE_RETENTION_DAYS = 3;


function encodeBase64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

function decodeBase64(input: string): string {
  const binary = atob(input);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function encodeRecitationMessage(payload: SharedRecitationPayload): string {
  return `${RECITATION_MESSAGE_PREFIX}${encodeBase64(JSON.stringify(payload))}`;
}

export function isRecitationMessage(content: string): boolean {
  return typeof content === 'string' && content.startsWith(RECITATION_MESSAGE_PREFIX);
}

export function decodeRecitationMessage(content: string): SharedRecitationPayload | null {
  if (!isRecitationMessage(content)) return null;
  try {
    const raw = JSON.parse(decodeBase64(content.slice(RECITATION_MESSAGE_PREFIX.length).trim()));
    const id = typeof raw?.id === 'string' ? raw.id : null;
    return id ? { id } : null;
  } catch {
    return null;
  }
}

// ── upload ──────────────────────────────────────────────────────────────────

export interface ShareRecitationInput {
  userId: string;
  surahNumber: number;
  blob: Blob;
  durationSeconds: number;
  totalAyahs: number;
  ayahTimings: Record<number, AyahTiming>;
  marks: Record<number, AyahMark>;
}

/**
 * Uploads the recording once and returns the storage path. Reused for every
 * friend or league the same take is sent to, so one recitation is one upload.
 */
export async function uploadRecitationAudio(
  _userId: string,
  surahNumber: number,
  blob: Blob,
): Promise<string> {
  const { data: sess } = await supabase.auth.getSession();
  const token = sess.session?.access_token;
  if (!token) throw new Error('Please sign in first.');
  const base = import.meta.env.VITE_SUPABASE_URL as string;
  const res = await fetch(`${base}/functions/v1/recitation-upload?surah=${surahNumber}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string,
      'Content-Type': 'audio/wav',
    },
    body: blob,
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok || typeof out?.path !== 'string') {
    throw new Error(out?.error || `Upload failed (${res.status})`);
  }
  return out.path as string;
}

/**
 * Stores the ayah timings + marks as a JSON file next to the R2 recording
 * (same name, `.json`). Best effort: the database row keeps a copy too.
 */
export async function uploadRecitationTimings(
  audioPath: string,
  data: { surahNumber: number; totalAyahs: number; durationSeconds: number; ayahTimings: Record<number, AyahTiming>; marks: Record<number, AyahMark> },
): Promise<void> {
  if (!audioPath.startsWith(R2_PATH_PREFIX)) return;
  const { data: sess } = await supabase.auth.getSession();
  const token = sess.session?.access_token;
  if (!token) return;
  const base = import.meta.env.VITE_SUPABASE_URL as string;
  const res = await fetch(
    `${base}/functions/v1/recitation-upload?timings_for=${encodeURIComponent(audioPath)}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ version: 1, ...data }),
    },
  );
  if (!res.ok) throw new Error(`Timings upload failed (${res.status})`);
}

/** Reads the R2 timings sidecar for a recording, or null. */
async function fetchR2Timings(
  audioPath: string,
): Promise<{ ayahTimings?: unknown; marks?: unknown } | null> {
  if (!audioPath.startsWith(R2_PATH_PREFIX) || !audioPath.endsWith('.wav')) return null;
  try {
    const url = R2_PUBLIC_BASE + audioPath.slice(R2_PATH_PREFIX.length).replace(/\.wav$/, '.json');
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/** Public Cloudflare R2 base for shared recitations. */
export const R2_PUBLIC_BASE = 'https://pub-8cc401943ebb49b7a5754805ddbf29ac.r2.dev/';
export const R2_PATH_PREFIX = 'r2:';

/** Creates one shared-recitation row for a friend or a league. */
export async function createSharedRecitation(
  input: Omit<ShareRecitationInput, 'blob'> & { audioPath: string },
  target: { type: 'friend' | 'league'; id: string },
): Promise<string> {
  const row = {
    user_id: input.userId,
    surah_number: input.surahNumber,
    audio_path: input.audioPath,
    duration_seconds: input.durationSeconds,
    total_ayahs: input.totalAyahs,
    ayah_timings: JSON.parse(JSON.stringify(input.ayahTimings)),
    marks: JSON.parse(JSON.stringify(input.marks)),
    target_type: target.type,
    target_id: target.id,
    // League posts last three days; a one-to-one send is deleted on download.
    expires_at:
      target.type === 'league'
        ? new Date(Date.now() + LEAGUE_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString()
        : null,
  };

  const { data, error } = await supabase
    .from('shared_recitations')
    .insert(row)
    .select('id')
    .single();
  if (error) throw error;
  return data.id as string;
}

// ── reading ─────────────────────────────────────────────────────────────────

const numberKeyed = <T,>(raw: unknown): Record<number, T> => {
  const out: Record<number, T> = {};
  if (raw && typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw as Record<string, T>)) {
      const n = Number(k);
      if (Number.isFinite(n)) out[n] = v;
    }
  }
  return out;
};

export async function getSharedRecitation(id: string): Promise<SharedRecitation | null> {
  const { data, error } = await supabase
    .from('shared_recitations')
    .select(
      'id, user_id, surah_number, audio_path, duration_seconds, total_ayahs, ayah_timings, marks, target_type, target_id, created_at, expires_at, audio_deleted_at',
    )
    .eq('id', id)
    .maybeSingle();
  if (error || !data) return null;

  let senderName: string | null = null;
  const { data: profile } = await supabase
    .from('profiles')
    .select('username')
    .eq('id', data.user_id)
    .maybeSingle();
  senderName = profile?.username ?? null;

  // Prefer the Cloudflare copy of the timings; fall back to the database row.
  const r2 = data.audio_deleted_at ? null : await fetchR2Timings(data.audio_path);
  const r2Timings = r2?.ayahTimings ? numberKeyed<AyahTiming>(r2.ayahTimings) : null;
  const r2Marks = r2?.marks ? numberKeyed<AyahMark>(r2.marks) : null;

  return {
    id: data.id,
    userId: data.user_id,
    surahNumber: data.surah_number,
    audioPath: data.audio_path,
    durationSeconds: data.duration_seconds ?? 0,
    totalAyahs: data.total_ayahs ?? 0,
    ayahTimings:
      r2Timings && Object.keys(r2Timings).length > 0
        ? r2Timings
        : numberKeyed<AyahTiming>(data.ayah_timings),
    marks: r2Marks ?? numberKeyed<AyahMark>(data.marks),
    targetType: data.target_type === 'league' ? 'league' : 'friend',
    targetId: data.target_id,
    createdAt: data.created_at,
    senderName,
    expiresAt: data.expires_at,
    audioDeletedAt: data.audio_deleted_at,
  };
}

/** A temporary playable link for a shared recitation's audio file. */
export async function getSharedRecitationUrl(audioPath: string): Promise<string | null> {
  if (audioPath.startsWith(R2_PATH_PREFIX)) {
    return R2_PUBLIC_BASE + audioPath.slice(R2_PATH_PREFIX.length);
  }
  const { data, error } = await supabase.storage
    .from('recitations')
    .createSignedUrl(audioPath, 60 * 60 * 6);
  if (error || !data) return null;
  return data.signedUrl;
}

// ── cloud clean-up ──────────────────────────────────────────────────────────

/**
 * Tells the backend this recitation is now saved on the listener's device. A
 * one-to-one recording is deleted from the cloud straight away; the same call
 * also clears out anything past its three-day league deadline.
 */
export async function reportRecitationDownloaded(id: string): Promise<void> {
  try {
    await recitationCleanup({ data: { id } });
  } catch {
    /* clean-up is best effort — the sweep runs again on the next open */
  }
}

/** Removes expired league recitations without touching a specific one. */
export async function sweepExpiredRecitations(): Promise<void> {
  try {
    await recitationCleanup({ data: {} });
  } catch {
    /* best effort */
  }
}

/** Whole hours/days left before a league recitation disappears, or null. */
export function retentionLabel(shared: SharedRecitation): string | null {
  if (shared.audioDeletedAt) return 'Recording no longer in the cloud';
  if (!shared.expiresAt) return null;
  const left = new Date(shared.expiresAt).getTime() - Date.now();
  if (left <= 0) return 'Expired';
  const hours = Math.floor(left / (60 * 60 * 1000));
  if (hours >= 24) {
    const days = Math.round(hours / 24);
    return `Expires in ${days} day${days === 1 ? '' : 's'}`;
  }
  if (hours >= 1) return `Expires in ${hours} hour${hours === 1 ? '' : 's'}`;
  return 'Expires within the hour';
}

