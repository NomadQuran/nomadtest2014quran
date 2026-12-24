import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { buildQcfWordsHtml } from "@/lib/tajweedOverlay";
import { useTajweedRender } from "@/hooks/useTajweedRender";
import { resolveNooraniAudio } from "@/lib/nooraniAudio";
import type { NooraniAudioRef } from "@/data/nooraniAudioTypes";

interface TajweedTextProps {
  /** Curriculum audio key — resolves to the Qur'anic word range to colour. */
  audioKey?: string | null | undefined;
  /** Explicit Qur'anic reference, when there is no audio key. */
  reference?: NooraniAudioRef | null | undefined;
  /** Plain Arabic shown only while the colour font is still resolving. */
  fallback: string;
  className?: string | undefined;
}

/**
 * Renders Noorani course Arabic with the QCF V4 tajweed colour fonts, so every
 * letter is coloured by its tajweed rule exactly like the mushaf. Colours are
 * baked into the COLRv1/COLRv2 font — no CSS colouring is applied.
 *
 * While the per-page font resolves the plain text is kept invisible so the
 * learner never sees an uncoloured flash (see tajweed loading stability rule).
 */
export function TajweedText({ audioKey, reference, fallback, className }: TajweedTextProps) {
  const { render } = useTajweedRender();
  const resolved = reference ?? resolveNooraniAudio(audioKey)?.ref ?? null;
  const [html, setHtml] = useState<string | null>(null);

  useEffect(() => {
    if (!resolved) {
      setHtml(null);
      return;
    }
    let alive = true;
    setHtml(null);
    const from = resolved.type === "words" ? resolved.from : undefined;
    const to = resolved.type === "words" ? resolved.to : undefined;
    buildQcfWordsHtml(resolved.surah, resolved.ayah, from, to)
      .then((result) => {
        if (alive) setHtml(result);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [resolved?.surah, resolved?.ayah, resolved?.type, (resolved as any)?.from, (resolved as any)?.to]);

  if (resolved && html) {
    return (
      <span
        className={cn("qcf-tajweed animate-fade-in", className)}
        dir="rtl"
        dangerouslySetInnerHTML={{ __html: render(html, resolved.surah) }}
      />
    );
  }

  return (
    <span
      className={cn("font-arabic", className, resolved && !html && "opacity-0")}
      dir="rtl"
      aria-hidden={resolved && !html ? true : undefined}
    >
      {fallback}
    </span>
  );
}
