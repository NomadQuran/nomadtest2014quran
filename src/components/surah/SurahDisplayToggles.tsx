import React, { useMemo, useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { Languages, Type, Sparkles, Square, Mic, Check, ChevronDown } from 'lucide-react';
import { useQuran } from '@/context/QuranContext';
import { cn } from '@/lib/utils';

interface SurahDisplayTogglesProps {
  trigger: React.ReactNode;
  showTranslation: boolean;
  showTransliteration: boolean;
  useTajweed: boolean;
  solidWhiteCard: boolean;
  solidBeigeCard: boolean;
  onToggleTranslation: (v: boolean) => void;
  onToggleTransliteration: (v: boolean) => void;
  onToggleTajweed: (v: boolean) => void;
  onToggleSolidWhite: (v: boolean) => void;
  onToggleSolidBeige: (v: boolean) => void;
}

interface RowProps {
  icon: React.ReactNode;
  label: string;
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
}

const ToggleRow: React.FC<RowProps> = ({ icon, label, checked, onCheckedChange }) => (
  <button
    type="button"
    onClick={() => onCheckedChange(!checked)}
    className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg hover:bg-muted/60 transition-colors text-left"
  >
    <span className="flex items-center gap-3 min-w-0">
      <span className="text-muted-foreground shrink-0">{icon}</span>
      <span className="text-sm font-medium truncate">{label}</span>
    </span>
    <Switch checked={checked} onCheckedChange={onCheckedChange} onClick={(e) => e.stopPropagation()} />
  </button>
);

const SectionHeader: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="px-2 py-1.5">
    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{children}</p>
  </div>
);

const ReciterPicker: React.FC = () => {
  const { reciters, selectedReciter, setSelectedReciter } = useQuran();
  const [open, setOpen] = useState(false);

  const grouped = useMemo(() => {
    const groups: Record<string, typeof reciters> = {};
    reciters.forEach((r) => {
      const style = r.style || 'Other';
      (groups[style] ||= []).push(r);
    });
    const order = ['Murattal', 'Mujawwad'];
    return Object.entries(groups).sort(([a], [b]) => {
      const ai = order.indexOf(a), bi = order.indexOf(b);
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    });
  }, [reciters]);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg hover:bg-muted/60 transition-colors text-left"
      >
        <span className="flex items-center gap-3 min-w-0">
          <Mic className="w-4 h-4 text-muted-foreground shrink-0" />
          <span className="flex flex-col min-w-0">
            <span className="text-sm font-medium truncate">Reciter</span>
            <span className="text-xs text-muted-foreground truncate">{selectedReciter.name}</span>
          </span>
        </span>
        <ChevronDown className={cn('w-4 h-4 text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="max-h-64 overflow-y-auto mt-1 space-y-2 pr-1">
          {grouped.map(([style, list]) => (
            <div key={style} className="space-y-0.5">
              <p className="px-3 pt-1 text-[10px] font-semibold text-primary uppercase tracking-wider">{style}</p>
              {list.map((r) => {
                const active = r.id === selectedReciter.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => { setSelectedReciter(r); setOpen(false); }}
                    className={cn(
                      'w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left transition-colors',
                      active ? 'bg-primary/10 text-foreground' : 'hover:bg-muted/60'
                    )}
                  >
                    <span className="text-sm truncate">{r.name}</span>
                    {active && <Check className="w-4 h-4 text-primary shrink-0" />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const SurahDisplayToggles: React.FC<SurahDisplayTogglesProps> = ({
  trigger,
  showTranslation,
  showTransliteration,
  useTajweed,
  solidWhiteCard,
  solidBeigeCard,
  onToggleTranslation,
  onToggleTransliteration,
  onToggleTajweed,
  onToggleSolidWhite,
  onToggleSolidBeige,
}) => {
  return (
    <Popover>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align="center"
        sideOffset={8}
        className="w-72 p-2 rounded-2xl border-border/50 bg-popover/95 backdrop-blur-md max-h-[80vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <SectionHeader>Display</SectionHeader>
        <ToggleRow
          icon={<Languages className="w-4 h-4" />}
          label="Translation"
          checked={showTranslation}
          onCheckedChange={onToggleTranslation}
        />
        <ToggleRow
          icon={<Type className="w-4 h-4" />}
          label="Transliteration"
          checked={showTransliteration}
          onCheckedChange={onToggleTransliteration}
        />
        <ToggleRow
          icon={<Sparkles className="w-4 h-4" />}
          label="Tajweed"
          checked={useTajweed}
          onCheckedChange={onToggleTajweed}
        />
        <div className="my-1 h-px bg-border/40" />
        <SectionHeader>Card style</SectionHeader>
        <ToggleRow
          icon={<Square className="w-4 h-4 fill-white stroke-muted-foreground" />}
          label="Solid white card"
          checked={solidWhiteCard}
          onCheckedChange={(v) => {
            onToggleSolidWhite(v);
            if (v) onToggleSolidBeige(false);
          }}
        />
        <ToggleRow
          icon={<Square className="w-4 h-4" style={{ fill: '#e8dcc8', stroke: 'hsl(var(--muted-foreground))' }} />}
          label="Solid beige card"
          checked={solidBeigeCard}
          onCheckedChange={(v) => {
            onToggleSolidBeige(v);
            if (v) onToggleSolidWhite(false);
          }}
        />
        <div className="my-1 h-px bg-border/40" />
        <SectionHeader>Audio</SectionHeader>
        <ReciterPicker />
      </PopoverContent>
    </Popover>
  );
};

export default SurahDisplayToggles;
