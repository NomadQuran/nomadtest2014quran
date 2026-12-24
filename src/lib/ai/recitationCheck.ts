/**
 * Client side of the recitation check: gets the expected phonemes locally, sends
 * the recording through the learner's own AI key, and scores the result.
 */

import { supabase } from '@/integrations/supabase/client';
import { recitationCheck, type RecitationCheckInput, type RecitationCheckResult } from '@/lib/recitationCheck.functions';
import { getKfgqpcSurah } from '@/lib/kfgqpcData';
import { phonemizeAyah, type PhonemizedAyah } from '@/lib/tajweed/phonemizer';
import { scoreRecitation, type RecitationReportData } from '@/lib/tajweed/recitationScore';
import { blobToBase64 } from '@/lib/audio/wavRecorder';
import type { StoredAiKey } from './userAiKey';

const ayahCache = new Map<string, PhonemizedAyah>();

/** Expected pronunciation for one ayah — works offline once the text is cached. */
export async function getExpectedAyah(surah: number, ayah: number): Promise<PhonemizedAyah | null> {
  const key = `${surah}:${ayah}`;
  const hit = ayahCache.get(key);
  if (hit) return hit;

  const data = await getKfgqpcSurah(surah);
  const verse = data?.chapter.find((v) => v.verse === ayah);
  if (!verse) return null;
  const result = phonemizeAyah(verse.text, surah, ayah);
  ayahCache.set(key, result);
  return result;
}

export interface CheckResult {
  report: RecitationReportData;
  expected: PhonemizedAyah;
}

export async function checkRecitation(params: {
  surah: number;
  ayah: number;
  audio: Blob;
  aiKey: StoredAiKey;
}): Promise<CheckResult> {
  const expected = await getExpectedAyah(params.surah, params.ayah);
  if (!expected) throw new Error('Could not load the verse text for comparison.');

  const audioBase64 = await blobToBase64(params.audio);
  const payload = await callCheck({
      mode: 'transcribe',
      provider: params.aiKey.provider,
      model: params.aiKey.model,
      apiKey: params.aiKey.key,
      audioBase64,
      mimeType: params.audio.type || 'audio/wav',
      expectedText: expected.words.map((w) => w.text).join(' '),
    }, 'The check could not be completed.');

  const report = scoreRecitation(expected, payload?.transcript ?? '');
  return { report, expected };
}

/** Verify a key works before the learner relies on it. */
export async function testAiKey(aiKey: StoredAiKey): Promise<void> {
  await callCheck({ mode: 'test', provider: aiKey.provider, model: aiKey.model, apiKey: aiKey.key }, 'That key could not be verified.');
}

/** The models this key really has access to, for the settings menu. */
export async function listAiModels(aiKey: StoredAiKey): Promise<{ id: string; label: string }[]> {
  const payload = await callCheck({ mode: 'models', provider: aiKey.provider, model: aiKey.model, apiKey: aiKey.key }, 'Could not read the model list from your provider.');
  return payload?.models ?? [];
}

/** Runs the check on the server and surfaces a readable failure. */
async function callCheck(
  body: RecitationCheckInput,
  fallback: string,
): Promise<RecitationCheckResult> {
  let payload: RecitationCheckResult;
  try {
    payload = await recitationCheck({ data: body });
  } catch (error) {
    throw new Error(error instanceof Error && error.message ? error.message : fallback);
  }
  if (payload.error) throw new Error(payload.error || fallback);
  return payload;
}

/** Save an attempt so progress over time is visible. */
export async function saveAttempt(params: {
  userId: string;
  surah: number;
  ayah: number;
  report: RecitationReportData;
}): Promise<void> {
  await supabase.from('recitation_attempts').insert({
    user_id: params.userId,
    surah_number: params.surah,
    ayah_number: params.ayah,
    letter_score: params.report.letterScore,
    rule_score: params.report.ruleScore,
    transcript: params.report.transcript.slice(0, 2000),
    flags: params.report.words
      .filter((w) => w.verdict !== 'correct')
      .map((w) => ({ word: w.text, verdict: w.verdict, rules: w.rules })),
  });
}

export interface AttemptSummary {
  id: string;
  surah: number;
  ayah: number;
  letterScore: number;
  ruleScore: number;
  createdAt: string;
}

export async function loadAttempts(userId: string, limit = 30): Promise<AttemptSummary[]> {
  const { data } = await supabase
    .from('recitation_attempts')
    .select('id, surah_number, ayah_number, letter_score, rule_score, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  return (data ?? []).map((row) => ({
    id: row.id,
    surah: row.surah_number,
    ayah: row.ayah_number,
    letterScore: row.letter_score,
    ruleScore: row.rule_score,
    createdAt: row.created_at,
  }));
}
