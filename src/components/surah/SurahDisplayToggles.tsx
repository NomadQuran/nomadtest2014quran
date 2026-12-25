import React, { useMemo, useState } from 'react';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Languages, Type, Sparkles, Square, Mic, Check, BookOpen, Volume2, X } from 'lucide-react';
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
  <div
    role="button"
    tabIndex={0}
    onClick={() => onCheckedChange(!checked)}
    onKeyDown={(e) => {
      if (e.target !== e.currentTarget) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onCheckedChange(!checked);
      }
    }}
    className="w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl border border-border/60 shadow-soft transition-colors text-left cursor-pointer"
    style={{
      backgroundColor: 'hsl(var(--card) / 0.55)',
      backdropFilter: 'blur(14px)',
      WebkitBackdropFilter: 'blur(14px)',
    }}
  >
    <span className="flex items-center gap-3 min-w-0">
      <span className="text-muted-foreground shrink-0">{icon}</span>
      <span className="text-sm font-medium truncate text-foreground">{label}</span>
    </span>
    <Switch checked={checked} onCheckedChange={onCheckedChange} onClick={(e) => e.stopPropagation()} />
  </div>
);

const SectionHeader: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="px-1 pt-2 pb-1 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{children}</p>
);

const ReciterList: React.FC = () => {
  const { reciters, selectedReciter, setSelectedReciter } = useQuran();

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
    <div className="space-y-4">
      {grouped.map(([style, list]) => (
        <div key={style} className="space-y-1">
          <p className="px-1 text-[11px] font-semibold text-primary uppercase tracking-wider">{style}</p>
          <div className="space-y-1.5">
            {list.map((r) => {
              const active = r.id === selectedReciter.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedReciter(r)}
                  className={cn(
                    'w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border text-left transition-colors shadow-soft',
                    active
                      ? 'border-primary/60 bg-primary/15 text-foreground'
                      : 'border-border/60 text-foreground'
                  )}
                  style={
                    active
                      ? undefined
                      : {
                          backgroundColor: 'hsl(var(--card) / 0.55)',
                          backdropFilter: 'blur(14px)',
                          WebkitBackdropFilter: 'blur(14px)',
                        }
                  }
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Mic className="w-4 h-4 text-muted-foreground shrink-0" />
                    <span className="text-sm font-medium truncate">{r.name}</span>
                  </span>
                  {active && <Check className="w-4 h-4 text-primary shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      ))}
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
  const [open, setOpen] = useState(false);
  const { tajweedColorMode, setTajweedColorMode } = useQuran();

  // Clone the trigger to attach onClick (matches the asChild pattern previously used)
  const triggerEl = React.isValidElement(trigger)
    ? React.cloneElement(trigger as React.ReactElement<any>, {
        onClick: (e: React.MouseEvent) => {
          (trigger as any).props?.onClick?.(e);
          if (!e.defaultPrevented) setOpen(true);
        },
      })
    : trigger;

  return (
    <>
      {triggerEl}
      {open && (
        <div className="fixed inset-0 z-[200] flex flex-col animate-in fade-in duration-200">
          {/* Backdrop */}
          <div className="absolute inset-0 bg-app" onClick={() => setOpen(false)} />

          {/* Content */}
          <div className="relative flex flex-col h-full max-w-lg mx-auto w-full">
            {/* Close button */}
            <div className="flex justify-end p-4">
              <button
                onClick={() => setOpen(false)}
                className="p-2 rounded-2xl border border-border/60 text-foreground hover:bg-card/60 transition-all shadow-soft"
                style={{
                  backgroundColor: 'hsl(var(--card) / 0.55)',
                  backdropFilter: 'blur(14px)',
                  WebkitBackdropFilter: 'blur(14px)',
                }}
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <Tabs defaultValue="reading" className="flex-1 flex flex-col px-4 overflow-hidden">
              <TabsList
                className="w-full h-12 p-1 rounded-2xl border border-border/60 mb-4 shadow-soft"
                style={{
                  backgroundColor: 'hsl(var(--card) / 0.55)',
                  backdropFilter: 'blur(14px)',
                  WebkitBackdropFilter: 'blur(14px)',
                }}
              >
                <TabsTrigger
                  value="reading"
                  className="flex-1 gap-1.5 rounded-xl data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-xs"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Reading
                </TabsTrigger>
                <TabsTrigger
                  value="audio"
                  className="flex-1 gap-1.5 rounded-xl data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-xs"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Audio
                </TabsTrigger>
              </TabsList>

              <TabsContent
                value="reading"
                className="flex-1 overflow-y-auto scrollbar-hide pb-8 mt-0 space-y-3"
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

                {useTajweed && (
                  <div
                    className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border border-border/60 shadow-soft"
                    style={{
                      backgroundColor: 'hsl(var(--card) / 0.55)',
                      backdropFilter: 'blur(14px)',
                      WebkitBackdropFilter: 'blur(14px)',
                    }}
                  >
                    <span className="text-sm font-medium text-foreground">Tajweed color</span>
                    <div className="inline-flex items-center rounded-xl bg-muted/60 p-1">
                      <button
                        type="button"
                        onClick={() => setTajweedColorMode('dark')}
                        className={cn(
                          'px-3 py-1.5 text-xs font-medium rounded-lg transition-colors',
                          tajweedColorMode === 'dark' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground',
                        )}
                        aria-pressed={tajweedColorMode === 'dark'}
                      >
                        Dark
                      </button>
                      <button
                        type="button"
                        onClick={() => setTajweedColorMode('light')}
                        className={cn(
                          'px-3 py-1.5 text-xs font-medium rounded-lg transition-colors',
                          tajweedColorMode === 'light' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground',
                        )}
                        aria-pressed={tajweedColorMode === 'light'}
                      >
                        Light
                      </button>
                    </div>
                  </div>
                )}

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
              </TabsContent>

              <TabsContent
                value="audio"
                className="flex-1 overflow-y-auto scrollbar-hide pb-8 mt-0"
              >
                <SectionHeader>Reciter</SectionHeader>
                <ReciterList />
              </TabsContent>
            </Tabs>
          </div>
        </div>
      )}
    </>
  );
};

export default SurahDisplayToggles;
