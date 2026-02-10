import React, { useState, useMemo, useEffect } from 'react';
import { Search } from 'lucide-react';

import BottomNav from '@/components/layout/BottomNav';
import SurahCard from '@/components/surah/SurahCard';
import { Input } from '@/components/ui/input';
import { surahList } from '@/data/surahs';
import { useQuran } from '@/context/QuranContext';

const BOOKMARKS_KEY = 'surah-bookmarks';

const Index: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [bookmarkedSurahs, setBookmarkedSurahs] = useState<number[]>([]);
  const { progress } = useQuran();

  useEffect(() => {
    const stored = localStorage.getItem(BOOKMARKS_KEY);
    if (stored) {
      setBookmarkedSurahs(JSON.parse(stored));
    }
  }, []);

  const toggleBookmark = (surahNumber: number) => {
    setBookmarkedSurahs(prev => {
      const updated = prev.includes(surahNumber)
        ? prev.filter(n => n !== surahNumber)
        : [...prev, surahNumber];
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(updated));
      return updated;
    });
  };

  const filteredSurahs = useMemo(() => {
    if (!searchQuery.trim()) return surahList;
    
    const query = searchQuery.toLowerCase();
    return surahList.filter(surah => 
      surah.englishName.toLowerCase().includes(query) ||
      surah.name.includes(searchQuery) ||
      surah.number.toString().includes(query)
    );
  }, [searchQuery]);

  const getSurahProgress = (surahNumber: number) => {
    const surah = surahList.find(s => s.number === surahNumber);
    if (!surah) return 0;
    
    const surahProgress = progress.filter(p => p.surahNumber === surahNumber && p.level >= 3);
    return Math.round((surahProgress.length / surah.numberOfAyahs) * 100);
  };

  return (
    <>
      {/* Fixed background image layer - uses lvh to prevent resize on mobile */}
      <div 
        className="fixed top-0 left-0 right-0 -z-10 bg-cover bg-center bg-no-repeat"
        style={{ 
          backgroundImage: 'var(--app-background-image)',
          backgroundColor: 'hsl(var(--custom-background))',
          height: '100lvh',
          minHeight: '100vh',
        }}
      />
      {/* Overlay for readability */}
      <div 
        className="fixed top-0 left-0 right-0 -z-10"
        style={{ 
          backgroundColor: `hsl(var(--custom-background) / var(--app-background-overlay, 0))`,
          height: '100lvh',
          minHeight: '100vh',
        }}
      />
      
      <div className="min-h-screen pb-20">
        {/* Simple Header */}
        <div className="pt-8 pb-4 text-center">
          <div className="inline-block px-6 py-2 border-2 border-primary/40 rounded-lg relative"
            style={{
              borderImage: 'linear-gradient(135deg, hsl(var(--primary) / 0.5), hsl(var(--gold) / 0.6), hsl(var(--primary) / 0.5)) 1',
            }}
          >
            <div className="absolute -top-1 -left-1 w-3 h-3 border-t-2 border-l-2 border-primary/60 rounded-tl-sm" />
            <div className="absolute -top-1 -right-1 w-3 h-3 border-t-2 border-r-2 border-primary/60 rounded-tr-sm" />
            <div className="absolute -bottom-1 -left-1 w-3 h-3 border-b-2 border-l-2 border-primary/60 rounded-bl-sm" />
            <div className="absolute -bottom-1 -right-1 w-3 h-3 border-b-2 border-r-2 border-primary/60 rounded-br-sm" />
            <h1 className="text-4xl font-bold tracking-[0.25em] text-foreground drop-shadow-lg" style={{ textShadow: '0 2px 8px hsl(var(--background) / 0.8)' }}>NOMAD</h1>
          </div>
        </div>
        
        <main className="max-w-lg mx-auto px-4 py-4">
          {/* Arabic Greeting */}
          <div className="text-center py-6 mb-4">
            <div className="inline-block px-8 py-3 border border-primary/30 rounded-lg relative"
              style={{
                borderImage: 'linear-gradient(135deg, hsl(var(--gold) / 0.4), hsl(var(--primary) / 0.5), hsl(var(--gold) / 0.4)) 1',
              }}
            >
              <div className="absolute -top-1 -left-1 w-3 h-3 border-t-2 border-l-2 border-gold/50 rounded-tl-sm" style={{ borderColor: 'hsl(var(--gold) / 0.5)' }} />
              <div className="absolute -top-1 -right-1 w-3 h-3 border-t-2 border-r-2 rounded-tr-sm" style={{ borderColor: 'hsl(var(--gold) / 0.5)' }} />
              <div className="absolute -bottom-1 -left-1 w-3 h-3 border-b-2 border-l-2 rounded-bl-sm" style={{ borderColor: 'hsl(var(--gold) / 0.5)' }} />
              <div className="absolute -bottom-1 -right-1 w-3 h-3 border-b-2 border-r-2 rounded-br-sm" style={{ borderColor: 'hsl(var(--gold) / 0.5)' }} />
              <p className="text-3xl font-arabic text-foreground drop-shadow-lg" style={{ textShadow: '0 2px 8px hsl(var(--background) / 0.8)' }}>السلام عليكم</p>
            </div>
          </div>

          {/* Search */}
          <div className="relative mb-6">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search surahs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-12 h-12 rounded-xl bg-card/90 backdrop-blur-sm border-border focus:border-primary"
            />
          </div>

          {/* Surah List */}
          <div className="space-y-3">
          {filteredSurahs.map((surah, index) => (
              <SurahCard
                key={surah.number}
                surah={surah}
                progress={getSurahProgress(surah.number)}
                index={index}
                isBookmarked={bookmarkedSurahs.includes(surah.number)}
                onToggleBookmark={toggleBookmark}
              />
            ))}
          </div>

          {filteredSurahs.length === 0 && (
            <div className="text-center py-12">
              <p className="text-muted-foreground">No surahs found</p>
            </div>
          )}
        </main>

        <BottomNav />
      </div>
    </>
  );
};

export default Index;
