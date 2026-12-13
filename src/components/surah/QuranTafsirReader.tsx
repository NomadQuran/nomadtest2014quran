import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import DOMPurify from 'dompurify';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { fetchTafsir, fetchTafsirEditions } from '@/lib/quranTafsir';

export default function QuranTafsirReader({ surah, ayah }: { surah: number; ayah: number }) {
  const [edition, setEdition] = useState(169);
  const editions = useQuery({ queryKey: ['quran-tafsir-editions'], queryFn: ({ signal }) => fetchTafsirEditions(signal), staleTime: Infinity });
  const commentary = useQuery({ queryKey: ['quran-tafsir', edition, surah, ayah], queryFn: ({ signal }) => fetchTafsir(edition, surah, ayah, signal), staleTime: Infinity, retry: 1 });
  const current = editions.data?.find(item => item.id === edition);
  const languages = [...new Set(editions.data?.map(item => item.language_name) ?? [])].sort();
  return <div className="mushaf-tafsir-reader">
    <label className="mushaf-tafsir-edition">Tafsir edition
      <select aria-label="Tafsir edition" value={edition} onChange={e => setEdition(Number(e.target.value))}>
        {!editions.data && <option value={169}>Ibn Kathir (Abridged) · English</option>}
        {languages.map(language => <optgroup key={language} label={language.charAt(0).toUpperCase() + language.slice(1)}>
          {editions.data?.filter(item => item.language_name === language).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </optgroup>)}
      </select>
    </label>
    {editions.isError && <div role="alert">Could not load other editions. <Button variant="ghost" onClick={() => editions.refetch()}>Retry editions</Button></div>}
    {commentary.isPending ? <div role="status" className="mushaf-ayah-loading"><Loader2 className="animate-spin" />Loading Tafsir…</div>
      : commentary.isError ? <div role="alert" className="mushaf-ayah-loading"><p>{commentary.error.message}</p><Button variant="ghost" onClick={() => commentary.refetch()}>Retry Tafsir</Button></div>
      : <>
        {Object.keys(commentary.data.verses).length > 1 && <p className="mushaf-tafsir-coverage">This commentary covers {Object.keys(commentary.data.verses).join(', ')}.</p>}
        <article aria-label="Tafsir commentary" dir={['arabic', 'urdu', 'kurdish'].includes(current?.language_name ?? '') ? 'rtl' : 'ltr'} className="mushaf-tafsir-text" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(commentary.data.text, { USE_PROFILES: { html: true } }) }} />
        <footer className="mushaf-tafsir-source">{commentary.data.resource_name}<br />{current?.author_name}<br /><a href={`https://quran.com/${surah}:${ayah}/tafsirs/${edition}`} target="_blank" rel="noopener noreferrer">Source: Quran.com</a></footer>
      </>}
  </div>;
}