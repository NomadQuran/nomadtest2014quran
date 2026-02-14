import React from 'react';
import { cn } from '@/lib/utils';

export type FrameVariant = 'none' | 'classic' | 'arabesque' | 'geometric' | 'minimal' | 'royal' | 'star';
export type FrameColor = 'gold' | 'silver' | 'copper' | 'emerald' | 'sapphire' | 'ruby' | 'ivory';

interface IslamicFrameProps {
  children: React.ReactNode;
  className?: string;
  variant?: FrameVariant;
  color?: FrameColor;
}

const FRAME_KEY = 'islamic-frame-variant';
const FRAME_COLOR_KEY = 'islamic-frame-color';

export function getStoredFrameVariant(): FrameVariant {
  return (localStorage.getItem(FRAME_KEY) as FrameVariant) || 'classic';
}
export function setStoredFrameVariant(v: FrameVariant) {
  localStorage.setItem(FRAME_KEY, v);
}
export function getStoredFrameColor(): FrameColor {
  return (localStorage.getItem(FRAME_COLOR_KEY) as FrameColor) || 'gold';
}
export function setStoredFrameColor(c: FrameColor) {
  localStorage.setItem(FRAME_COLOR_KEY, c);
}

export const frameColorValues: Record<FrameColor, string> = {
  gold: '38 70% 50%',
  silver: '220 10% 70%',
  copper: '20 60% 50%',
  emerald: '160 60% 45%',
  sapphire: '217 80% 55%',
  ruby: '350 70% 50%',
  ivory: '40 30% 80%',
};

export const frameColorLabels: Record<FrameColor, string> = {
  gold: 'Gold',
  silver: 'Silver',
  copper: 'Copper',
  emerald: 'Emerald',
  sapphire: 'Sapphire',
  ruby: 'Ruby',
  ivory: 'Ivory',
};

export const allFrameColors: FrameColor[] = ['gold', 'silver', 'copper', 'emerald', 'sapphire', 'ruby', 'ivory'];

// Helper to get the HSL color string
function fc(hsl: string, opacity?: number) {
  return opacity !== undefined ? `hsl(${hsl} / ${opacity})` : `hsl(${hsl})`;
}

/** Classic */
const ClassicFrame: React.FC<{ children: React.ReactNode; className?: string; hsl: string }> = ({ children, className, hsl }) => (
  <div className={cn("relative flex items-center justify-center py-4 px-8", className)} style={{ color: fc(hsl) }}>
    <div className="absolute inset-0 rounded-2xl border-2" style={{ borderColor: fc(hsl, 0.4) }} />
    <div className="absolute inset-[5px] rounded-xl border" style={{ borderColor: fc(hsl, 0.25) }} />
    {[
      'top-[-4px] left-[-4px]', 'top-[-4px] right-[-4px]',
      'bottom-[-4px] left-[-4px]', 'bottom-[-4px] right-[-4px]'
    ].map((pos, i) => {
      const cx = i % 2 === 0 ? 8 : 24;
      const cy = i < 2 ? 8 : 24;
      const path = i === 0 ? "M4 28 L4 8 Q4 4 8 4 L28 4" : i === 1 ? "M28 28 L28 8 Q28 4 24 4 L4 4" : i === 2 ? "M4 4 L4 24 Q4 28 8 28 L28 28" : "M28 4 L28 24 Q28 28 24 28 L4 28";
      return (
        <svg key={i} className={`absolute ${pos} w-8 h-8`} viewBox="0 0 32 32" fill="none">
          <path d={path} stroke="currentColor" strokeWidth="2" fill="none" />
          <circle cx={cx} cy={cy} r="2.5" fill="currentColor" opacity="0.7" />
        </svg>
      );
    })}
    {['left-[-6px] top-1/2 -translate-y-1/2', 'right-[-6px] top-1/2 -translate-y-1/2', 'top-[-6px] left-1/2 -translate-x-1/2', 'bottom-[-6px] left-1/2 -translate-x-1/2'].map((pos, i) => (
      <svg key={i} className={`absolute ${pos} w-3 h-3`} viewBox="0 0 12 12">
        <path d="M6 0 L12 6 L6 12 L0 6 Z" fill="currentColor" opacity="0.6" />
      </svg>
    ))}
    <div className="absolute inset-[6px] rounded-xl" style={{ backgroundColor: fc(hsl, 0.04) }} />
    <div className="relative z-10">{children}</div>
  </div>
);

