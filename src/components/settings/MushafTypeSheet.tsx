import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Check } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { mushafPageUrl } from '@/lib/mushafPageCache';
import { mushafSvgUrl } from '@/lib/mushafSvg';
import {
  MUSHAF_EDITIONS, MUSHAF_SETTINGS_EVENT, getMushafType, setMushafType, getShowTajweed, setShowTajweed, getMushafPaper, setMushafPaper, type MushafPaper,
  getMushafSpreadMode, setMushafSpreadMode, type MushafSpreadMode,
} from '@/lib/mushafCatalog';

const MushafTypeSheet: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const [type, setType] = useState(getMushafType());
  const [tajweed, setTajweed] = useState(getShowTajweed());
  const [paper, setPaper] = useState(getMushafPaper());
  const [spreadMode, setSpreadMode] = useState(getMushafSpreadMode());
  useEffect(() => {
    const r = () => { setType(getMushafType()); setTajweed(getShowTajweed()); setPaper(getMushafPaper()); setSpreadMode(getMushafSpreadMode()); };
    window.addEventListener(MUSHAF_SETTINGS_EVENT, r);
    return () => window.removeEventListener(MUSHAF_SETTINGS_EVENT, r);
  }, []);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[300] bg-background flex flex-col" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center gap-2 px-3 py-3 border-b border-border/30">
        <button onClick={onClose} className="p-2 text-foreground" aria-label="Back"><ArrowLeft className="w-5 h-5" /></button>
        <h2 className="text-foreground font-semibold text-lg">Book Settings</h2>
      </div>
      <div className="flex-1 overflow-y-auto scrollbar-hide p-4 space-y-5">
        <h3 className="text-sm font-semibold text-muted-foreground">Mushaf Type</h3>
        <div className="flex gap-3 overflow-x-auto scrollbar-hide snap-x snap-mandatory pb-2">
          {MUSHAF_EDITIONS.map((ed) => {
            const selected = ed.id === type;
            return (
              <button
                key={ed.id}
                disabled={!ed.available}
                onClick={() => setMushafType(ed.id)}
                className={cn(
                  'relative snap-center shrink-0 w-[240px] text-left rounded-2xl bg-card border-2 p-3 transition-colors',
                  selected ? 'border-primary' : 'border-border/30',
                  !ed.available && 'opacity-60',
                )}
              >
                {selected && (
                  <span className="absolute top-2 right-2 z-10 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                    <Check className="w-4 h-4" />
                  </span>
                )}
                <div className="rounded-xl overflow-hidden bg-muted aspect-[1340/1890] mb-3 flex items-center justify-center">
                  {ed.available ? (
                    <img src={ed.id === 'madani_1441' ? mushafSvgUrl(597) : mushafPageUrl(597)} alt="" loading="lazy" className="w-full h-full object-cover"
                      style={!tajweed ? { filter: 'grayscale(1) contrast(1.8)' } : undefined} />
                  ) : (
                    <span className="text-xs text-muted-foreground">Coming soon</span>
                  )}
                </div>
                <div className="font-semibold text-foreground">{ed.title}</div>
                <p className="text-xs text-muted-foreground mt-1 leading-snug min-h-[48px]">{ed.description}</p>
                <span className="inline-block mt-2 text-[11px] px-2 py-0.5 rounded-full bg-muted text-foreground/80">
                  {ed.lines} Lines / {ed.pages} pages
                </span>
              </button>
            );
          })}
        </div>
        <div className="rounded-2xl bg-card border border-border/30 p-4">
          <div className="font-semibold text-foreground mb-1">Page Colour</div>
          <p className="text-xs text-muted-foreground mb-3">For the Madani 1441 Mushaf.</p>
          <div className="flex gap-3">
            {([['white', 'White', '#ffffff'], ['sepia', 'Sepia', 'hsl(40 55% 92%)'], ['dark', 'Dark', 'hsl(160 18% 8%)']] as [MushafPaper, string, string][]).map(([id, label, bg]) => (
              <button key={id} onClick={() => setMushafPaper(id)} className="flex flex-col items-center gap-1.5">
                <span className={cn('w-11 h-11 rounded-full border-2', paper === id ? 'border-primary' : 'border-border/40')} style={{ background: bg }} />
                <span className={cn('text-xs', paper === id ? 'text-primary font-semibold' : 'text-muted-foreground')}>{label}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="rounded-2xl bg-card border border-border/30 p-4">
          <div className="font-semibold text-foreground mb-1">Page Display</div>
          <p className="text-xs text-muted-foreground mb-3">Automatic opens facing pages on wide tablet and computer screens. Phones always show one page, including in landscape.</p>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Page Display">
            {([['auto', 'Automatic'], ['single', 'One page'], ['double', 'Two pages']] as [MushafSpreadMode, string][]).map(([id, label]) => (
              <button key={id} role="radio" aria-checked={spreadMode === id} onClick={() => setMushafSpreadMode(id)}
                className={cn('rounded-xl border-2 px-2 py-2.5 text-sm transition-colors', spreadMode === id ? 'border-primary text-primary font-semibold' : 'border-border/30 text-muted-foreground')}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl bg-card border border-border/30 p-4">
          <span className="w-10 h-10 rounded-full bg-muted flex items-center justify-center font-dua text-xl text-primary">و</span>
          <div className="flex-1">
            <div className="font-semibold text-foreground">Show Tajweed Colors</div>
            <p className="text-xs text-muted-foreground">Colour the letters by tajweed rule.</p>
          </div>
          <Switch checked={tajweed} onCheckedChange={setShowTajweed} />
        </div>
      </div>
    </div>,
    document.body,
  );
};
export default MushafTypeSheet;
