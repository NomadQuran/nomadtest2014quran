import React, { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { useQuran } from '@/context/QuranContext';
import { useQuranData } from '@/hooks/useQuranData';
import { useTajweedRender } from '@/hooks/useTajweedRender';
import { surahMap } from '@/data/surahs';
import { buildTajweedForSurah } from '@/lib/tajweedOverlay';
import { sanitizeTajweedHTML } from '@/lib/sanitize';

interface AyahMessageCardProps {
  surahNumber: number;
  ayahNumber: number;
}

interface SharedAyahData {
  arabic: string;
  tajweedHtml?: string;
  translation: string;
  transliteration: string;
}

const AyahMessageCard: React.FC<AyahMessageCardProps> = ({ surahNumber, ayahNumber }) => {
  const { useTajweed, showTransliteration, showTranslation, selectedEdition } = useQuran();
  const { fetchSurah } = useQuranData();
  const { render: renderTajweed } = useTajweedRender();
  const [ayah, setAyah] = useState<SharedAyahData | null>(null);
  const [loading, setLoading] = useState(true);
  const surah = surahMap.get(surahNumber);

  useEffect(() => {
    let cancelled = false;

    const loadAyah = async () => {
      setLoading(true);
      const data = await fetchSurah(
        surahNumber,
        false,
        selectedEdition?.languageCode || 'en',
        selectedEdition,
      );
      if (!data || cancelled) {
        if (!cancelled) setLoading(false);
        return;
      }

      const arabicAyah = data.arabic.find((a) => a.numberInSurah === ayahNumber);
      if (!arabicAyah) {
        if (!cancelled) {
          setAyah(null);
          setLoading(false);
        }
        return;
      }

      const [tajweedMap] = await Promise.all([
        buildTajweedForSurah(surahNumber, data.arabic.map((a) => ({ verse: a.numberInSurah, text: a.text }))),
      ]);

      if (cancelled) return;
      setAyah({
        arabic: arabicAyah.text,
        tajweedHtml: tajweedMap.get(ayahNumber),
        translation: data.translation.find((a) => a.numberInSurah === ayahNumber)?.text || '',
        transliteration: data.transliteration.find((a) => a.numberInSurah === ayahNumber)?.text || '',
      });
      setLoading(false);
    };

    loadAyah();
    return () => {
      cancelled = true;
    };
  }, [surahNumber, ayahNumber, selectedEdition?.id, selectedEdition?.languageCode]);

  if (loading) {
    return (
      <Card className="my-2 p-4 bg-card/80">
        <p className="text-xs text-muted-foreground">Loading ayah...</p>
      </Card>
    );
  }

  if (!ayah) return null;

  return (
    <Card className="my-2 p-4 border-border/50 bg-card/80 backdrop-blur-md">
      <p className="text-xs text-muted-foreground mb-3">
        {surah?.englishName || `Surah ${surahNumber}`} • Ayah {ayahNumber}
      </p>
      {useTajweed && ayah.tajweedHtml ? (
        <p
          className="tajweed-text text-center mb-3"
          style={{ fontSize: '1.55rem', lineHeight: '2.7' }}
          dir="rtl"
          dangerouslySetInnerHTML={{ __html: renderTajweed(sanitizeTajweedHTML(ayah.tajweedHtml), surahNumber) }}
        />
      ) : (
        <p className="arabic-text text-right mb-3" dir="rtl">
          {ayah.arabic}
        </p>
      )}
      {showTransliteration && ayah.transliteration && (
        <p className="text-sm italic text-center text-muted-foreground mb-3">
          {ayah.transliteration}
        </p>
      )}
      {showTranslation && ayah.translation && (
        <p className="text-sm leading-relaxed text-foreground/90">
          {ayah.translation}
        </p>
      )}
      <a
        href={`/surah/${surahNumber}?ayah=${ayahNumber}`}
        className="mt-3 block text-xs font-medium text-primary underline"
      >
        Open ayah
      </a>
    </Card>
  );
};

export default AyahMessageCard;