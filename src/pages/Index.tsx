import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { Search, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';



import SurahCard from '@/components/surah/SurahCard';
import { Input } from '@/components/ui/input';
import IslamicFrame, { getStoredFrameVariant, FrameVariant, getStoredFrameColor, FrameColor } from '@/components/ui/IslamicFrame';
import { surahList } from '@/data/surahs';
import { useQuran } from '@/context/QuranContext';
import { useVirtualizedList } from '@/hooks/useVirtualizedList';
import NomadMenu from '@/components/home/NomadMenu';
import { syncBookmarkField } from '@/lib/bookmarkCloudSync';

const BOOKMARKS_KEY = 'surah-bookmarks';

const Index: React.FC = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [nomadMenuOpen, setNomadMenuOpen] = useState(false);
  const [bookmarkedSurahs, setBookmarkedSurahs] = useState<Set<number>>(new Set());
  const [frameVariant, setFrameVariant] = useState<FrameVariant>(getStoredFrameVariant());
  const [frameColor, setFrameColor] = useState<FrameColor>(getStoredFrameColor());
  const { progress } = useQuran();

  useEffect(() => {
    const handler = () => {
      setFrameVariant(getStoredFrameVariant());
      setFrameColor(getStoredFrameColor());
    };
    const openMenu = () => setNomadMenuOpen(true);
    window.addEventListener('frame-changed', handler);
    window.addEventListener('open-nomad-menu', openMenu);
    return () => {
      window.removeEventListener('frame-changed', handler);
      window.removeEventListener('open-nomad-menu', openMenu);
    };
  }, []);

  useEffect(() => {
    const stored = localStorage.getItem(BOOKMARKS_KEY);
    if (stored) {
      setBookmarkedSurahs(new Set(JSON.parse(stored) as number[]));
    }
  }, []);

  const toggleBookmark = useCallback((surahNumber: number) => {
    setBookmarkedSurahs(prev => {
      const next = new Set(prev);
      if (next.has(surahNumber)) {
        next.delete(surahNumber);
      } else {
        next.add(surahNumber);
      }
      const arr = [...next];
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(arr));
      syncBookmarkField('surah_bookmarks', arr);
      return next;
    });
  }, []);

  // Re-read after cloud hydration
  useEffect(() => {
    const onHydrate = () => {
      const stored = localStorage.getItem(BOOKMARKS_KEY);
      if (stored) setBookmarkedSurahs(new Set(JSON.parse(stored) as number[]));
    };
    window.addEventListener('bookmarks-hydrated', onHydrate);
    return () => window.removeEventListener('bookmarks-hydrated', onHydrate);
  }, []);


  // Parse references like "110:3", "110 3", "110.3"
  const ayahRef = useMemo(() => {
    const m = searchQuery.trim().match(/^(\d{1,3})\s*[:.\-\s]\s*(\d{1,3})$/);
    if (!m) return null;
    const surahNumber = parseInt(m[1], 10);
    const ayahNumber = parseInt(m[2], 10);
    const surah = surahList.find((s) => s.number === surahNumber);
    if (!surah || ayahNumber < 1 || ayahNumber > surah.numberOfAyahs) return null;
    return { surah, ayahNumber };
  }, [searchQuery]);

  const goToRef = useCallback(() => {
    if (ayahRef) navigate(`/surah/${ayahRef.surah.number}?ayah=${ayahRef.ayahNumber}`);
  }, [ayahRef, navigate]);

  const filteredSurahs = useMemo(() => {
    if (!searchQuery.trim()) return surahList;
    if (ayahRef) return [ayahRef.surah];
    
    const query = searchQuery.toLowerCase();
    return surahList.filter(surah => 
      surah.englishName.toLowerCase().includes(query) ||
      surah.name.includes(searchQuery) ||
      surah.number.toString().includes(query)
    );
  }, [searchQuery, ayahRef]);


  // Pre-compute progress for all surahs once (O(n) instead of O(n*m))
  const surahProgressMap = useMemo(() => {
    const map = new Map<number, number>();
    
    // Group progress by surah
    const progressBySurah = new Map<number, number>();
    for (const p of progress) {
      if (p.level >= 3) {
        progressBySurah.set(p.surahNumber, (progressBySurah.get(p.surahNumber) || 0) + 1);
      }
    }
    
    // Calculate percentage for each surah
    for (const surah of surahList) {
      const count = progressBySurah.get(surah.number) || 0;
      map.set(surah.number, Math.round((count / surah.numberOfAyahs) * 100));
    }
    
    return map;
  }, [progress]);

  // Virtualize the surah list to reduce DOM nodes
  const { containerRef: virtualContainerRef, visibleRange, shouldVirtualize, spacerTopHeight, spacerBottomHeight } = useVirtualizedList({
    itemCount: filteredSurahs.length,
    estimatedItemHeight: 80,
    overscan: 6,
    threshold: 30,
    enabled: true,
  });

  // Throttled scroll position save
  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    
    const handleScroll = () => {
      if (timeoutId) return;
      timeoutId = setTimeout(() => {
        sessionStorage.setItem('home-scroll-position', String(window.scrollY));
        timeoutId = null;
      }, 100);
    };
    
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, []);

  return (
    <>
      <div className="min-h-screen pb-20">
        {/* Ornamental Header */}
        <div className="pt-8 pb-4 flex justify-center px-6">
          <button onClick={() => setNomadMenuOpen(true)} className="focus:outline-none active:scale-95 transition-transform">
            <IslamicFrame variant={frameVariant} color={frameColor} className="px-12">
              <h1 className="text-3xl font-bold tracking-[0.3em] text-foreground drop-shadow-lg uppercase" style={{ textShadow: '0 2px 8px hsl(var(--background) / 0.8)' }}>NOMAD</h1>
            </IslamicFrame>
          </button>
        </div>
        
        <main className="max-w-lg mx-auto px-4 py-4">
          {/* Arabic Greeting */}
          <div className="flex justify-center py-4 mb-4 px-6">
            <IslamicFrame variant={frameVariant} color={frameColor} className="px-10">
              <p className="text-3xl font-arabic text-foreground drop-shadow-lg" style={{ textShadow: '0 2px 8px hsl(var(--background) / 0.8)' }}>السلام عليكم</p>
            </IslamicFrame>
          </div>

          {/* Search */}
          <div className="mb-6">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground z-10 pointer-events-none" />
              <Input
                type="text"
                inputMode="text"
                placeholder="Search surahs or 110:3..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') goToRef(); }}
                className="pl-12 h-12 rounded-xl bg-card/90 backdrop-blur-sm border-border focus:border-primary"
              />
            </div>
            {ayahRef && (
              <button
                type="button"
                onClick={goToRef}
                className="mt-2 w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-primary/15 border border-primary/30 text-left active:scale-[0.99] transition-transform"
              >
                <span className="text-sm text-foreground">
                  Go to <span className="font-semibold">{ayahRef.surah.englishName}</span> · Ayah {ayahRef.ayahNumber}
                </span>
                <ArrowRight className="w-4 h-4 text-primary shrink-0" />
              </button>
            )}
          </div>


          {/* Surah List */}
          <div ref={virtualContainerRef} className="space-y-3">
            {shouldVirtualize && <div style={{ height: spacerTopHeight }} />}
            {(shouldVirtualize
              ? filteredSurahs.slice(visibleRange.start, visibleRange.end)
              : filteredSurahs
            ).map((surah, i) => {
              const index = shouldVirtualize ? visibleRange.start + i : i;
              return (
                <div
                  key={surah.number}
                  style={{ contentVisibility: 'auto', containIntrinsicSize: '80px' } as React.CSSProperties}
                >
                  <SurahCard
                    surah={surah}
                    progress={surahProgressMap.get(surah.number) || 0}
                    index={index}
                    isBookmarked={bookmarkedSurahs.has(surah.number)}
                    onToggleBookmark={toggleBookmark}
                  />
                </div>

              );
            })}
            {shouldVirtualize && <div style={{ height: spacerBottomHeight }} />}
          </div>

          {filteredSurahs.length === 0 && (
            <div className="text-center py-12">
              <p className="text-muted-foreground">No surahs found</p>
            </div>
          )}
        </main>
      </div>

      <NomadMenu open={nomadMenuOpen} onClose={() => setNomadMenuOpen(false)} />
    </>
  );
};

export default Index;
