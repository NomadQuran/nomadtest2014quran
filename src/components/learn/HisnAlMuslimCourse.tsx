import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { debouncedSaveLearningData } from '@/hooks/useCloudSync';
import { supabase } from '@/integrations/supabase/client';
import { scrollToTopAll } from '@/hooks/useScrollToTop';
import { ArrowLeft, Search, Book, ChevronDown, ChevronUp, Bookmark, BookmarkCheck, Play, Pause, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { hisnAlMuslim, HisnChapter, HisnDua, getAllDuas, getTotalDuaCount } from '@/data/hisnAlMuslim';
import { triggerHaptic } from '@/hooks/useHapticFeedback';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';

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
    <div className="bg-card rounded-xl border border-border overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between p-3 bg-muted/30 border-b border-border">
        <div className="flex items-center gap-2">
          <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">
            #{dua.id}
          </span>
          {dua.reference && (
            <span className="text-xs text-muted-foreground">{dua.reference}</span>
          )}
          {dua.repeat && dua.repeat > 1 && (
            <span className="text-xs bg-accent/20 text-accent-foreground px-2 py-0.5 rounded-full">
              ×{dua.repeat}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {dua.audioUrl && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={(e) => {
                e.stopPropagation();
                onToggleAudio();
              }}
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin text-primary" />
              ) : isPlaying ? (
                <Pause className="w-4 h-4 text-primary" />
              ) : (
                <Play className="w-4 h-4" />
              )}
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={(e) => {
              e.stopPropagation();
              onToggleBookmark();
            }}
          >
            {isBookmarked ? (
              <BookmarkCheck className="w-4 h-4 text-primary" />
            ) : (
              <Bookmark className="w-4 h-4" />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </Button>
        </div>
      </div>

      {/* Content */}
      <div className="p-4">
        {/* Arabic */}
        <p className="font-dua text-xl md:text-2xl leading-loose text-foreground mb-3" dir="rtl">
          {dua.arabic}
        </p>

        {expanded && (
          <>
            {/* Transliteration */}
            {dua.transliteration && (
              <p className="text-sm text-muted-foreground italic mb-3">
                {dua.transliteration}
              </p>
            )}

            {/* Translation */}
            <p className="text-sm text-foreground/80">
              {dua.translation}
            </p>
          </>
        )}
      </div>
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
    className={cn(
      "w-full bg-card rounded-xl p-4 border transition-all text-left",
      isExpanded ? "border-primary" : "border-border hover:border-primary/50"
    )}
  >
    <div className="flex items-center justify-between">
      <div className="flex-1">
        <p className="font-dua text-lg text-primary mb-1">{chapter.arabicName}</p>
        <p className="font-medium text-foreground text-sm">{chapter.name}</p>
        <p className="text-xs text-muted-foreground mt-1">{duaCount} dua{duaCount !== 1 ? 's' : ''}</p>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-xs bg-muted px-2 py-1 rounded-full text-muted-foreground">
          #{chapter.id}
        </span>
        {isExpanded ? (
          <ChevronUp className="w-5 h-5 text-muted-foreground" />
        ) : (
          <ChevronDown className="w-5 h-5 text-muted-foreground" />
        )}
      </div>
    </div>
  </button>
);

const HisnAlMuslimCourse: React.FC<HisnAlMuslimCourseProps> = ({ onClose }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedChapter, setExpandedChapter] = useState<number | null>(null);
  const [bookmarks, setBookmarks] = useState<string[]>(loadBookmarks);
  const [showBookmarksOnly, setShowBookmarksOnly] = useState(false);
  const { playingId, loading: audioLoading, toggle: toggleAudio } = useDuaAudio();


  // Scroll to top on mount and when content changes
  useEffect(() => {
    scrollToTopAll();
  }, []);

  useEffect(() => {
    scrollToTopAll();
  }, [expandedChapter]);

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

  return (
    <div className="fixed inset-0 z-50 flex flex-col">
      {/* Background image + veil */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 bg-center"
        style={{
          backgroundImage: 'var(--app-background-image)',
          backgroundColor: 'hsl(var(--custom-background))',
          backgroundSize: 'var(--app-background-size, cover)',
          backgroundRepeat: 'var(--app-background-repeat, no-repeat)',
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'linear-gradient(180deg, hsl(var(--background) / 0.6) 0%, hsl(var(--background) / 0.8) 60%, hsl(var(--background) / 0.9) 100%)',
        }}
      />

      {/* Header */}
      <div
        className="flex-shrink-0 border-b border-border/40"
        style={{
          backgroundColor: 'hsl(var(--background) / 0.55)',
          backdropFilter: 'blur(14px)',
          WebkitBackdropFilter: 'blur(14px)',
        }}
      >
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={onClose} className="shrink-0 hover:bg-card/40">
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="relative">
              <div className="absolute inset-0 rounded-2xl bg-primary/20 blur-xl" />
              <div className="relative w-10 h-10 rounded-2xl bg-gradient-to-br from-primary/30 to-primary/10 border border-primary/40 flex items-center justify-center">
                <Book className="w-5 h-5 text-primary" />
              </div>
            </div>
            <div>
              <h2 className="text-lg font-bold">Hisn al-Muslim</h2>
              <p className="text-xs text-muted-foreground">Fortress of the Muslim • {totalDuas} Duas</p>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="px-4 pb-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search duas, chapters, or translations..."
              className="pl-10"
            />
          </div>
        </div>

        {/* Filter tabs */}
        <div className="flex gap-2 px-4 pb-3">
          <Button
            variant={!showBookmarksOnly ? "default" : "outline"}
            size="sm"
            onClick={() => setShowBookmarksOnly(false)}
          >
            All Chapters
          </Button>
          <Button
            variant={showBookmarksOnly ? "default" : "outline"}
            size="sm"
            onClick={() => setShowBookmarksOnly(true)}
            className="gap-1"
          >
            <BookmarkCheck className="w-3 h-3" />
            Bookmarks ({bookmarks.length})
          </Button>
        </div>
      </div>

      {/* Content */}
      <ScrollArea className="flex-1">
        <div className="p-4 pb-8 space-y-3">
          {filteredContent.type === 'chapters' && (
            <>
              {filteredContent.chapters.map(chapter => (
                <div key={chapter.id}>
                  <ChapterCard
                    chapter={chapter}
                    isExpanded={expandedChapter === chapter.id}
                    onToggle={() => setExpandedChapter(
                      expandedChapter === chapter.id ? null : chapter.id
                    )}
                    duaCount={chapter.duas.length}
                  />
                  
                  {expandedChapter === chapter.id && (
                    <div className="mt-3 space-y-3 pl-4 border-l-2 border-primary/20">
                      {chapter.duas.map(dua => (
                         <DuaCard
                          key={dua.id}
                          dua={dua}
                          isBookmarked={bookmarks.includes(String(dua.id))}
                          onToggleBookmark={() => toggleBookmark(dua.id)}
                          isPlaying={playingId === dua.id}
                          isLoading={audioLoading && playingId === dua.id}
                          onToggleAudio={() => toggleAudio(dua.id, dua.audioUrl)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </>
          )}

          {(filteredContent.type === 'search' || filteredContent.type === 'bookmarks') && (
            <>
              {filteredContent.duas.length === 0 ? (
                <div className="text-center py-12">
                  <Book className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-50" />
                  <p className="text-muted-foreground">
                    {showBookmarksOnly 
                      ? "No bookmarked duas yet" 
                      : "No duas found matching your search"}
                  </p>
                </div>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground mb-3">
                    {filteredContent.duas.length} dua{filteredContent.duas.length !== 1 ? 's' : ''} found
                  </p>
                  {filteredContent.duas.map(dua => (
                    <div key={dua.id}>
                      <p className="text-xs text-primary mb-2 font-medium">
                        {dua.chapter} • {dua.chapterArabic}
                      </p>
                      <DuaCard
                        dua={dua}
                        isBookmarked={bookmarks.includes(String(dua.id))}
                        onToggleBookmark={() => toggleBookmark(dua.id)}
                        isPlaying={playingId === dua.id}
                        isLoading={audioLoading && playingId === dua.id}
                        onToggleAudio={() => toggleAudio(dua.id, dua.audioUrl)}
                      />
                    </div>
                  ))}
                </>
              )}
            </>
          )}
        </div>
      </ScrollArea>
    </div>
  );
};

export default HisnAlMuslimCourse;
