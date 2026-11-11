import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { debouncedSaveLearningData } from '@/hooks/useCloudSync';
import { supabase } from '@/integrations/supabase/client';
import { scrollToTopAll } from '@/hooks/useScrollToTop';
import { Search, Book, ChevronDown, ChevronUp, Bookmark, BookmarkCheck, Play, Pause, Loader2, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import CourseShell from './CourseShell';
import HisnPractice from './HisnPractice';
import { Mic } from 'lucide-react';
import { hisnAlMuslim, HisnChapter, HisnDua, getAllDuas, getTotalDuaCount } from '@/data/hisnAlMuslim';
import { triggerHaptic } from '@/hooks/useHapticFeedback';
import { cn } from '@/lib/utils';
import hisnReferencesJson from '@/data/hisnAlMuslimReferences.json';

// Hadith source footnotes per dua id, from rn0x/hisn_almuslim_json (author's original takhrij).
const hisnReferences = hisnReferencesJson as Record<string, string>;

const BOOKMARKS_KEY = 'hisn-bookmarks';

const loadBookmarks = (): string[] => {
  try {
    const saved = localStorage.getItem(BOOKMARKS_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
};

const saveBookmarks = (bookmarks: string[]) => {
  localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks));
  supabase.auth.getUser().then(({ data }) => {
    if (data?.user) {
      debouncedSaveLearningData(data.user.id, 'hisn_bookmarks', bookmarks);
    }
  });
};

interface HisnAlMuslimCourseProps {
  onClose: () => void;
}

/** Shared audio instance for dua playback */
const useDuaAudio = () => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingId, setPlayingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  const cleanup = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.oncanplaythrough = null;
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const toggle = useCallback((duaId: number, url?: string) => {
    if (playingId === duaId) {
      cleanup();
      setPlayingId(null);
      setLoading(false);
      return;
    }

    if (!url) return;
    cleanup();
    setLoading(true);
    setPlayingId(duaId);

    const audio = new Audio(url);
    audioRef.current = audio;

    audio.oncanplaythrough = () => {
      setLoading(false);
      audio.play().catch(() => {
        setPlayingId(null);
        setLoading(false);
      });
    };

    audio.onended = () => {
      setPlayingId(null);
      setLoading(false);
    };

    audio.onerror = () => {
      setPlayingId(null);
      setLoading(false);
    };

    audio.load();
    triggerHaptic('light');
  }, [playingId, cleanup]);

  return { playingId, loading, toggle };
};

