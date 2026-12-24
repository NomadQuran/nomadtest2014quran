import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Minus, Plus, Palette, Type, X } from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import { cn } from '@/lib/utils';

export interface FocusTheme { id: string; label: string; bg: string; card: string }

export const FOCUS_THEMES: FocusTheme[] = [
  { id: 'dark', label: 'Dark', bg: 'hsl(160 20% 8%)', card: 'hsl(160 15% 14%)' },
  { id: 'sepia', label: 'Sepia', bg: 'hsl(38 45% 88%)', card: 'hsl(40 50% 93%)' },
  { id: 'pink', label: 'Light pink', bg: 'hsl(345 60% 90%)', card: 'hsl(345 70% 96%)' },
  { id: 'peach', label: 'Peach', bg: 'hsl(22 70% 88%)', card: 'hsl(25 80% 95%)' },
  { id: 'lemon', label: 'Butter', bg: 'hsl(50 65% 86%)', card: 'hsl(50 75% 94%)' },
  { id: 'green', label: 'Light green', bg: 'hsl(115 30% 86%)', card: 'hsl(110 35% 93%)' },
  { id: 'mint', label: 'Mint', bg: 'hsl(165 40% 86%)', card: 'hsl(165 45% 93%)' },
  { id: 'blue', label: 'Baby blue', bg: 'hsl(205 60% 88%)', card: 'hsl(205 65% 94%)' },
  { id: 'lavender', label: 'Lavender', bg: 'hsl(260 40% 90%)', card: 'hsl(260 45% 95%)' },
  { id: 'lilac', label: 'Lilac', bg: 'hsl(290 35% 89%)', card: 'hsl(290 45% 95%)' },
  { id: 'stone', label: 'Stone', bg: 'hsl(30 10% 86%)', card: 'hsl(30 15% 94%)' },
  { id: 'white', label: 'Paper white', bg: 'hsl(40 20% 95%)', card: 'hsl(0 0% 99%)' },
];

const PLAIN_PRESETS = [
  { label: 'Compact', v: 1.8 },
  { label: 'Normal', v: 2.0 },
  { label: 'Relaxed', v: 2.3 },
  { label: 'Loose', v: 2.6 },
];
const TAJWEED_PRESETS = [
  { label: 'Compact', v: 2.4 },
  { label: 'Normal', v: 2.8 },
  { label: 'Relaxed', v: 3.2 },
  { label: 'Loose', v: 3.6 },
];

interface Props {
  open: boolean;
  onClose: () => void;
  theme: string;
  onTheme: (id: string) => void;
  textScale: number;
  onTextScale: (v: number) => void;
  lineHeight: number;
  isTajweed?: boolean | undefined;
  onLineHeight: (v: number | null) => void;
}

const FocusSettingsSheet: React.FC<Props> = ({ open, onClose, theme, onTheme, textScale, onTextScale, lineHeight, onLineHeight, isTajweed }) => {
  const LINE_PRESETS = isTajweed ? TAJWEED_PRESETS : PLAIN_PRESETS;
  const [tab, setTab] = useState<'theme' | 'text'>('theme');
  if (!open) return null;
  const clampScale = (v: number) => Math.round(Math.min(1.6, Math.max(0.7, v)) * 100) / 100;

  return createPortal(
    <div onTouchStart={e => e.stopPropagation()} onTouchEnd={e => e.stopPropagation()} className="fixed inset-0 z-[150] flex flex-col bg-background/40 backdrop-blur-xl animate-fade-in" onClick={onClose}>
      <div className="flex-1 flex flex-col w-full max-w-xl mx-auto px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-[max(env(safe-area-inset-bottom),1rem)] overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold text-foreground">Reading settings</h2>
          <button onClick={onClose} aria-label="Close" className="h-10 w-10 rounded-full flex items-center justify-center border border-border/30 bg-card/70 shadow-lg text-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-card/70 border border-border/30 mb-4">
          {([['theme', 'Theme', Palette], ['text', 'Text', Type]] as const).map(([id, label, Icon]) => (
            <button key={id} onClick={() => setTab(id)} className={cn('flex items-center justify-center gap-2 h-10 rounded-full text-sm font-medium transition-colors', tab === id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}>
              <Icon className="w-4 h-4" /> {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto scrollbar-hide rounded-3xl border border-border/30 bg-card/80 shadow-2xl p-4" style={{ scrollbarWidth: 'none' }}>
          {tab === 'theme' ? (
            <div className="grid grid-cols-3 gap-3">
              {FOCUS_THEMES.map(t => (
                <button key={t.id} onClick={() => onTheme(t.id)} className={cn('relative rounded-2xl p-2 border-2 transition-all text-left', theme === t.id ? 'border-primary scale-[1.02]' : 'border-transparent')} style={{ backgroundColor: t.bg }}>
                  <div className="rounded-xl h-14 flex items-center justify-center shadow-xs" style={{ backgroundColor: t.card }}>
                    <span className="font-arabic text-lg" style={{ color: t.id === 'dark' ? 'hsl(40 30% 90%)' : 'hsl(30 20% 15%)' }}>بِسْمِ</span>
                  </div>
                  <p className="mt-1.5 text-[11px] font-medium text-center" style={{ color: t.id === 'dark' ? 'hsl(40 30% 90%)' : 'hsl(30 20% 20%)' }}>{t.label}</p>
                  {theme === t.id && (
                    <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center"><Check className="w-3 h-3" /></span>
                  )}
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-foreground">Arabic text size</span>
                  <span className="text-sm font-semibold text-primary bg-primary/10 px-3 py-1 rounded-full">{Math.round(textScale * 100)}%</span>
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={() => onTextScale(clampScale(textScale - 0.05))} className="h-9 w-9 shrink-0 rounded-full bg-muted/60 flex items-center justify-center text-foreground" aria-label="Smaller"><Minus className="w-4 h-4" /></button>
                  <Slider value={[textScale]} min={0.7} max={1.6} step={0.05} onValueChange={v => onTextScale(clampScale(v[0]!))} className="flex-1" />
                  <button onClick={() => onTextScale(clampScale(textScale + 0.05))} className="h-9 w-9 shrink-0 rounded-full bg-muted/60 flex items-center justify-center text-foreground" aria-label="Larger"><Plus className="w-4 h-4" /></button>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-foreground">Line spacing</span>
                  <span className="text-sm font-semibold text-primary bg-primary/10 px-3 py-1 rounded-full">{lineHeight.toFixed(1)}</span>
                </div>
                <Slider value={[lineHeight]} min={isTajweed ? 2.2 : 1.6} max={isTajweed ? 4.2 : 3.2} step={0.1} onValueChange={v => onLineHeight(Math.round(v[0]! * 10) / 10)} />
                <div className="grid grid-cols-4 gap-2">
                  {LINE_PRESETS.map(p => (
                    <button key={p.label} onClick={() => onLineHeight(p.v)} className={cn('h-9 rounded-full text-xs font-medium border', Math.abs(lineHeight - p.v) < 0.05 ? 'bg-primary text-primary-foreground border-primary' : 'border-border/40 text-muted-foreground')}>{p.label}</button>
                  ))}
                </div>
              </div>

              <button onClick={() => { onTextScale(1); onLineHeight(null); }} className="w-full h-10 rounded-full border border-border/40 text-sm text-muted-foreground">Reset to default</button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default FocusSettingsSheet;
