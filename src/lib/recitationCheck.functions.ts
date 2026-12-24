/**
 * Recitation check — pass-through to the learner's OWN AI provider.
 *
 * The Lovable AI Gateway is deliberately never called here: the request is
 * forwarded straight to Google AI Studio or OpenAI using the key the learner
 * saved in settings, so all usage is billed to their own account. The function is
 * stateless and never stores, logs, or echoes the key.
 *
 * No sign-in required: it stores nothing and touches no project data.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const MAX_AUDIO_BYTES = 8 * 1024 * 1024; // ~8 MB of base64-decoded audio

const BodySchema = z.object({
  mode: z.enum(["transcribe", "test", "models"]),
  provider: z.enum(["google", "openai"]),
  model: z.string().min(1).max(120),
  apiKey: z.string().min(10).max(400),
  audioBase64: z.string().max(12_000_000).optional(),
  mimeType: z.string().max(80).default("audio/wav"),
  /** The expected Uthmanic text, used only to steer the transcription. */
  expectedText: z.string().max(4000).optional(),
});

export type RecitationCheckInput = z.input<typeof BodySchema>;

export type RecitationCheckResult = {
  error?: string | undefined;
  ok?: boolean | undefined;
  transcript?: string | undefined;
  models?: { id: string; label: string }[] | undefined;
};

/** Turn a provider failure into something a learner can act on. */
function explain(status: number, provider: string, raw: string): string {
  // Google reports a bad key as a 400 with API_KEY_INVALID rather than a 401.
  if (/API_KEY_INVALID|api key not valid|invalid_api_key/i.test(raw)) {
    return "That API key was refused. Check it is correct and still active.";
  }
  if (status === 400) return "The provider rejected the request. Check that the chosen model supports audio.";
  if (status === 401 || status === 403) return "That API key was refused. Check it is correct and still active.";
  if (status === 402) return "The provider reports no remaining credit on your account.";
  if (status === 404) return "That model is not available on your account. Pick another model.";
  if (status === 429) return "Your provider account hit its rate limit. Wait a moment and try again.";
  if (status >= 500) return `${provider} is having trouble right now. Try again shortly.`;
  return raw.slice(0, 300) || "The provider returned an unexpected error.";
}

const TRANSCRIBE_PROMPT = [
  "You are transcribing Qur'anic recitation audio.",
  "Write ONLY the Arabic words you actually hear, in Arabic script, fully vowelled (with harakat) where you are confident.",
  "Do not correct, complete, or add missing words. Do not add translation, commentary, or punctuation.",
  "If a word is unclear or unfinished, write only the part you heard.",
].join(" ");

type Failure = { ok: false; message: string };

async function googleTranscribe(model: string, apiKey: string, audio: string, mime: string, expected?: string) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const prompt = expected
    ? `${TRANSCRIBE_PROMPT}\nFor reference, the verse being attempted is: ${expected}\nStill transcribe only what is actually recited.`
    : TRANSCRIBE_PROMPT;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }, { inlineData: { mimeType: mime, data: audio } }] }],
      generationConfig: { temperature: 0 },
    }),
  });
  const text = await res.text();
  if (!res.ok) return { ok: false, message: explain(res.status, "Google", text) } satisfies Failure;
  const data = JSON.parse(text) as { candidates?: { content?: { parts?: { text?: string | undefined }[] | undefined } | undefined }[] | undefined };
  const transcript = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join(" ").trim();
  return { ok: true as const, transcript };
}

async function openaiTranscribe(model: string, apiKey: string, audio: string, mime: string) {
  const bytes = Uint8Array.from(atob(audio), (c) => c.charCodeAt(0));
  const form = new FormData();
  form.append("model", model);
  form.append("language", "ar");
  form.append("file", new Blob([bytes], { type: mime }), "recitation.wav");

  const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });
  const text = await res.text();
  if (!res.ok) return { ok: false, message: explain(res.status, "OpenAI", text) } satisfies Failure;
  const data = JSON.parse(text) as { text?: string | undefined };
  return { ok: true as const, transcript: String(data.text ?? "").trim() };
}

/** The models this key can actually use, so the settings menu only offers real options. */
async function listModels(provider: string, apiKey: string) {
  if (provider === "google") {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", {
      headers: { "x-goog-api-key": apiKey },
    });
    const raw = await res.text();
    if (!res.ok) return { ok: false, message: explain(res.status, "Google", raw) } satisfies Failure;
    const data = JSON.parse(raw) as {
      models?: { name?: string | undefined; displayName?: string | undefined; supportedGenerationMethods?: string[] | undefined }[] | undefined;
    };
    const models = (data.models ?? [])
      .filter((m) => (m.supportedGenerationMethods ?? []).includes("generateContent"))
      .map((m) => ({ id: String(m.name ?? "").replace(/^models\//, ""), label: m.displayName ?? "" }))
      .filter((m) => m.id && !/embedding|aqa|imagen|veo|tts/i.test(m.id));
    return { ok: true as const, models };
  }

  const res = await fetch("https://api.openai.com/v1/models", { headers: { Authorization: `Bearer ${apiKey}` } });
  const raw = await res.text();
  if (!res.ok) return { ok: false, message: explain(res.status, "OpenAI", raw) } satisfies Failure;
  const data = JSON.parse(raw) as { data?: { id?: string | undefined }[] | undefined };
  const models = (data.data ?? [])
    .map((m) => ({ id: String(m.id ?? ""), label: "" }))
    .filter((m) => /transcribe|whisper|audio/i.test(m.id));
  return { ok: true as const, models };
}

async function testKey(provider: string, model: string, apiKey: string) {
  const res =
    provider === "google"
      ? await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}`, {
          headers: { "x-goog-api-key": apiKey },
        })
      : await fetch("https://api.openai.com/v1/models", { headers: { Authorization: `Bearer ${apiKey}` } });
  if (!res.ok) {
    const raw = await res.text();
    return { ok: false, message: explain(res.status, provider, raw) } satisfies Failure;
  }
  return { ok: true as const };
}

export const recitationCheck = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => {
    const parsed = BodySchema.safeParse(input);
    if (!parsed.success) throw new Error("Invalid request body.");
    return parsed.data;
  })
  .handler(async ({ data }): Promise<RecitationCheckResult> => {
    const { mode, provider, model, apiKey, audioBase64, mimeType, expectedText } = data;
    try {
      if (mode === "models") {
        const result = await listModels(provider, apiKey);
        return result.ok ? { models: result.models } : { error: result.message };
      }

      if (mode === "test") {
        const result = await testKey(provider, model, apiKey);
        return result.ok ? { ok: true } : { error: result.message };
      }

      if (!audioBase64) return { error: "No recording was attached." };
      if (audioBase64.length * 0.75 > MAX_AUDIO_BYTES) {
        return { error: "That recording is too long. Record one verse at a time." };
      }

      const result =
        provider === "google"
          ? await googleTranscribe(model, apiKey, audioBase64, mimeType, expectedText)
          : await openaiTranscribe(model, apiKey, audioBase64, mimeType);

      return result.ok ? { transcript: result.transcript } : { error: result.message };
    } catch (error) {
      return { error: `Could not reach your AI provider: ${(error as Error).message}` };
    }
  });