const DuaCard: React.FC<{
  dua: HisnDua;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  isPlaying: boolean;
  isLoading: boolean;
  onToggleAudio: () => void;
}> = ({ dua, isBookmarked, onToggleBookmark, isPlaying, isLoading, onToggleAudio }) => {
  const [expanded, setExpanded] = useState(true);

  return (
    <div className="card-frosted rounded-2xl border border-border/40 shadow-soft p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
          <span className="text-[10px] font-semibold tabular-nums bg-primary/10 text-primary px-2 py-0.5 rounded-md">
            #{dua.id}
          </span>
          {dua.repeat && dua.repeat > 1 && (
            <span className="text-[10px] font-semibold tabular-nums bg-primary/10 text-primary px-2 py-0.5 rounded-md">
              ×{dua.repeat}
            </span>
          )}
          {dua.reference && (
            <span className="text-[10px] text-muted-foreground truncate">{dua.reference}</span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {dua.audioUrl && (
            <button
              onClick={(e) => { e.stopPropagation(); onToggleAudio(); }}
              className={cn(
                "h-8 w-8 rounded-lg border flex items-center justify-center transition-colors",
                isPlaying ? "bg-primary text-primary-foreground border-primary" : "border-border/40 bg-background/30 text-foreground"
              )}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); onToggleBookmark(); }}
            className="h-8 w-8 rounded-lg border border-border/40 bg-background/30 flex items-center justify-center"
            aria-label="Save"
          >
            {isBookmarked ? <BookmarkCheck className="w-3.5 h-3.5 text-primary" /> : <Bookmark className="w-3.5 h-3.5 text-foreground" />}
          </button>
          <button
            onClick={() => setExpanded(!expanded)}
            className="h-8 w-8 rounded-lg border border-border/40 bg-background/30 flex items-center justify-center text-muted-foreground"
            aria-label="Toggle details"
          >
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      <p className="text-2xl md:text-3xl leading-[2.1] text-foreground" style={{ fontFamily: "'KFGQPC Hafs Letters', 'KFGQPC Uthman Taha Naskh', serif" }} dir="rtl" lang="ar">
        {dua.arabic}
      </p>

      {expanded && (
        <div className="space-y-2 pt-2 border-t border-border/30">
          {dua.transliteration && (
            <p className="text-xs text-muted-foreground italic leading-relaxed">{dua.transliteration}</p>
          )}
          <p className="text-sm text-foreground/85 leading-relaxed">{dua.translation}</p>
        </div>
      )}

      {hisnReferences[String(dua.id)] && (
        <p className="font-dua text-sm text-muted-foreground leading-relaxed pt-2 border-t border-border/20" dir="rtl" lang="ar">
          {hisnReferences[String(dua.id)]}
        </p>
      )}
    </div>
  );
};

const ChapterCard: React.FC<{
  chapter: HisnChapter;
  isExpanded: boolean;
  onToggle: () => void;
  duaCount: number;
}> = ({ chapter, isExpanded, onToggle, duaCount }) => (
  <button
    onClick={onToggle}
    className="w-full flex items-center gap-3 p-3 text-left hover:bg-background/20 transition-colors"
  >
    <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary text-xs font-semibold tabular-nums flex items-center justify-center shrink-0">
      {chapter.id}
    </div>
    <div className="flex-1 min-w-0">
      <p className="text-sm font-medium text-foreground leading-snug">{chapter.name}</p>
      <div className="flex items-center justify-between gap-2 mt-0.5">
        <span className="text-[11px] text-muted-foreground">{duaCount} dua{duaCount !== 1 ? 's' : ''}</span>
        <span className="font-dua text-sm text-primary truncate" dir="rtl">{chapter.arabicName}</span>
      </div>
    </div>
    <ChevronDown className={cn("w-4 h-4 text-muted-foreground shrink-0 transition-transform", isExpanded && "rotate-180")} />
  </button>
);

const HisnAlMuslimCourse: React.FC<HisnAlMuslimCourseProps> = ({ onClose }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedChapter, setExpandedChapter] = useState<number | null>(null);
  const [bookmarks, setBookmarks] = useState<string[]>(loadBookmarks);
  const [showBookmarksOnly, setShowBookmarksOnly] = useState(false);
  const { playingId, loading: audioLoading, toggle: toggleAudio } = useDuaAudio();
  const [practice, setPractice] = useState<{ duas: HisnDua[]; title: string } | null>(null);


  // Scroll to top on mount and when content changes
  useEffect(() => {
    scrollToTopAll();
  }, []);

  const toggleBookmark = (duaId: number) => {
    const key = String(duaId);
    setBookmarks(prev => {
      const newBookmarks = prev.includes(key)
        ? prev.filter(id => id !== key)
        : [...prev, key];
      saveBookmarks(newBookmarks);
      return newBookmarks;
    });
    triggerHaptic('light');
  };


  // Filter chapters and duas based on search
  const filteredContent = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    
    if (showBookmarksOnly) {
      const bookmarkedDuas = getAllDuas().filter(dua => bookmarks.includes(String(dua.id)));
      if (query) {
        return {
          type: 'search' as const,
          duas: bookmarkedDuas.filter(dua =>
            dua.arabic.includes(query) ||
            dua.translation.toLowerCase().includes(query) ||
            dua.transliteration.toLowerCase().includes(query) ||
            dua.chapter.toLowerCase().includes(query)
          ),
        };
      }
      return { type: 'bookmarks' as const, duas: bookmarkedDuas };
    }
    
    if (!query) {
      return { type: 'chapters' as const, chapters: hisnAlMuslim };
    }
    
    // Search across all duas
    const matchingDuas = getAllDuas().filter(dua =>
      dua.arabic.includes(query) ||
      dua.translation.toLowerCase().includes(query) ||
      dua.transliteration.toLowerCase().includes(query) ||
      dua.chapter.toLowerCase().includes(query) ||
      dua.chapterArabic.includes(query)
    );
    
    return { type: 'search' as const, duas: matchingDuas };
  }, [searchQuery, showBookmarksOnly, bookmarks]);

  const totalDuas = getTotalDuaCount();

  const renderDua = (dua: HisnDua) => (
    <DuaCard
      key={dua.id}
      dua={dua}
      isBookmarked={bookmarks.includes(String(dua.id))}
      onToggleBookmark={() => toggleBookmark(dua.id)}
      isPlaying={playingId === dua.id}
      isLoading={audioLoading && playingId === dua.id}
      onToggleAudio={() => toggleAudio(dua.id, dua.audioUrl)}
    />
  );

  return (
    <CourseShell
      icon={Book}
      title="Hisn al-Muslim"
      subtitle="Fortress of the Muslim"
      onClose={onClose}
    >
      {practice ? (
        <HisnPractice duas={practice.duas} title={practice.title} onExit={() => { setPractice(null); scrollToTopAll(); }} />
      ) : (<>
      {/* Overview */}
      <div className="card-frosted rounded-2xl border border-border/40 p-4 space-y-3 mb-5">
        <div className="grid grid-cols-3 divide-x divide-border/30 rounded-xl border border-border/40 bg-background/30 py-2.5">
          {[
            { label: 'Chapters', value: hisnAlMuslim.length },
            { label: 'Duas', value: totalDuas },
            { label: 'Saved', value: bookmarks.length },
          ].map(s => (
            <div key={s.label} className="text-center">
              <p className="text-lg font-bold tabular-nums text-foreground">{s.value}</p>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search duas or chapters"
            className="pl-10 pr-9 h-10 rounded-xl bg-background/30 border-border/40"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          {[
            { on: !showBookmarksOnly, label: 'All chapters', icon: Book, set: false },
            { on: showBookmarksOnly, label: `Saved (${bookmarks.length})`, icon: BookmarkCheck, set: true },
          ].map(t => (
            <button
              key={t.label}
              onClick={() => { setShowBookmarksOnly(t.set); triggerHaptic('light'); }}
              className={cn(
                "h-10 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors",
                t.on
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background/30 border-border/40 text-foreground hover:bg-background/50"
              )}
            >
              <t.icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          ))}
        </div>

        <div className="space-y-1.5">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground px-1 flex items-center gap-1"><Mic className="w-3 h-3" /> Practice meanings by voice</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => { setPractice({ duas: getAllDuas(), title: 'Random mix' }); scrollToTopAll(); }}
              className="h-10 rounded-xl border border-border/40 bg-background/30 text-xs font-medium text-foreground"
            >Random mix</button>
            <button
              disabled={bookmarks.length === 0}
              onClick={() => { setPractice({ duas: getAllDuas().filter(d => bookmarks.includes(String(d.id))), title: 'Saved duas' }); scrollToTopAll(); }}
              className="h-10 rounded-xl border border-border/40 bg-background/30 text-xs font-medium text-foreground disabled:opacity-40"
            >Saved duas</button>
          </div>
        </div>
      </div>

      {filteredContent.type === 'chapters' && (
        <>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground px-1 mb-2">Chapters</p>
          <div className="card-frosted rounded-2xl border border-border/40 divide-y divide-border/30 overflow-hidden">
            {filteredContent.chapters.map(chapter => {
              const open = expandedChapter === chapter.id;
              return (
                <div key={chapter.id}>
                  <ChapterCard
                    chapter={chapter}
                    isExpanded={open}
                    onToggle={() => setExpandedChapter(open ? null : chapter.id)}
                    duaCount={chapter.duas.length}
                  />
                  {open && (
                    <div className="p-3 pt-0 space-y-3">
                      <button
                        onClick={() => { setPractice({ duas: chapter.duas, title: chapter.name }); scrollToTopAll(); }}
                        className="w-full h-9 rounded-xl bg-primary text-primary-foreground text-xs font-medium flex items-center justify-center gap-1.5"
                      ><Mic className="w-3.5 h-3.5" /> Practice this chapter</button>
                      {chapter.duas.map(renderDua)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {(filteredContent.type === 'search' || filteredContent.type === 'bookmarks') && (
        filteredContent.duas.length === 0 ? (
          <div className="card-frosted rounded-2xl border border-border/40 text-center py-10 px-4">
            <Book className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-50" />
            <p className="text-sm text-muted-foreground">
              {showBookmarksOnly ? 'No saved duas yet' : 'No duas match your search'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground px-1">
              {filteredContent.duas.length} dua{filteredContent.duas.length !== 1 ? 's' : ''}
            </p>
            {filteredContent.duas.map(dua => (
              <div key={dua.id} className="space-y-1.5">
                <p className="text-[11px] text-primary font-medium px-1 truncate">
                  {dua.chapter}
                </p>
                {renderDua(dua)}
              </div>
            ))}
          </div>
        )
      )}
      </>)}
    </CourseShell>
  );
};

export default HisnAlMuslimCourse;
