import React from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { Languages, Type, Sparkles, Square } from 'lucide-react';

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
        className="w-72 p-2 rounded-2xl border-border/50 bg-popover/95 backdrop-blur-md"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-2 py-1.5 mb-1">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Display</p>
        </div>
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
        <div className="px-2 py-1.5">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Card style</p>
        </div>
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
      </PopoverContent>
    </Popover>
  );
};

export default SurahDisplayToggles;
