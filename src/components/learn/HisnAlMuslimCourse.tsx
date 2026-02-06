import React, { useState, useRef, useMemo, useEffect } from 'react';
import { scrollToTopAll } from '@/hooks/useScrollToTop';
import { ArrowLeft, Volume2, Search, Book, Pause, Play, ChevronDown, ChevronUp, Bookmark, BookmarkCheck } from 'lucide-react';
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
};

interface HisnAlMuslimCourseProps {
  onClose: () => void;
}

const DuaCard: React.FC<{
  dua: HisnDua;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onPlayAudio: () => void;
  isPlaying: boolean;
}> = ({ dua, isBookmarked, onToggleBookmark, onPlayAudio, isPlaying }) => {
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
        </div>
        <div className="flex items-center gap-1">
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
          {dua.audioUrl && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={(e) => {
                e.stopPropagation();
                onPlayAudio();
              }}
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 text-primary" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </Button>
          )}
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
        <p className="font-arabic text-xl md:text-2xl leading-loose text-foreground mb-3" dir="rtl">
          {dua.arabic}
        </p>

        {expanded && (
          <>
            {/* Transliteration */}
            <p className="text-sm text-muted-foreground italic mb-3">
              {dua.transliteration}
            </p>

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
        <p className="font-arabic text-lg text-primary mb-1">{chapter.arabicName}</p>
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
  const [playingDuaId, setPlayingDuaId] = useState<number | null>(null);
  const [showBookmarksOnly, setShowBookmarksOnly] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.onplay = null;
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.src = '';
        audioRef.current = null;
      }
    };
  }, []);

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

  const playAudio = (dua: HisnDua) => {
    if (!dua.audioUrl) return;

    if (audioRef.current) {
      audioRef.current.pause();
    }

    if (playingDuaId === dua.id) {
      setPlayingDuaId(null);
      return;
    }

    audioRef.current = new Audio(dua.audioUrl);
    audioRef.current.onplay = () => setPlayingDuaId(dua.id);
    audioRef.current.onended = () => setPlayingDuaId(null);
    audioRef.current.onerror = () => {
      setPlayingDuaId(null);
      // Fallback to speech synthesis
      playSpeechSynthesis(dua.arabic);
    };
    audioRef.current.play().catch(() => {
      playSpeechSynthesis(dua.arabic);
    });
    triggerHaptic('light');
  };

  const playSpeechSynthesis = (text: string) => {
    if (!text) return;
    
    window.speechSynthesis.cancel();
    
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ar-SA';
    utterance.rate = 0.8;
    
    const voices = window.speechSynthesis.getVoices();
    const arabicVoice = voices.find(v => v.lang.startsWith('ar'));
    if (arabicVoice) {
      utterance.voice = arabicVoice;
    }
    
    utterance.onend = () => setPlayingDuaId(null);
    
    window.speechSynthesis.speak(utterance);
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
    <div className="fixed inset-0 bg-background z-50 flex flex-col">
      {/* Header */}
      <div className="flex-shrink-0 border-b border-border bg-background">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={onClose} className="shrink-0">
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center">
              <Book className="w-5 h-5 text-amber-500" />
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
        <div className="p-4 pb-24 space-y-3">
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
                          onPlayAudio={() => playAudio(dua)}
                          isPlaying={playingDuaId === dua.id}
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
                        onPlayAudio={() => playAudio(dua)}
                        isPlaying={playingDuaId === dua.id}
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
