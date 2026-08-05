import React, { useEffect, useMemo, useState } from 'react';
import { MapPin, BookOpen, X } from 'lucide-react';
import DOMPurify from 'dompurify';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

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

type Block =
  | { type: 'heading'; html: string }
  | { type: 'paragraph'; html: string }
  | { type: 'list'; items: string[]; ordered: boolean };

const FROSTED: React.CSSProperties = {
  backgroundColor: 'hsl(var(--card) / 0.55)',
  backdropFilter: 'blur(14px)',
  WebkitBackdropFilter: 'blur(14px)',
};

/** Keep inline emphasis + punctuation, strip links/scripts. */
const cleanInline = (html: string): string =>
  DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['em', 'i', 'strong', 'b', 'sup', 'sub', 'br'],
    ALLOWED_ATTR: [],
  })
    // collapse whitespace but never touch punctuation like ':' '-' '—'
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Parses quran.com chapter_info HTML into ordered blocks so headings
 * ("Name", "Period of Revelation", ...) render as headings instead of being
 * glued onto the following paragraph.
 */
const parseChapterInfo = (html: string): Block[] => {
  if (typeof window === 'undefined' || !html) return [];
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const blocks: Block[] = [];

  const walk = (nodes: ArrayLike<ChildNode>) => {
    Array.from(nodes).forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = (node.textContent || '').replace(/\s+/g, ' ').trim();
        if (text) blocks.push({ type: 'paragraph', html: text });
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();

      if (/^h[1-6]$/.test(tag)) {
        const inner = cleanInline(el.innerHTML);
        if (inner) blocks.push({ type: 'heading', html: inner });
        return;
      }
      if (tag === 'p' || tag === 'blockquote') {
        const inner = cleanInline(el.innerHTML);
        if (inner) blocks.push({ type: 'paragraph', html: inner });
        return;
      }
      if (tag === 'ul' || tag === 'ol') {
        const items = Array.from(el.querySelectorAll('li'))
          .map((li) => cleanInline(li.innerHTML))
          .filter(Boolean);
        if (items.length) blocks.push({ type: 'list', items, ordered: tag === 'ol' });
        return;
      }
      if (tag === 'br' || tag === 'hr') return;
      // container (div/section/...) — recurse
      walk(el.childNodes);
    });
  };

  walk(doc.body.childNodes);
  return blocks;
};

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
    if (!open) return;
    let cancelled = false;

    const fetchChapterInfo = async () => {
      setLoading(true);
      setError(null);
      setChapterInfo(null);
      try {
        const response = await fetch(
          `https://api.quran.com/api/v4/chapters/${surahNumber}/info`
        );
        const data = await response.json();
        if (cancelled) return;
        if (data?.chapter_info) {
          setChapterInfo({
            text: data.chapter_info.text || '',
            source: data.chapter_info.source || '',
          });
        } else {
          setError('No information available');
        }
      } catch (err) {
        console.error('Error fetching chapter info:', err);
        if (!cancelled) setError('Failed to load surah information');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchChapterInfo();
    return () => {
      cancelled = true;
    };
  }, [open, surahNumber]);

  const blocks = useMemo(
    () => (chapterInfo ? parseChapterInfo(chapterInfo.text) : []),
    [chapterInfo]
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[200] flex flex-col animate-in fade-in duration-200">
      {/* Frosted app backdrop */}
      <div className="absolute inset-0 bg-app" onClick={() => onOpenChange(false)} />

      <div className="relative flex flex-col h-full max-w-lg mx-auto w-full overflow-hidden">
        {/* Close */}
        <div className="flex justify-end p-4">
          <button
            onClick={() => onOpenChange(false)}
            aria-label="Close surah information"
            className="p-2 rounded-2xl border border-border/60 text-foreground hover:bg-card/60 transition-all shadow-soft"
            style={FROSTED}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Hero */}
        <div className="px-4">
          <div
            className="rounded-2xl border border-border/60 shadow-soft p-5 text-center"
            style={FROSTED}
          >
            <p className="font-arabic text-4xl text-foreground mb-2">{arabicName}</p>
            <h2 className="text-xl font-semibold text-foreground">{surahName}</h2>
            <p className="text-muted-foreground text-sm mt-1">Surah {surahNumber}</p>
            <div className="flex items-center justify-center gap-3 mt-4">
              <Badge
                variant="secondary"
                className={
                  revelationType === 'Meccan'
                    ? 'bg-primary/15 text-primary flex items-center gap-1'
                    : 'bg-secondary/15 text-secondary flex items-center gap-1'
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
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto scrollbar-none px-4 pt-4 pb-10">
          <div
            className="rounded-2xl border border-border/60 shadow-soft p-5"
            style={FROSTED}
          >
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-5 w-1/3" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-5 w-2/5 mt-6" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
              </div>
            ) : error ? (
              <p className="text-destructive text-center text-sm">{error}</p>
            ) : blocks.length ? (
              <div className="space-y-4">
                {blocks.map((block, index) => {
                  if (block.type === 'heading') {
                    return (
                      <h3
                        key={index}
                        className={
                          'text-base font-semibold text-primary tracking-tight ' +
                          (index === 0 ? '' : 'pt-3')
                        }
                        dangerouslySetInnerHTML={{ __html: block.html }}
                      />
                    );
                  }
                  if (block.type === 'list') {
                    const ListTag = block.ordered ? 'ol' : 'ul';
                    return (
                      <ListTag
                        key={index}
                        className={
                          (block.ordered ? 'list-decimal' : 'list-disc') +
                          ' pl-5 space-y-2 text-sm text-muted-foreground leading-relaxed'
                        }
                      >
                        {block.items.map((item, i) => (
                          <li key={i} dangerouslySetInnerHTML={{ __html: item }} />
                        ))}
                      </ListTag>
                    );
                  }
                  return (
                    <p
                      key={index}
                      className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line"
                      dangerouslySetInnerHTML={{ __html: block.html }}
                    />
                  );
                })}
                {chapterInfo?.source && (
                  <p className="text-xs text-muted-foreground/60 pt-4 mt-2 border-t border-border/50 italic">
                    Source: {chapterInfo.source}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-muted-foreground text-center text-sm">
                No additional information available.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SurahInfoDialog;
