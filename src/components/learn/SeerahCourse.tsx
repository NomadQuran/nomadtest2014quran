import React, { useState } from 'react';
import { ArrowLeft, BookOpen, Book, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface SeerahCourseProps {
  onClose: () => void;
}

const ARCHIVE_ID = 'a-biography-of-the-prophet-of-islam-in-the-light-of-the-original-sources-an-anal';

const volumes = [
  {
    id: 1,
    title: 'Volume 1',
    subtitle: 'From Birth to the Early Madinah Period',
    pages: 684,
    highlights: [
      'History of Makkah & the Ka\'bah',
      'The World Before Islam',
      'Birth, Childhood & Early Life',
      'The First Revelations',
      'The Secret & Open Call',
      'Persecution & Emigrations to Abyssinia',
      'The Night Journey (Isra\' & Mi\'raj)',
      'The Hijrah to Madinah',
      'Foundations of the Islamic State',
      'The Battle of Badr',
    ],
    embedFile: 'A%20Biography%20of%20The%20Prophet%20of%20islam%2C%20In%20the%20Light%20of%20the%20Original%20Sources%20An%20Analytical%20Study%2C%20Volume%201%20by%20Dr%20Mahdi%20Rizqullah%20Ahmad',
  },
  {
    id: 2,
    title: 'Volume 2',
    subtitle: 'From Uhud to the Prophet\'s ﷺ Passing',
    pages: 252,
    highlights: [
      'The Battle of Uhud',
      'Battle of the Ditch (Khandaq)',
      'The Treaty of Hudaybiyah',
      'Letters to World Leaders',
      'The Conquest of Makkah',
      'The Battle of Hunayn',
      'The Farewell Pilgrimage',
      'The Prophet\'s ﷺ Final Days',
      'His ﷺ Character & Legacy',
      'Analysis of Original Sources',
    ],
    embedFile: 'A%20Biography%20of%20The%20Prophet%20of%20islam%2C%20In%20the%20Light%20of%20the%20Original%20Sources%20An%20Analytical%20Study%2C%20Volume%202%20by%20Dr%20Mahdi%20Rizqullah%20Ahmad',
  },
];

const SeerahCourse: React.FC<SeerahCourseProps> = ({ onClose }) => {
  const [selectedVolume, setSelectedVolume] = useState<number | null>(null);

  const getEmbedUrl = (vol: typeof volumes[0]) =>
    `https://archive.org/embed/${ARCHIVE_ID}/${vol.embedFile}`;

  if (selectedVolume !== null) {
    const vol = volumes[selectedVolume];
    return (
      <div className="fixed inset-0 bg-background z-50 flex flex-col">
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-card/80 backdrop-blur-md shrink-0">
          <Button variant="ghost" size="icon" onClick={() => setSelectedVolume(null)}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-semibold truncate">{vol.title}</h2>
            <p className="text-xs text-muted-foreground truncate">{vol.subtitle}</p>
          </div>
          <a
            href={`https://archive.org/details/${ARCHIVE_ID}/${vol.embedFile}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted-foreground hover:text-primary transition-colors"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>

        {/* Embedded Reader */}
        <div className="flex-1 relative">
          <iframe
            src={getEmbedUrl(vol)}
            className="w-full h-full border-0"
            allowFullScreen
            title={`Seerah ${vol.title}`}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-background z-50 overflow-auto">
      {/* Header */}
      <div className="sticky top-0 z-10 flex items-center gap-3 px-4 py-3 border-b border-border bg-card/80 backdrop-blur-md">
        <Button variant="ghost" size="icon" onClick={onClose}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h2 className="text-base font-semibold">Seerah of the Prophet ﷺ</h2>
      </div>

      <div className="p-4 pb-8 space-y-6">
        {/* Book Info Card */}
        <div
          className="rounded-2xl p-5 border border-border/50 shadow-soft"
          style={{ backgroundColor: 'hsl(var(--custom-card) / 0.85)' }}
        >
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
              <BookOpen className="w-6 h-6 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-lg font-bold text-foreground leading-tight">
                A Biography of the Prophet of Islam ﷺ
              </h3>
              <p className="text-sm text-primary font-medium mt-1">
                In the Light of the Original Sources — An Analytical Study
              </p>
              <p className="text-xs text-muted-foreground mt-2">
                By Dr. Mahdi Rizqullah Ahmad · Translated by Syed Iqbal Zaheer
              </p>
              <p className="text-xs text-muted-foreground">
                Published by Darussalam · 936 pages · 2 Volumes
              </p>
            </div>
          </div>
        </div>

        {/* Description */}
        <div className="space-y-3">
          <p className="text-sm text-foreground/90 leading-relaxed">
            One of the most comprehensive modern works on the life of Prophet Muhammad ﷺ. 
            Every detail has been traced back to the earliest and most authentic sources, 
            whose reliability has been extensively discussed in the footnotes.
          </p>
          <p className="text-sm text-foreground/90 leading-relaxed">
            Events of the Prophet's ﷺ life have been related to modern times and lessons 
            drawn for those who face similar situations in their struggle to spread the Islamic faith. 
            The author meticulously chronicles the life as preserved by the earliest authorities, 
            leaving the reader to form their own judgment.
          </p>
        </div>

        {/* Volume Cards */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-muted-foreground flex items-center gap-2">
            <Book className="w-4 h-4" />
            Select a Volume to Read
          </h3>

          {volumes.map((vol, idx) => (
            <button
              key={vol.id}
              onClick={() => setSelectedVolume(idx)}
              className={cn(
                "w-full rounded-2xl p-5 border border-border/50 text-left transition-all duration-300",
                "hover:border-primary/40 hover:shadow-card active:scale-[0.98]"
              )}
              style={{ backgroundColor: 'hsl(var(--custom-card) / 0.85)' }}
            >
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h4 className="text-base font-bold text-foreground">{vol.title}</h4>
                  <p className="text-sm text-primary">{vol.subtitle}</p>
                </div>
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <span className="text-lg font-bold text-primary">{vol.id}</span>
                </div>
              </div>
              <p className="text-xs text-muted-foreground mb-3">{vol.pages} pages</p>
              <div className="flex flex-wrap gap-1.5">
                {vol.highlights.slice(0, 5).map((h) => (
                  <span
                    key={h}
                    className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium"
                  >
                    {h}
                  </span>
                ))}
                {vol.highlights.length > 5 && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-medium">
                    +{vol.highlights.length - 5} more
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>

        {/* Attribution */}
        <p className="text-[10px] text-muted-foreground text-center leading-relaxed">
          Hosted on Internet Archive · Free to read · Originally published by Darussalam Publications (2005)
        </p>
      </div>
    </div>
  );
};

export default SeerahCourse;
