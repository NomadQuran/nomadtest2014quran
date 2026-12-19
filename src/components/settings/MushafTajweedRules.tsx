import * as Dialog from '@radix-ui/react-dialog';
import * as Accordion from '@radix-ui/react-accordion';
import { ChevronDown, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { tajweedGuideFor } from '@/data/mushafTajweedGuide';
import type { MushafPaper, MushafType } from '@/lib/mushafCatalog';

export default function MushafTajweedRules({ edition, paper, onClose }: { edition: MushafType; paper: MushafPaper; onClose: () => void }) {
  const rules = tajweedGuideFor(edition);
  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Content aria-describedby="mushaf-tajweed-rules-intro" className={cn('mushaf-paper-white', `mushaf-paper-${paper}`, 'mushaf-tajweed-rules')} onClick={(e) => e.stopPropagation()}>
          <header className="mushaf-settings-header">
            <Dialog.Title>Tajweed Rules</Dialog.Title>
            <Dialog.Close className="mushaf-settings-round" aria-label="Close Tajweed Rules"><X className="w-5 h-5" /></Dialog.Close>
          </header>
          <div className="mushaf-settings-scroll">
            <p id="mushaf-tajweed-rules-intro" className="mushaf-settings-intro">
              Tajweed is the set of rules for pronouncing the Quran correctly. Each colour on the page marks one rule — tap a rule to learn it.
            </p>
            <Accordion.Root type="multiple" className="mushaf-tajweed-list">
              {rules.map((rule) => {
                const swatch = paper === 'dark' && rule.darkColor ? rule.darkColor : rule.color;
                return (
                  <Accordion.Item key={rule.id} value={rule.id} className="mushaf-tajweed-item" style={{ '--tj-swatch': swatch } as React.CSSProperties}>
                    <Accordion.Header asChild>
                      <h3>
                        <Accordion.Trigger className="mushaf-tajweed-trigger">
                          <span className="mushaf-tajweed-dot" aria-hidden="true" />
                          <span className="flex-1 min-w-0 text-left">
                            <span className="block text-[17px] leading-6">{rule.title}</span>
                            <span className="mushaf-settings-muted block text-sm leading-5">{rule.subtitle}</span>
                          </span>
                          <ChevronDown className="mushaf-tajweed-chevron w-5 h-5 shrink-0" />
                        </Accordion.Trigger>
                      </h3>
                    </Accordion.Header>
                    <Accordion.Content className="mushaf-tajweed-body">
                      <p>The {rule.colorName} colour {rule.lead}</p>
                      {rule.points?.map((point, i) => (
                        <div key={i} className="mt-3">
                          <p>{point.text}</p>
                          {point.examples?.map((ex) => (
                            <p key={ex.ar} className="mt-1">
                              <span className="mushaf-tajweed-arabic font-dua" lang="ar" dir="rtl">{ex.ar}</span>
                              {ex.note && <span className="mushaf-settings-muted block text-sm">{ex.note}</span>}
                            </p>
                          ))}
                        </div>
                      ))}
                    </Accordion.Content>
                  </Accordion.Item>
                );
              })}
            </Accordion.Root>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
