import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Check, ChevronRight, Info } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import DigitalKhattMushafPage from '@/components/surah/DigitalKhattMushafPage';
import { mushafSvgUrl } from '@/lib/mushafSvg';
import {
  MUSHAF_EDITIONS, MUSHAF_SETTINGS_EVENT, isDigitalKhattEdition, getMushafType, setMushafType, getShowTajweed, setShowTajweed, getMushafPaper, setMushafPaper, type MushafPaper,
  getMushafSpreadMode, setMushafSpreadMode, type MushafSpreadMode,
} from '@/lib/mushafCatalog';
import MushafTajweedRules from './MushafTajweedRules';

const ignorePreviewRects = () => {};

const MushafTypeSheet: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const [type, setType] = useState(getMushafType());
  const [tajweed, setTajweed] = useState(getShowTajweed());
  const [paper, setPaper] = useState(getMushafPaper());
  const [spreadMode, setSpreadMode] = useState(getMushafSpreadMode());
  const [showRules, setShowRules] = useState(false);
  useEffect(() => {
    const r = () => { setType(getMushafType()); setTajweed(getShowTajweed()); setPaper(getMushafPaper()); setSpreadMode(getMushafSpreadMode()); };
    window.addEventListener(MUSHAF_SETTINGS_EVENT, r);
    return () => window.removeEventListener(MUSHAF_SETTINGS_EVENT, r);
  }, []);
  useEffect(() => { if (!open) setShowRules(false); }, [open]);
  if (!open) return null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Book Settings" className={cn('mushaf-paper-white', `mushaf-paper-${paper}`, 'mushaf-book-settings')} onClick={(e) => e.stopPropagation()}>
      <header className="mushaf-settings-header">
        <button onClick={onClose} className="mushaf-settings-round" aria-label="Back"><ArrowLeft className="w-5 h-5" /></button>
        <h2>Mushaf Type</h2>
      </header>
      <div className="mushaf-settings-scroll">
        <h3 className="flex items-center gap-2 text-xl">Book Settings <Info className="mushaf-settings-muted w-4 h-4" aria-hidden="true" /></h3>
        <p className="mushaf-settings-intro">Please select the Mushaf that best matches your recitation and memorization preferences.</p>
        <div className="mushaf-settings-editions">
          {MUSHAF_EDITIONS.map((ed) => {
            const selected = ed.id === type;
            return (
              <button
                key={ed.id}
                disabled={!ed.available}
                aria-pressed={selected}
                onClick={() => setMushafType(ed.id)}
                className={cn('mushaf-settings-edition', !ed.available && 'opacity-60')}
              >
                <span className="block text-center font-semibold mb-3">{ed.title}</span>
                <span className="mushaf-settings-preview">
                  {selected && <span className="mushaf-settings-check"><Check className="w-3.5 h-3.5" strokeWidth={3} /></span>}
                  {isDigitalKhattEdition(ed.id) ? (
                    <span className="mushaf-settings-vector-preview mushaf-paper-white">
                      <DigitalKhattMushafPage page={597} edition={ed.id} tajweed={tajweed} preview onLoaded={ignorePreviewRects} />
                    </span>
                  ) : ed.available ? (
                    <img src={mushafSvgUrl(597)} alt="" loading="lazy"
                      style={!tajweed ? { filter: 'grayscale(1) contrast(1.8)' } : undefined} />
                  ) : (
                    <span className="mushaf-settings-muted text-xs">Coming soon</span>
                  )}
                </span>
                <span className="mushaf-settings-muted block text-sm mt-3 leading-snug min-h-[80px]">{ed.description}</span>
                <span className="mushaf-settings-muted block text-sm mt-2"><b>{ed.lines} Lines /</b> {ed.pages} pages</span>
              </button>
            );
          })}
        </div>
        <section className="mushaf-settings-card p-4">
          <div className="font-semibold mb-1">Page Colour</div>
          <p className="mushaf-settings-muted text-xs mb-3">Colours the Mushaf page and its menus.</p>
          <div className="flex gap-4">
            {([['white', 'White', '#ffffff'], ['sepia', 'Sepia', 'hsl(40 55% 92%)'], ['dark', 'Dark', 'hsl(160 18% 8%)']] as [MushafPaper, string, string][]).map(([id, label, bg]) => (
              <button key={id} aria-pressed={paper === id} onClick={() => setMushafPaper(id)} className="mushaf-settings-swatch">
                <span style={{ background: bg }} />
                {label}
              </button>
            ))}
          </div>
        </section>
        <section className="mushaf-settings-card p-4">
          <div className="font-semibold mb-1">Page Display</div>
          <p className="mushaf-settings-muted text-xs mb-3">Automatic opens facing pages on wide tablet and computer screens. Phones always show one page, including in landscape.</p>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Page Display">
            {([['auto', 'Automatic'], ['single', 'One page'], ['double', 'Two pages']] as [MushafSpreadMode, string][]).map(([id, label]) => (
              <button key={id} role="radio" aria-checked={spreadMode === id} onClick={() => setMushafSpreadMode(id)} className="mushaf-settings-option">
                {label}
              </button>
            ))}
          </div>
        </section>
        <section className="mushaf-settings-card">
          <div className="mushaf-settings-row">
            <span className="font-dua text-2xl w-7 text-center" style={{ color: '#c0392b' }} aria-hidden="true">و</span>
            <label htmlFor="mushaf-show-tajweed" className="flex-1 text-[17px]">Show Tajweed Colors</label>
            <Switch id="mushaf-show-tajweed" className="mushaf-settings-switch" checked={tajweed} onCheckedChange={setShowTajweed} />
          </div>
          <button className="mushaf-settings-row w-full text-left" onClick={() => setShowRules(true)}>
            <Info className="w-6 h-6 shrink-0 mx-0.5" />
            <span className="flex-1 text-[17px]">Tajweed Rules</span>
            <ChevronRight className="mushaf-settings-muted w-5 h-5" />
          </button>
        </section>
      </div>
      {showRules && <MushafTajweedRules edition={type} paper={paper} onClose={() => setShowRules(false)} />}
    </div>,
    document.body,
  );
};
export default MushafTypeSheet;