/** Arabesque */
const ArabesqueFrame: React.FC<{ children: React.ReactNode; className?: string; hsl: string }> = ({ children, className, hsl }) => (
  <div className={cn("relative flex items-center justify-center py-5 px-10", className)} style={{ color: fc(hsl) }}>
    <div className="absolute inset-0 rounded-2xl border" style={{ borderColor: fc(hsl, 0.3) }} />
    <svg className="absolute top-[-1px] left-1/2 -translate-x-1/2 w-24 h-6" viewBox="0 0 96 24" fill="none">
      <path d="M0 24 Q12 24 20 16 Q28 8 36 4 Q44 0 48 0 Q52 0 60 4 Q68 8 76 16 Q84 24 96 24" stroke="currentColor" strokeWidth="1.5" fill="none" />
      <circle cx="48" cy="1" r="2" fill="currentColor" opacity="0.7" />
    </svg>
    <svg className="absolute bottom-[-1px] left-1/2 -translate-x-1/2 w-24 h-6 rotate-180" viewBox="0 0 96 24" fill="none">
      <path d="M0 24 Q12 24 20 16 Q28 8 36 4 Q44 0 48 0 Q52 0 60 4 Q68 8 76 16 Q84 24 96 24" stroke="currentColor" strokeWidth="1.5" fill="none" />
      <circle cx="48" cy="1" r="2" fill="currentColor" opacity="0.7" />
    </svg>
    {['top-1 left-1', 'top-1 right-1 scale-x-[-1]', 'bottom-1 left-1 scale-y-[-1]', 'bottom-1 right-1 scale-[-1]'].map((pos, i) => (
      <svg key={i} className={`absolute ${pos} w-5 h-5`} viewBox="0 0 20 20" fill="none">
        <path d="M2 2 Q2 10 10 10 Q10 2 2 2 Z" stroke="currentColor" strokeWidth="1.2" fill="currentColor" fillOpacity="0.08" />
      </svg>
    ))}
    <div className="absolute inset-[4px] rounded-xl" style={{ backgroundColor: fc(hsl, 0.03) }} />
    <div className="relative z-10">{children}</div>
  </div>
);

/** Geometric */
const GeometricFrame: React.FC<{ children: React.ReactNode; className?: string; hsl: string }> = ({ children, className, hsl }) => (
  <div className={cn("relative flex items-center justify-center py-4 px-8", className)} style={{ color: fc(hsl) }}>
    <svg className="absolute inset-0 w-full h-full" viewBox="0 0 200 60" preserveAspectRatio="none" fill="none">
      <path d="M12 0 L188 0 L200 12 L200 48 L188 60 L12 60 L0 48 L0 12 Z" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.03" />
      <path d="M14 3 L186 3 L197 14 L197 46 L186 57 L14 57 L3 46 L3 14 Z" stroke="currentColor" strokeWidth="0.7" strokeOpacity="0.3" fill="none" />
    </svg>
    {['top-[-3px] left-[-3px]', 'top-[-3px] right-[-3px]', 'bottom-[-3px] left-[-3px]', 'bottom-[-3px] right-[-3px]'].map((pos, i) => (
      <svg key={i} className={`absolute ${pos} w-4 h-4`} viewBox="0 0 16 16">
        <rect x="3" y="3" width="10" height="10" transform="rotate(45 8 8)" stroke="currentColor" strokeWidth="1.2" fill="currentColor" fillOpacity="0.15" />
      </svg>
    ))}
    <div className="relative z-10">{children}</div>
  </div>
);

/** Minimal */
const MinimalFrame: React.FC<{ children: React.ReactNode; className?: string; hsl: string }> = ({ children, className, hsl }) => (
  <div className={cn("relative flex items-center justify-center py-4 px-8", className)} style={{ color: fc(hsl) }}>
    <div className="absolute inset-0 rounded-xl border" style={{ borderColor: fc(hsl, 0.25) }} />
    {['top-[-2px]', 'bottom-[-2px]'].map((pos, i) => (
      <div key={i} className={`absolute ${pos} left-1/2 -translate-x-1/2 flex items-center gap-2`}>
        <div className="w-6 h-[1px]" style={{ backgroundColor: fc(hsl, 0.3) }} />
        <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: fc(hsl, 0.6) }} />
        <div className="w-6 h-[1px]" style={{ backgroundColor: fc(hsl, 0.3) }} />
      </div>
    ))}
    {['left-[-2px] top-1/2 -translate-y-1/2', 'right-[-2px] top-1/2 -translate-y-1/2'].map((pos, i) => (
      <div key={i} className={`absolute ${pos}`}>
        <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: fc(hsl, 0.5) }} />
      </div>
    ))}
    <div className="relative z-10">{children}</div>
  </div>
);

