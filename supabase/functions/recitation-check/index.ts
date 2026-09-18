/**
 * Recitation check — pass-through to the learner's OWN AI provider.
 *
 * The Lovable AI Gateway is deliberately never called here: the request is
 * forwarded straight to Google AI Studio or OpenAI using the key the learner
 * saved in settings, so all usage is billed to their own account. The function is
 * stateless and never stores, logs, or echoes the key.
 */

import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3.23.8';

const MAX_AUDIO_BYTES = 8 * 1024 * 1024; // ~8 MB of base64-decoded audio

const BodySchema = z.object({
  mode: z.enum(['transcribe', 'test', 'models']),
  provider: z.enum(['google', 'openai']),
  model: z.string().min(1).max(120),
  apiKey: z.string().min(10).max(400),
  audioBase64: z.string().max(12_000_000).optional(),
  mimeType: z.string().max(80).default('audio/wav'),
  /** The expected Uthmanic text, used only to steer the transcription. */
  expectedText: z.string().max(4000).optional(),
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

/** Turn a provider failure into something a learner can act on. */
function explain(status: number, provider: string, raw: string): string {
  // Google reports a bad key as a 400 with API_KEY_INVALID rather than a 401.
  if (/API_KEY_INVALID|api key not valid|invalid_api_key/i.test(raw)) {
    return 'That API key was refused. Check it is correct and still active.';
  }
  if (status === 400) return 'The provider rejected the request. Check that the chosen model supports audio.';
  if (status === 401 || status === 403) return 'That API key was refused. Check it is correct and still active.';
  if (status === 402) return 'The provider reports no remaining credit on your account.';
  if (status === 404) return 'That model is not available on your account. Pick another model.';
  if (status === 429) return 'Your provider account hit its rate limit. Wait a moment and try again.';
  if (status >= 500) return `${provider} is having trouble right now. Try again shortly.`;
  return raw.slice(0, 300) || 'The provider returned an unexpected error.';
}

const TRANSCRIBE_PROMPT = [
  'You are transcribing Qur\'anic recitation audio.',
  'Write ONLY the Arabic words you actually hear, in Arabic script, fully vowelled (with harakat) where you are confident.',
  'Do not correct, complete, or add missing words. Do not add translation, commentary, or punctuation.',
  'If a word is unclear or unfinished, write only the part you heard.',
].join(' ');

async function googleTranscribe(model: string, apiKey: string, audio: string, mime: string, expected?: string) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const prompt = expected
    ? `${TRANSCRIBE_PROMPT}\nFor reference, the verse being attempted is: ${expected}\nStill transcribe only what is actually recited.`
    : TRANSCRIBE_PROMPT;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }, { inlineData: { mimeType: mime, data: audio } }] }],
      generationConfig: { temperature: 0 },
    }),
  });
  const text = await res.text();
  if (!res.ok) return { ok: false as const, status: res.status, message: explain(res.status, 'Google', text) };
  const data = JSON.parse(text);
  const transcript: string =
    data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join(' ').trim() ?? '';
  return { ok: true as const, transcript };
}

async function openaiTranscribe(model: string, apiKey: string, audio: string, mime: string) {
  const bytes = Uint8Array.from(atob(audio), (c) => c.charCodeAt(0));
  const form = new FormData();
  form.append('model', model);
  form.append('language', 'ar');
  form.append('file', new Blob([bytes], { type: mime }), 'recitation.wav');

  const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });
  const text = await res.text();
  if (!res.ok) return { ok: false as const, status: res.status, message: explain(res.status, 'OpenAI', text) };
  const data = JSON.parse(text);
  return { ok: true as const, transcript: String(data?.text ?? '').trim() };
}

/** The models this key can actually use, so the settings menu only offers real options. */
async function listModels(provider: string, apiKey: string) {
  if (provider === 'google') {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', {
      headers: { 'x-goog-api-key': apiKey },
    });
    const raw = await res.text();
    if (!res.ok) return { ok: false as const, status: res.status, message: explain(res.status, 'Google', raw) };
    const data = JSON.parse(raw) as {
      models?: { name?: string; displayName?: string; supportedGenerationMethods?: string[] }[];
    };
    const models = (data.models ?? [])
      .filter((m) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
      .map((m) => ({ id: String(m.name ?? '').replace(/^models\//, ''), label: m.displayName ?? '' }))
      .filter((m) => m.id && !/embedding|aqa|imagen|veo|tts/i.test(m.id));
    return { ok: true as const, models };
  }

  const res = await fetch('https://api.openai.com/v1/models', { headers: { Authorization: `Bearer ${apiKey}` } });
  const raw = await res.text();
  if (!res.ok) return { ok: false as const, status: res.status, message: explain(res.status, 'OpenAI', raw) };
  const data = JSON.parse(raw) as { data?: { id?: string }[] };
  const models = (data.data ?? [])
    .map((m) => ({ id: String(m.id ?? ''), label: '' }))
    .filter((m) => /transcribe|whisper|audio/i.test(m.id));
  return { ok: true as const, models };
}

async function testKey(provider: string, model: string, apiKey: string) {
  const res = provider === 'google'
    ? await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}`, { headers: { 'x-goog-api-key': apiKey } })
    : await fetch('https://api.openai.com/v1/models', { headers: { Authorization: `Bearer ${apiKey}` } });
  if (!res.ok) {
    const raw = await res.text();
    return { ok: false as const, status: res.status, message: explain(res.status, provider, raw) };
  }
  return { ok: true as const };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  // No sign-in required: this endpoint stores nothing and touches no project data.
  // It forwards the caller's own audio to the caller's own AI provider using the
  // key they supplied in the request, so the request carries its own credential.



  let parsed;
  try {
    parsed = BodySchema.safeParse(await req.json());
  } catch {
    return json({ error: 'Invalid request body.' }, 400);
  }
  if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);

  const { mode, provider, model, apiKey, audioBase64, mimeType, expectedText } = parsed.data;

  try {
    if (mode === 'models') {
      const result = await listModels(provider, apiKey);
      return result.ok ? json({ models: result.models }) : json({ error: result.message }, result.status);
    }

    if (mode === 'test') {
      const result = await testKey(provider, model, apiKey);
      return result.ok ? json({ ok: true }) : json({ error: result.message }, result.status);
    }

    if (!audioBase64) return json({ error: 'No recording was attached.' }, 400);
    if (audioBase64.length * 0.75 > MAX_AUDIO_BYTES) {
      return json({ error: 'That recording is too long. Record one verse at a time.' }, 413);
    }

    const result = provider === 'google'
      ? await googleTranscribe(model, apiKey, audioBase64, mimeType, expectedText)
      : await openaiTranscribe(model, apiKey, audioBase64, mimeType);

    if (!result.ok) return json({ error: result.message }, result.status);
    return json({ transcript: result.transcript });
  } catch (error) {
    return json({ error: `Could not reach your AI provider: ${(error as Error).message}` }, 502);
  }
});
