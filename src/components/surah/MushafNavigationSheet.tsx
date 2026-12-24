import { useMemo, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowDownUp, Bookmark, ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { surahList, surahMap } from '@/data/surahs';
import { JUZ_STARTS } from '@/data/juzStarts';
import { PAGE_JUZ } from '@/data/pageHizb';
import { useQuran } from '@/context/QuranContext';
import { listPageBookmarks, removePageBookmark } from '@/lib/mushafPageBookmarks';
import { toggleAyahBookmark } from '@/components/home/NomadMenu';
import { pageForVerse, recentMushafPages, sortedChapters, type ChapterSort } from '@/lib/mushafNavigation';
import { cn } from '@/lib/utils';
import type { MushafPaper } from '@/lib/mushafCatalog';

interface Props { page: number; paper: MushafPaper; onClose: () => void; onSelect: (page: number) => void }
interface AyahBookmark { surahNumber: number; ayahNumber: number }
function ayahBookmarks(): AyahBookmark[] {
  try {
    const items: unknown = JSON.parse(localStorage.getItem('ayah-bookmarks') ?? '[]');
    return Array.isArray(items) ? items.filter((b): b is AyahBookmark =>
      Number.isInteger(b?.surahNumber) && Number.isInteger(b?.ayahNumber) && pageForVerse(b.surahNumber, b.ayahNumber) !== undefined) : [];
  } catch { return []; }
}

export default function MushafNavigationSheet({ page, paper, onClose, onSelect }: Props) {
  const [tab, setTab] = useState<'chapters' | 'parts' | 'bookmarks'>('chapters');
  const [sort, setSort] = useState<ChapterSort>('ascending');
  const [bookmarks, setBookmarks] = useState(listPageBookmarks);
  const [verses, setVerses] = useState(ayahBookmarks);
  const { progress } = useQuran();
  const recent = useMemo(recentMushafPages, []);
  const chapters = useMemo(() => sortedChapters(surahList, sort), [sort]);
  const mastered = useMemo(() => {
    const map = new Map<number, Set<number>>();
    for (const p of progress) if (p.level >= 10) {
      const ayahs = map.get(p.surahNumber) ?? new Set<number>();
      ayahs.add(p.ayahNumber); map.set(p.surahNumber, ayahs);
    }
    return map;
  }, [progress]);
  const choose = (target: number | undefined) => { if (target !== undefined) onSelect(target); };
  const jumpToJuz = (juz: number) => {
    setSort('ascending');
    const start = JUZ_STARTS.find(item => item.juz === juz);
    requestAnimationFrame(() => {
      const target = document.getElementById(`mushaf-nav-juz-${juz}`)
        ?? (start ? document.getElementById(`mushaf-nav-chapter-${start.surah}`) : null);
      target?.scrollIntoView({ block: 'start' });
    });
  };

  return <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="mushaf-navigation-scrim" onClick={e => e.stopPropagation()} />
      <Dialog.Content aria-describedby={undefined} className={cn('mushaf-paper-white', `mushaf-paper-${paper}`, 'mushaf-navigation')} onClick={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}>
        <div className="mushaf-navigation-handle" aria-hidden="true" />
        <Dialog.Title className="sr-only">Quran navigation</Dialog.Title>
        <Dialog.Close asChild><Button variant="ghost" size="icon" className="mushaf-navigation-close" aria-label="Close Quran navigation"><X className="w-5 h-5" /></Button></Dialog.Close>
        <section className="mushaf-navigation-recent">
          <h3>Recently Read</h3>
          <div className="mushaf-navigation-history">
            {recent.map(item => {
              // History keeps the verse; the page it sits on depends on the edition being read.
              const target = pageForVerse(item.surah, item.ayah) ?? item.page;
              return <Button variant="ghost" key={item.page} className="mushaf-navigation-recent-item" aria-current={target === page ? 'page' : undefined} onClick={() => choose(target)}>
              <span className="mushaf-navigation-verse">{item.surah}:{item.ayah}</span>
              <span className="min-w-0 text-left"><span className="block truncate">{surahMap.get(item.surah)?.englishName}</span><small>PG. {target}</small></span><ChevronRight className="w-5 h-5 shrink-0" />
            </Button>;
            })}
            {recent.length === 0 && <p className="mushaf-chrome-secondary text-sm">No recently read pages</p>}
          </div>
        </section>
        <h3 className="mushaf-navigation-heading">Chapter and Juz Lists</h3>
        <div role="tablist" aria-label="Navigation lists" className="mushaf-navigation-tabs">
          {(['chapters', 'parts', 'bookmarks'] as const).map(value => <Button variant="ghost" key={value} role="tab" id={`mushaf-nav-tab-${value}`} aria-controls="mushaf-nav-list" aria-selected={tab === value} onClick={() => setTab(value)}>
            {value === 'bookmarks' && <Bookmark className="w-3.5 h-3.5" />} {value === 'parts' ? 'Parts' : value === 'chapters' ? 'Chapters' : 'Bookmarks'}
          </Button>)}
        </div>
        {tab === 'chapters' && <div className="mushaf-navigation-options">
          <label className="flex items-center gap-2"><ArrowDownUp className="w-4 h-4" /><span><small>SORT BY</small><select aria-label="Chapter sort order" value={sort} onChange={e => setSort(e.target.value as ChapterSort)}><option value="ascending">Ascending</option><option value="descending">Descending</option><option value="revelation">Revelation order</option></select></span></label>
          <span><small>SHOWN PROGRESS</small><span className="block text-[11px] font-semibold">MEMORIZATION</span></span>
        </div>}
        <div className="mushaf-navigation-body">
          <div role="tabpanel" id="mushaf-nav-list" aria-labelledby={`mushaf-nav-tab-${tab}`} className="mushaf-navigation-list">
            {tab === 'chapters' && chapters.map((s, index) => {
              const target = pageForVerse(s.number);
              const juz = target ? PAGE_JUZ[target - 1] : 1;
              const previousPage = index > 0 ? pageForVerse(chapters[index - 1]!.number) : undefined;
              const group = sort === 'ascending' && (!previousPage || PAGE_JUZ[previousPage - 1] !== juz);
              const percent = Math.round((mastered.get(s.number)?.size ?? 0) / s.numberOfAyahs * 100);
              return <div key={s.number} id={`mushaf-nav-chapter-${s.number}`}>
                {group && <h4 id={`mushaf-nav-juz-${juz}`} className="mushaf-navigation-group">Juz {juz}</h4>}
                <Button variant="ghost" className="mushaf-navigation-row" aria-label={`Open ${s.englishName}`} onClick={() => choose(target)}>
                  <span className="mushaf-navigation-number">{s.number}</span>
                  <span className="min-w-0 flex-1"><span className="block font-medium truncate">{s.englishName}</span><span className="block text-xs mt-1">{s.numberOfAyahs} verses</span><span className="block text-xs">{s.revelationType}</span></span>
                  <span className="mushaf-navigation-arabic" lang="ar" dir="ltr" aria-label={s.name}>{`${String(s.number).padStart(3, '0')}surah`}</span>
                  <span role="progressbar" aria-label={`${s.englishName} memorization`} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="mushaf-navigation-progress"><span style={{ width: `${percent}%` }} /></span>
                </Button>
              </div>;
            })}
            {tab === 'parts' && JUZ_STARTS.map(j => <Button variant="ghost" key={j.juz} className="mushaf-navigation-row" aria-label={`Open Juz ${j.juz}`} onClick={() => choose(pageForVerse(j.surah, j.ayah))}>
              <span className="mushaf-navigation-number">{j.juz}</span><span className="flex-1 min-w-0"><span className="block font-medium">Juz {j.juz}</span><small>{surahMap.get(j.surah)?.englishName} · {j.surah}:{j.ayah}</small></span><span className="mushaf-chrome-secondary text-xs">PG. {pageForVerse(j.surah, j.ayah)}</span>
            </Button>)}
            {tab === 'bookmarks' && <>
              {bookmarks.length === 0 && verses.length === 0 && <p className="mushaf-navigation-empty">No bookmarks yet</p>}
              {bookmarks.map(b => <div className="mushaf-navigation-bookmark" key={`page-${b.page}`}>
                <Button variant="ghost" className="mushaf-navigation-row" onClick={() => choose(b.page)} aria-label={`Open bookmarked page ${b.page}`}><Bookmark className="w-4 h-4 shrink-0" /><span className="flex-1 min-w-0"><span className="block truncate">{surahMap.get(b.surahNumber)?.englishName}</span><small>Page {b.page}</small></span></Button>
                <Button variant="ghost" size="icon" aria-label={`Remove page ${b.page} bookmark`} onClick={() => { removePageBookmark(b.page); setBookmarks(listPageBookmarks()); }}><X className="w-4 h-4" /></Button>
              </div>)}
              {verses.map(b => <div className="mushaf-navigation-bookmark" key={`${b.surahNumber}:${b.ayahNumber}`}>
                <Button variant="ghost" className="mushaf-navigation-row" onClick={() => choose(pageForVerse(b.surahNumber, b.ayahNumber))} aria-label={`Open bookmarked ayah ${b.surahNumber}:${b.ayahNumber}`}><Bookmark className="w-4 h-4 shrink-0" /><span className="flex-1 min-w-0"><span className="block truncate">{surahMap.get(b.surahNumber)?.englishName}</span><small>{b.surahNumber}:{b.ayahNumber} · PG. {pageForVerse(b.surahNumber, b.ayahNumber)}</small></span></Button>
                <Button variant="ghost" size="icon" aria-label={`Remove ayah ${b.surahNumber}:${b.ayahNumber} bookmark`} onClick={() => { toggleAyahBookmark(b.surahNumber, b.ayahNumber); setVerses(ayahBookmarks()); }}><X className="w-4 h-4" /></Button>
              </div>)}
            </>}
          </div>
          {tab === 'chapters' && sort === 'ascending' && <nav className="mushaf-navigation-juz-index" aria-label="Jump to chapter group">{Array.from({ length: 30 }, (_, i) => i + 1).map(juz => <Button variant="ghost" key={juz} aria-label={`Scroll to Juz ${juz}`} onClick={() => jumpToJuz(juz)}>{juz}</Button>)}</nav>}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}