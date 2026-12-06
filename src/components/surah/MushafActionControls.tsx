import { useEffect, useRef, useState } from 'react';
import { BookOpen, EyeOff, Mic, Play, X, Brain } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { triggerHaptic } from '@/hooks/useHapticFeedback';

type Mode = 'listen' | 'recite' | 'test';
const choices = [
  { mode: 'listen' as const, label: 'Listen', Icon: Play },
  { mode: 'recite' as const, label: 'Recite', Icon: Mic },
  { mode: 'test' as const, label: 'Test', Icon: Brain },
];

interface Props {
  onListen: () => void;
  onExit: () => void;
  onUnavailable: (label: string) => void;
  onExpandedChange: (expanded: boolean) => void;
}

/** The dial stays mounted for reversible opening/closing transitions. */
export default function MushafActionControls({ onListen, onExit, onUnavailable, onExpandedChange }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [mode, setMode] = useState<Mode>('recite');
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const fired = useRef(false);
  const start = useRef<{ x: number; y: number }>();
  const fab = useRef<HTMLButtonElement>(null);
  const clear = () => { clearTimeout(timer.current); timer.current = undefined; };
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => { onExpandedChange(expanded); }, [expanded, onExpandedChange]);
  useEffect(() => {
    if (!expanded) return;
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setExpanded(false); fab.current?.focus(); } };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [expanded]);
  const Icon = choices.find(choice => choice.mode === mode)?.Icon ?? Mic;

  return <>
    <div className="mushaf-action-backdrop" data-open={expanded} aria-hidden="true" onClick={() => setExpanded(false)} />
    <div className="mushaf-action-controls" data-expanded={expanded}>
      <div className="mushaf-reading-tools">
        <Button variant="ghost" className="mushaf-tarteel-pill mushaf-mistakes" onClick={() => onUnavailable('Mistakes')}>Mistakes</Button>
        <Button variant="ghost" size="icon" className="mushaf-tarteel-pill" onClick={onExit} aria-label="Switch to inline ayah view"><BookOpen /></Button>
        <Button variant="ghost" size="icon" className="mushaf-tarteel-pill" onClick={() => onUnavailable('Hide & Reveal')} aria-label="Hide ayahs to memorise"><EyeOff /></Button>
      </div>
      <div className="mushaf-action-dial" id="mushaf-action-dial" aria-label="Reading mode" role="group" aria-hidden={!expanded}>
        {choices.map(({ mode: nextMode, label, Icon: ChoiceIcon }) => <Button key={nextMode} variant="ghost" className="mushaf-dial-choice" tabIndex={expanded ? 0 : -1} aria-label={label} onClick={() => { setMode(nextMode); setExpanded(false); fab.current?.focus(); }}>
          <span className="mushaf-dial-label">{label}</span><span className="mushaf-dial-icon"><ChoiceIcon /></span>
        </Button>)}
      </div>
      <Button ref={fab} variant="ghost" className="mushaf-tarteel-fab" aria-label={expanded ? 'Close reading modes' : 'Listen, recite or test'} aria-expanded={expanded} aria-controls="mushaf-action-dial"
        onPointerDown={event => {
          if (event.button !== 0) return;
          fired.current = false; start.current = { x: event.clientX, y: event.clientY };
          clear();
          if (expanded) return;
          timer.current = setTimeout(() => { fired.current = true; triggerHaptic('medium'); setExpanded(true); }, 450);
        }}
        onPointerMove={event => { if (start.current && Math.hypot(event.clientX - start.current.x, event.clientY - start.current.y) > 14) clear(); }}
        onPointerUp={clear} onPointerCancel={clear} onPointerLeave={clear} onContextMenu={event => event.preventDefault()}
        onKeyDown={event => { if (event.key === 'ArrowUp') { event.preventDefault(); setExpanded(true); } }}
        onClick={() => {
          if (fired.current) { fired.current = false; return; }
          if (expanded) { setExpanded(false); return; }
          if (mode === 'listen') onListen(); else onUnavailable(mode === 'recite' ? 'Recite' : 'Test');
        }}>
        <span className="mushaf-fab-symbol" data-visible={!expanded}><Icon /></span>
        <span className="mushaf-fab-symbol mushaf-fab-close" data-visible={expanded}><X /></span>
      </Button>
    </div>
  </>;
}