/** Royal */
const RoyalFrame: React.FC<{ children: React.ReactNode; className?: string; hsl: string }> = ({ children, className, hsl }) => (
  <div className={cn("relative flex items-center justify-center py-5 px-10", className)} style={{ color: fc(hsl) }}>
    <div className="absolute inset-0 rounded-2xl border-2" style={{ borderColor: fc(hsl, 0.35) }} />
    <div className="absolute inset-[4px] rounded-xl border" style={{ borderColor: fc(hsl, 0.2) }} />
    <div className="absolute inset-[8px] rounded-lg border" style={{ borderColor: fc(hsl, 0.1) }} />
    <svg className="absolute top-[-8px] left-1/2 -translate-x-1/2 w-16 h-5" viewBox="0 0 64 20" fill="none">
      <path d="M0 20 Q8 20 16 14 Q24 8 28 4 Q30 1 32 0 Q34 1 36 4 Q40 8 48 14 Q56 20 64 20" stroke="currentColor" strokeWidth="1.5" fill="none" />
      <path d="M24 20 Q28 14 30 8 Q31 4 32 2 Q33 4 34 8 Q36 14 40 20" stroke="currentColor" strokeWidth="0.8" strokeOpacity="0.3" fill="none" />
    </svg>
    <svg className="absolute bottom-[-8px] left-1/2 -translate-x-1/2 w-16 h-5 rotate-180" viewBox="0 0 64 20" fill="none">
      <path d="M0 20 Q8 20 16 14 Q24 8 28 4 Q30 1 32 0 Q34 1 36 4 Q40 8 48 14 Q56 20 64 20" stroke="currentColor" strokeWidth="1.5" fill="none" />
    </svg>
    {['top-0 left-0', 'top-0 right-0 scale-x-[-1]', 'bottom-0 left-0 scale-y-[-1]', 'bottom-0 right-0 scale-[-1]'].map((pos, i) => (
      <svg key={i} className={`absolute ${pos} w-6 h-6`} viewBox="0 0 24 24" fill="none">
        <path d="M2 2 Q2 8 4 10 Q6 12 8 12 Q6 12 4 14 Q2 16 2 22" stroke="currentColor" strokeWidth="1" opacity="0.4" fill="none" />
        <circle cx="4" cy="4" r="1.5" fill="currentColor" opacity="0.5" />
      </svg>
    ))}
    <div className="absolute inset-[9px] rounded-lg" style={{ backgroundColor: fc(hsl, 0.03) }} />
    <div className="relative z-10">{children}</div>
  </div>
);

/** Star */
const StarFrame: React.FC<{ children: React.ReactNode; className?: string; hsl: string }> = ({ children, className, hsl }) => (
  <div className={cn("relative flex items-center justify-center py-4 px-8", className)} style={{ color: fc(hsl) }}>
    <div className="absolute inset-0 rounded-xl border" style={{ borderColor: fc(hsl, 0.3) }} />
    <div className="absolute inset-[3px] rounded-lg border" style={{ borderColor: fc(hsl, 0.15) }} />
    {[
      'top-[-5px] left-[-5px]', 'top-[-5px] right-[-5px]',
      'bottom-[-5px] left-[-5px]', 'bottom-[-5px] right-[-5px]',
      'top-[-5px] left-1/2 -translate-x-1/2', 'bottom-[-5px] left-1/2 -translate-x-1/2',
      'left-[-5px] top-1/2 -translate-y-1/2', 'right-[-5px] top-1/2 -translate-y-1/2',
    ].map((pos, i) => (
      <svg key={i} className={`absolute ${pos} w-[10px] h-[10px]`} viewBox="0 0 20 20">
        <path d="M10 0 L12 7 L20 7 L14 12 L16 20 L10 15 L4 20 L6 12 L0 7 L8 7 Z" fill="currentColor" opacity={i < 4 ? 0.7 : 0.45} />
      </svg>
    ))}
    <div className="absolute inset-[4px] rounded-lg" style={{ backgroundColor: fc(hsl, 0.03) }} />
    <div className="relative z-10">{children}</div>
  </div>
);

type FrameSubProps = { children: React.ReactNode; className?: string; hsl: string };
const NoneFrame: React.FC<FrameSubProps> = ({ children, className }) => (
  <div className={cn("relative flex items-center justify-center py-4 px-8", className)}>
    <div className="relative z-10">{children}</div>
  </div>
);

const frameComponents: Record<FrameVariant, React.FC<FrameSubProps>> = {
  none: NoneFrame,
  classic: ClassicFrame,
  arabesque: ArabesqueFrame,
  geometric: GeometricFrame,
  minimal: MinimalFrame,
  royal: RoyalFrame,
  star: StarFrame,
};

export const frameLabels: Record<FrameVariant, string> = {
  none: 'None',
  classic: 'Classic',
  arabesque: 'Arabesque',
  geometric: 'Geometric',
  minimal: 'Minimal',
  royal: 'Royal',
  star: 'Star',
};

export const allFrameVariants: FrameVariant[] = ['none', 'classic', 'arabesque', 'geometric', 'minimal', 'royal', 'star'];

const IslamicFrame: React.FC<IslamicFrameProps> = ({ children, className, variant, color }) => {
  const v = variant || getStoredFrameVariant();
  const c = color || getStoredFrameColor();
  const hsl = frameColorValues[c] || frameColorValues.gold;
  const FrameComponent = frameComponents[v] || ClassicFrame;
  return <FrameComponent className={className} hsl={hsl}>{children}</FrameComponent>;
};

export default IslamicFrame;
