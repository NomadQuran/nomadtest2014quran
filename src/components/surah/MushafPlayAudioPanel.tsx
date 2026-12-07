import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownCircle, ArrowLeft, Check, ChevronDown, Loader2, Play, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAudio } from '@/context/AudioContext';
import { useQuran } from '@/context/QuranContext';
import { surahList, surahMap } from '@/data/surahs';
import { hizbOfPage, juzOfPage } from '@/data/pageHizb';
import { isQuranComSupported } from '@/lib/quranComTimings';
import { getMushafPaper } from '@/lib/mushafCatalog';
import { AUDIO_SPEEDS, AUDIO_REPEATS, divisionAudioRange, normalizeAudioRange, pageAudioRange, quranEnd, surahsInAudioRange, type AudioRange } from '@/lib/mushafAudioRange';
import PerSurahAudioDownload from '@/components/settings/PerSurahAudioDownload';

interface Props { page: number; onClose: () => void }
const verseLabel = (surah: number, ayah: number) => `${surahMap.get(surah)?.englishName ?? surah} - ${surah}:${ayah}`;

export default function MushafPlayAudioPanel({ page, onClose }: Props) {
  const pageRange = useMemo(() => pageAudioRange(page), [page]);
  const [range, setRange] = useState<AudioRange>(pageRange);
  const [verseRepeat, setVerseRepeat] = useState(1);
  const [rangeRepeat, setRangeRepeat] = useState(1);
  const [picker, setPicker] = useState<'start' | 'end' | 'reciter' | null>(null);
  const [search, setSearch] = useState('');
  const [draftSurah, setDraftSurah] = useState(range.end.surah);
  const [draftAyah, setDraftAyah] = useState(range.end.ayah);
  const [downloads, setDownloads] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const { playbackRate, setPlaybackRate, startRangePlayback, isLoading } = useAudio();
  const { reciters, selectedReciter, setSelectedReciter } = useQuran();
  const paper = getMushafPaper();
  useEffect(() => { closeRef.current?.focus(); }, []);
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || downloads) return;
      e.stopPropagation();
      if (picker) setPicker(null); else onClose();
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [picker, downloads, onClose]);

  const quickSelect = [
    { label: `PG. ${page}`, range: pageRange },
    { label: `from PG. ${page}`, range: { start: pageRange.start, end: quranEnd() } },
    ...surahsInAudioRange(pageRange).map(s => ({ label: surahMap.get(s)?.englishName ?? `Surah ${s}`, range: { start: { surah: s, ayah: 1 }, end: { surah: s, ayah: surahMap.get(s)?.numberOfAyahs ?? 1 } } })),
    { label: `Juz ${juzOfPage(page)}`, range: divisionAudioRange('juz', juzOfPage(page)) },
    { label: `Hizb ${hizbOfPage(page)}`, range: divisionAudioRange('hizb', hizbOfPage(page)) },
    { label: 'All', range: { start: { surah: 1, ayah: 1 }, end: quranEnd() } },
  ];
  const openVersePicker = (kind: 'start' | 'end') => {
    setDraftSurah(range[kind].surah); setDraftAyah(range[kind].ayah); setSearch(''); setPicker(kind);
  };
  const repeatGroup = (label: string, value: number, setValue: (v: number) => void) => (
    <fieldset className="mushaf-audio-group">
      <legend>{label}</legend>
      <div className="mushaf-audio-segments">
        {AUDIO_REPEATS.map(n => <Button key={n} variant="ghost" aria-pressed={value === n} className="mushaf-audio-option" onClick={() => setValue(n)}>{n === Infinity ? 'Loop' : `${n} ${n === 1 ? 'time' : 'times'}`}</Button>)}
      </div>
    </fieldset>
  );

  return (
    <div role="dialog" aria-modal="true" aria-label="Play Audio settings" className={`mushaf-play-audio mushaf-paper-white ${paper === 'white' ? '' : `mushaf-paper-${paper}`}`} data-downloads={downloads}
      onClick={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()} onPointerMove={e => e.stopPropagation()} onPointerUp={e => e.stopPropagation()} onTouchStart={e => e.stopPropagation()} onTouchMove={e => e.stopPropagation()} onTouchEnd={e => e.stopPropagation()}>
      <div className="mushaf-audio-layout">
        <header className="mushaf-audio-header">
          {picker ? <><Button variant="ghost" size="icon" aria-label="Back to audio settings" onClick={() => setPicker(null)}><ArrowLeft /></Button><h2>{picker === 'reciter' ? 'Reciter' : picker === 'start' ? 'Starting Verse' : 'Ending Verse'}</h2></> : <span />}
          <Button ref={closeRef} variant="ghost" size="icon" className="mushaf-audio-close" aria-label="Close audio settings" onClick={onClose}><X /></Button>
        </header>
        {!picker ? <>
          <div className="mushaf-audio-scroll scrollbar-none">
            <div className="mushaf-audio-verses">
              <Button variant="ghost" className="mushaf-audio-field" onClick={() => openVersePicker('start')}><span>Starting Verse</span><span>{verseLabel(range.start.surah, range.start.ayah)}</span><ChevronDown /></Button>
              <Button variant="ghost" className="mushaf-audio-field" onClick={() => openVersePicker('end')}><span>Ending Verse</span><span>{verseLabel(range.end.surah, range.end.ayah)}</span><ChevronDown /></Button>
            </div>
            <section className="mushaf-audio-group">
              <h3>Reciter</h3>
              <Button variant="ghost" className="mushaf-audio-field" onClick={() => { setSearch(''); setPicker('reciter'); }}><span className="mushaf-audio-reciter-name">{selectedReciter.name}</span><ChevronDown /></Button>
              <Button variant="ghost" className="mushaf-audio-field mushaf-audio-download" onClick={() => setDownloads(true)}><span>Manage downloads</span><ArrowDownCircle /></Button>
            </section>
            <fieldset className="mushaf-audio-group">
              <legend>Play speed</legend>
              <div className="mushaf-audio-segments mushaf-audio-speeds">{AUDIO_SPEEDS.map(speed => <Button key={speed} variant="ghost" aria-pressed={playbackRate === speed} className="mushaf-audio-option" onClick={() => setPlaybackRate(speed)}>{speed}x</Button>)}</div>
            </fieldset>
            {repeatGroup('Play each verse', verseRepeat, setVerseRepeat)}
            {repeatGroup('Play the range', rangeRepeat, setRangeRepeat)}
            <section className="mushaf-audio-quick">
              <h3>Quick Select</h3>
              <div className="mushaf-audio-quick-grid">{quickSelect.map(item => <Button key={item.label} variant="ghost" className="mushaf-audio-option" onClick={() => setRange(item.range)}>{item.label}</Button>)}</div>
            </section>
          </div>
          <footer className="mushaf-audio-footer">
            <Button variant="ghost" className="mushaf-audio-play" disabled={isLoading} onClick={() => {
              startRangePlayback(range.start.surah, range.start.ayah, range.end.surah, range.end.ayah, rangeRepeat === Infinity, verseRepeat, rangeRepeat === Infinity ? 1 : rangeRepeat);
              onClose();
            }}>{isLoading ? <Loader2 className="animate-spin" /> : <Play fill="currentColor" />}Play Audio</Button>
          </footer>
        </> : <>
          <div className="mushaf-audio-search"><Search /><Input aria-label={picker === 'reciter' ? 'Search reciters' : 'Search surahs'} placeholder="Search" value={search} onChange={e => setSearch(e.target.value)} /></div>
          <div className="mushaf-audio-scroll scrollbar-none">
            {picker === 'reciter' ? ['Murattal', 'Mujawwad', 'Other'].map(style => {
              const list = reciters.filter(r => (r.style || 'Other') === style && isQuranComSupported(r.id) && r.name.toLowerCase().includes(search.toLowerCase()));
              return list.length ? <section key={style} className="mushaf-audio-group"><h3>{style}</h3>{list.map(r => <Button key={r.id} variant="ghost" className="mushaf-audio-picker-row" onClick={() => { setSelectedReciter(r); setPicker(null); }}><span>{r.name}</span>{selectedReciter.id === r.id && <Check />}</Button>)}</section> : null;
            }) : <>
              <label className="mushaf-audio-ayah-input">Verse<Input type="number" min={1} max={surahMap.get(draftSurah)?.numberOfAyahs ?? 1} aria-label="Verse number" value={draftAyah} onChange={e => setDraftAyah(Math.min(surahMap.get(draftSurah)?.numberOfAyahs ?? 1, Math.max(1, Number(e.target.value) || 1)))} /></label>
              {surahList.filter(s => `${s.number} ${s.englishName}`.toLowerCase().includes(search.toLowerCase())).map(s => <Button key={s.number} variant="ghost" className="mushaf-audio-picker-row" onClick={() => { setDraftSurah(s.number); setDraftAyah(1); }}><span>{s.number}. {s.englishName}</span>{draftSurah === s.number && <Check />}</Button>)}
            </>}
          </div>
          {picker !== 'reciter' && <footer className="mushaf-audio-footer"><Button variant="ghost" className="mushaf-audio-play" onClick={() => {
            const chosen = { surah: draftSurah, ayah: draftAyah };
            setRange(normalizeAudioRange(picker === 'start' ? chosen : range.start, picker === 'end' ? chosen : range.end)); setPicker(null);
          }}>Done</Button></footer>}
        </>}
      </div>
      <PerSurahAudioDownload open={downloads} onOpenChange={setDownloads} />
    </div>
  );
}