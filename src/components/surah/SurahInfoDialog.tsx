import React, { useEffect, useState } from 'react';
import { MapPin, BookOpen, Scroll } from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';

interface SurahInfoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  surahNumber: number;
  surahName: string;
  arabicName: string;
  revelationType: string;
  numberOfAyahs: number;
}

interface ChapterInfo {
  text: string;
  source: string;
}

const SurahInfoDialog: React.FC<SurahInfoDialogProps> = ({
  open,
  onOpenChange,
  surahNumber,
  surahName,
  arabicName,
  revelationType,
  numberOfAyahs,
}) => {
  const [chapterInfo, setChapterInfo] = useState<ChapterInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchChapterInfo = async () => {
      if (!open) return;
      
      setLoading(true);
      setError(null);
      
      try {
        const response = await fetch(
          `https://api.quran.com/api/v4/chapters/${surahNumber}/info`
        );
        const data = await response.json();
        
        if (data.chapter_info) {
          setChapterInfo({
            text: data.chapter_info.text,
            source: data.chapter_info.source,
          });
        }
      } catch (err) {
        console.error('Error fetching chapter info:', err);
        setError('Failed to load surah information');
      } finally {
        setLoading(false);
      }
    };

    fetchChapterInfo();
  }, [open, surahNumber]);

  // Clean HTML tags and format the text into paragraphs
  const formatText = (html: string): string[] => {
    // First, normalize the HTML
    const normalized = html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n\n')
      .replace(/<p[^>]*>/gi, '')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .trim();

    // Split into paragraphs and filter empty ones
    const paragraphs = normalized
      .split(/\n{2,}/)
      .map(p => p.replace(/\n/g, ' ').trim())
      .filter(p => p.length > 0);

    return paragraphs;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] p-0 gap-0 rounded-2xl overflow-hidden">
        {/* Header with gradient */}
        <div className="bg-islamic p-6 text-center">
          <p className="font-arabic text-4xl text-primary-foreground mb-2">
            {arabicName}
          </p>
          <h2 className="text-xl font-semibold text-primary-foreground">
            {surahName}
          </h2>
          <p className="text-primary-foreground/70 text-sm mt-1">
            Surah {surahNumber}
          </p>
        </div>

        {/* Info badges */}
        <div className="flex items-center justify-center gap-3 p-4 border-b border-border/50">
          <Badge 
            variant="secondary" 
            className={
              revelationType === 'Meccan' 
                ? "bg-primary/15 text-primary flex items-center gap-1" 
                : "bg-secondary/15 text-secondary flex items-center gap-1"
            }
          >
            <MapPin className="w-3 h-3" />
            {revelationType}
          </Badge>
          <Badge variant="outline" className="flex items-center gap-1">
            <BookOpen className="w-3 h-3" />
            {numberOfAyahs} verses
          </Badge>
        </div>

        {/* Content */}
        <ScrollArea className="flex-1 max-h-[50vh]">
          <div className="p-6">
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
              </div>
            ) : error ? (
              <p className="text-destructive text-center">{error}</p>
            ) : chapterInfo ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-primary mb-2">
                  <Scroll className="w-4 h-4" />
                  <h3 className="font-medium">Historical Background</h3>
                </div>
                <div className="space-y-4">
                  {formatText(chapterInfo.text).map((paragraph, index) => (
                    <p 
                      key={index} 
                      className="text-muted-foreground leading-relaxed text-sm"
                    >
                      {paragraph}
                    </p>
                  ))}
                </div>
                {chapterInfo.source && (
                  <p className="text-xs text-muted-foreground/60 pt-4 border-t border-border/50 italic">
                    Source: {chapterInfo.source}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-muted-foreground text-center">
                No additional information available.
              </p>
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};

export default SurahInfoDialog;
