import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Bookmark, BookOpen, Copy, Globe, Loader2, Pause, Play, Share2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAudio } from '@/context/AudioContext';
import { useQuran } from '@/context/QuranContext';
import { useQuranData } from '@/hooks/useQuranData';
import { surahMap } from '@/data/surahs';
import { isAyahBookmarked, toggleAyahBookmark } from '@/components/home/NomadMenu';
import type { MushafPaper } from '@/lib/mushafCatalog';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import QuranTafsirReader from './QuranTafsirReader';

export interface MushafAyahTarget { surah: number; ayah: number }
export default function MushafAyahActionSheet({ target, paper, onClose }: { target: MushafAyahTarget; paper: MushafPaper; onClose: () => void }) {
  const [view, setView] = useState<'actions' | 'translation' | 'tafsir'>('actions');
  const [bookmarked, setBookmarked] = useState(() => isAyahBookmarked(target.surah, target.ayah));
  const { currentTrack, isPlaying, isLoading, playAyah, pauseAudio, stopRangePlayback } = useAudio();
  const { selectedEdition } = useQuran();
  const { fetchSurah } = useQuranData();
  const { surah, ayah } = target;
  const title = `${surahMap.get(surah)?.englishName ?? `Surah ${surah}`} - Verse ${ayah}`;
  const playing = currentTrack?.surahNumber === surah && currentTrack?.ayahNumber === ayah && isPlaying;
  const loading = currentTrack?.surahNumber === surah && currentTrack?.ayahNumber === ayah && isLoading;
  const verse = useQuery({ queryKey: ['mushaf-action-verse', surah, ayah, selectedEdition], enabled: view === 'translation', staleTime: Infinity, queryFn: async () => {
    const data = await fetchSurah(surah, false, selectedEdition?.languageCode || 'en', selectedEdition, { skipTransliteration: true });
    if (!data) throw new Error('Translation unavailable');
    return { arabic: data.arabic.find(item => item.numberInSurah === ayah)?.text, translation: data.translation?.find(item => item.numberInSurah === ayah)?.text };
  } });
  const listen = () => { if (playing) pauseAudio(); else { stopRangePlayback(); playAyah(surah, ayah); } };
  const copy = async () => {
    try {
      const data = verse.data ?? await verse.refetch().then(result => result.data);
      if (!data?.arabic) throw new Error('Verse unavailable');
      await navigator.clipboard.writeText([data.arabic, data.translation, title, `https://quran.com/${surah}:${ayah}`].filter(Boolean).join('\n\n'));
      toast.success('Ayah copied');
    } catch { toast.error('Could not copy the ayah. Please try again.'); }
  };
  const share = async () => {
    const url = `${window.location.origin}/surah/${surah}?ayah=${ayah}`;
    try { if (navigator.share) await navigator.share({ title, url }); else { await navigator.clipboard.writeText(url); toast.success('Link copied'); } }
    catch (error) { if (!(error instanceof DOMException && error.name === 'AbortError')) toast.error('Could not share this ayah'); }
  };
  const actions = [
    { label: playing ? 'Pause' : 'Listen', icon: loading ? Loader2 : playing ? Pause : Play, action: listen },
    { label: 'Translations', icon: Globe, action: () => setView('translation') },
    { label: 'Tafsir', icon: BookOpen, action: () => setView('tafsir') },
    { label: bookmarked ? 'Remove bookmark' : 'Bookmark', icon: Bookmark, action: () => { const next = toggleAyahBookmark(surah, ayah); setBookmarked(next); toast.success(next ? 'Bookmarked' : 'Bookmark removed'); } },
    { label: 'Copy', icon: Copy, action: copy },
    { label: 'Share', icon: Share2, action: share },
  ];
  return <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="mushaf-navigation-scrim" onClick={e => e.stopPropagation()} />
      <Dialog.Content aria-describedby={undefined} className={cn('mushaf-paper-white', `mushaf-paper-${paper}`, 'mushaf-ayah-sheet')} data-view={view} onClick={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}>
        <div className="mushaf-navigation-handle" aria-hidden="true" />
        <header className="mushaf-ayah-sheet-header">
          {view !== 'actions' ? <Button variant="ghost" size="icon" aria-label="Back to ayah actions" onClick={() => setView('actions')}><ArrowLeft /></Button> : <span className="mushaf-ayah-reference">{surah}:{ayah}</span>}
          <Dialog.Title>{view === 'actions' ? title : `${view === 'tafsir' ? 'Tafsir' : 'Translations'} · ${surah}:${ayah}`}</Dialog.Title>
          <Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Close ayah menu"><X /></Button></Dialog.Close>
        </header>
        <div className="mushaf-ayah-sheet-body">
          {view === 'actions' && actions.map(({ label, icon: Icon, action }) => <Button variant="ghost" key={label} className="mushaf-ayah-action" onClick={action}><Icon className={cn(loading && label === 'Listen' && 'animate-spin')} fill={label === 'Remove bookmark' ? 'currentColor' : 'none'} /><span>{label}</span></Button>)}
          {view === 'tafsir' && <QuranTafsirReader surah={surah} ayah={ayah} />}
          {view === 'translation' && (verse.isPending ? <div role="status" className="mushaf-ayah-loading"><Loader2 className="animate-spin" />Loading translation…</div> : verse.isError || !verse.data?.translation ? <div role="alert" className="mushaf-ayah-loading">Translation unavailable<Button variant="ghost" onClick={() => verse.refetch()}>Retry translation</Button></div> : <article aria-label="Ayah translation" className="mushaf-ayah-translation"><p>{verse.data.translation}</p><small>{selectedEdition?.name ?? 'Selected translation'}</small></article>)}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}