import React from 'react';
import { cn } from '@/lib/utils';

export type FrameVariant = 'none' | 'ornate' | 'flourish' | 'banner';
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
  const stored = localStorage.getItem(FRAME_KEY) as FrameVariant;
  if (stored && allFrameVariants.includes(stored)) return stored;
  return 'none';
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

function fc(hsl: string, opacity?: number) {
  return opacity !== undefined ? `hsl(${hsl} / ${opacity})` : `hsl(${hsl})`;
}

type FrameSubProps = { children: React.ReactNode; className?: string; hsl: string };

const NoneFrame: React.FC<FrameSubProps> = ({ children, className }) => (
  <div className={cn("relative flex items-center justify-center py-4 px-8", className)}>
    <div className="relative z-10">{children}</div>
  </div>
);

/** Ornate — thick double border with elaborate floral scroll corners (ref image 1) */
const OrnateFrame: React.FC<FrameSubProps> = ({ children, className, hsl }) => {
  const main = fc(hsl);
  const dim = fc(hsl, 0.5);
  const bg = fc(hsl, 0.06);
  // Corner ornament SVG path — elaborate floral scroll
  const corner = (
    <svg viewBox="0 0 80 80" fill="none" className="w-10 h-10">
      {/* Main scroll */}
      <path d="M4 4 C4 20 8 28 16 32 C24 36 28 32 28 24 C28 18 24 14 20 16 C16 18 16 22 20 24" stroke={main} strokeWidth="2" fill="none"/>
      {/* Secondary scroll */}
      <path d="M4 4 C12 4 20 8 24 16 C28 24 24 28 18 26 C14 24 12 20 16 18" stroke={main} strokeWidth="1.5" fill="none"/>
      {/* Leaf shapes */}
      <path d="M8 8 Q16 4 20 10 Q16 14 8 8Z" fill={main} opacity="0.25"/>
      <path d="M8 8 Q4 16 10 20 Q14 16 8 8Z" fill={main} opacity="0.25"/>
      {/* Small dots */}
      <circle cx="28" cy="8" r="2" fill={main} opacity="0.5"/>
      <circle cx="8" cy="28" r="2" fill={main} opacity="0.5"/>
      <circle cx="36" cy="12" r="1.5" fill={main} opacity="0.4"/>
      <circle cx="12" cy="36" r="1.5" fill={main} opacity="0.4"/>
      {/* Tendril */}
      <path d="M32 4 Q36 8 34 14 Q32 18 28 16" stroke={main} strokeWidth="1" fill="none" opacity="0.5"/>
      <path d="M4 32 Q8 36 14 34 Q18 32 16 28" stroke={main} strokeWidth="1" fill="none" opacity="0.5"/>
      {/* Inner leaf detail */}
      <path d="M14 14 Q18 10 22 14 Q18 18 14 14Z" fill={main} opacity="0.15"/>
    </svg>
  );

  return (
    <div className={cn("relative flex items-center justify-center py-6 px-12", className)}>
      {/* Outer border */}
      <div className="absolute inset-0 rounded-lg border-[2.5px]" style={{ borderColor: main }} />
      {/* Inner border */}
      <div className="absolute inset-[5px] rounded-md border-[1.5px]" style={{ borderColor: dim }} />
      {/* Background fill */}
      <div className="absolute inset-[6px] rounded-md" style={{ backgroundColor: bg }} />
      {/* Decorative lines between borders */}
      <div className="absolute top-[3px] left-[20%] right-[20%] h-[1px]" style={{ backgroundColor: dim }} />
      <div className="absolute bottom-[3px] left-[20%] right-[20%] h-[1px]" style={{ backgroundColor: dim }} />
      {/* Corner ornaments */}
      <div className="absolute top-[-6px] left-[-6px]">{corner}</div>
      <div className="absolute top-[-6px] right-[-6px] scale-x-[-1]">{corner}</div>
      <div className="absolute bottom-[-6px] left-[-6px] scale-y-[-1]">{corner}</div>
      <div className="absolute bottom-[-6px] right-[-6px] scale-[-1]">{corner}</div>
      {/* Side accents */}
      {['top-1/2 left-[-3px] -translate-y-1/2', 'top-1/2 right-[-3px] -translate-y-1/2'].map((pos, i) => (
        <svg key={i} className={`absolute ${pos} w-[6px] h-4`} viewBox="0 0 12 32">
          <path d="M6 0 Q12 8 6 16 Q0 24 6 32" stroke={main} strokeWidth="1.5" fill="none"/>
        </svg>
      ))}
      <div className="relative z-10">{children}</div>
    </div>
  );
};

/** Flourish — horizontal lines with elaborate flourish ornaments at corners (ref image 2) */
const FlourishFrame: React.FC<FrameSubProps> = ({ children, className, hsl }) => {
  const main = fc(hsl);
  const dim = fc(hsl, 0.4);
  // Flourish corner ornament — elaborate swirl with dots
  const flourish = (
    <svg viewBox="0 0 100 100" fill="none" className="w-12 h-12">
      {/* Main spiral */}
      <path d="M50 50 C50 36 44 28 36 24 C28 20 20 24 20 32 C20 38 24 42 30 40 C34 38 36 34 32 30" stroke={main} strokeWidth="2" fill="none"/>
      {/* Counter spiral */}
      <path d="M50 50 C36 50 28 44 24 36 C20 28 24 20 32 20 C38 20 42 24 40 30 C38 34 34 36 30 32" stroke={main} strokeWidth="2" fill="none"/>
      {/* Leaf extensions */}
      <path d="M20 32 Q12 28 8 20 Q12 16 18 22" stroke={main} strokeWidth="1.5" fill="none"/>
      <path d="M32 20 Q28 12 20 8 Q16 12 22 18" stroke={main} strokeWidth="1.5" fill="none"/>
      {/* Small leaves */}
      <path d="M10 18 Q14 12 18 16 Q14 20 10 18Z" fill={main} opacity="0.3"/>
      <path d="M18 10 Q12 14 16 18 Q20 14 18 10Z" fill={main} opacity="0.3"/>
      {/* Dots cluster */}
      <circle cx="6" cy="14" r="2.5" fill={main} opacity="0.6"/>
      <circle cx="14" cy="6" r="2.5" fill={main} opacity="0.6"/>
      <circle cx="4" cy="8" r="1.5" fill={main} opacity="0.4"/>
      <circle cx="8" cy="4" r="1.5" fill={main} opacity="0.4"/>
      <circle cx="10" cy="10" r="1" fill={main} opacity="0.5"/>
      {/* Tendril curls */}
      <path d="M8 20 Q4 24 6 28 Q8 26 8 22" stroke={main} strokeWidth="1" fill="none" opacity="0.5"/>
      <path d="M20 8 Q24 4 28 6 Q26 8 22 8" stroke={main} strokeWidth="1" fill="none" opacity="0.5"/>
    </svg>
  );

  return (
    <div className={cn("relative flex items-center justify-center py-5 px-14", className)}>
      {/* Top lines */}
      <div className="absolute top-[8px] left-[48px] right-[48px] h-[1.5px]" style={{ backgroundColor: main }} />
      <div className="absolute top-[12px] left-[48px] right-[48px] h-[0.75px]" style={{ backgroundColor: dim }} />
      {/* Bottom lines */}
      <div className="absolute bottom-[8px] left-[48px] right-[48px] h-[1.5px]" style={{ backgroundColor: main }} />
      <div className="absolute bottom-[12px] left-[48px] right-[48px] h-[0.75px]" style={{ backgroundColor: dim }} />
      {/* Corner flourishes */}
      <div className="absolute top-[-8px] left-[-8px]">{flourish}</div>
      <div className="absolute top-[-8px] right-[-8px] scale-x-[-1]">{flourish}</div>
      <div className="absolute bottom-[-8px] left-[-8px] scale-y-[-1]">{flourish}</div>
      <div className="absolute bottom-[-8px] right-[-8px] scale-[-1]">{flourish}</div>
      <div className="relative z-10">{children}</div>
    </div>
  );
};

/** Banner — pointed arrow ends with ornate corner pieces and double borders (ref image 3) */
const BannerFrame: React.FC<FrameSubProps> = ({ children, className, hsl }) => {
  const main = fc(hsl);
  const dim = fc(hsl, 0.4);
  const bg = fc(hsl, 0.05);

  return (
    <div className={cn("relative flex items-center justify-center py-5 px-14", className)}>
      {/* Main banner shape with pointed ends */}
      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 400 80" preserveAspectRatio="none" fill="none">
        {/* Outer shape — pointed ends */}
        <path d="M20 4 L380 4 L396 20 L396 24 L392 40 L396 56 L396 60 L380 76 L20 76 L4 60 L4 56 L8 40 L4 24 L4 20 Z" 
          stroke={main} strokeWidth="2" fill={bg}/>
        {/* Inner shape */}
        <path d="M24 10 L376 10 L390 22 L390 26 L386 40 L390 54 L390 58 L376 70 L24 70 L10 58 L10 54 L14 40 L10 26 L10 22 Z" 
          stroke={dim} strokeWidth="1" fill="none"/>
        {/* Horizontal accent lines */}
        <line x1="40" y1="16" x2="360" y2="16" stroke={dim} strokeWidth="0.5"/>
        <line x1="40" y1="64" x2="360" y2="64" stroke={dim} strokeWidth="0.5"/>
      </svg>
      {/* Corner ornaments */}
      {[
        'top-[-4px] left-[-2px]',
        'top-[-4px] right-[-2px] scale-x-[-1]',
        'bottom-[-4px] left-[-2px] scale-y-[-1]',
        'bottom-[-4px] right-[-2px] scale-[-1]',
      ].map((pos, i) => (
        <svg key={i} className={`absolute ${pos} w-8 h-8`} viewBox="0 0 60 60" fill="none">
          {/* Ornate corner scroll */}
          <path d="M8 8 C8 16 12 24 20 28 C28 32 32 28 30 22 C28 18 24 16 22 18" stroke={main} strokeWidth="1.5" fill="none"/>
          <path d="M8 8 C16 8 24 12 28 20 C32 28 28 32 22 30 C18 28 16 24 18 22" stroke={main} strokeWidth="1.5" fill="none"/>
          <path d="M12 12 Q18 8 22 14 Q18 18 12 12Z" fill={main} opacity="0.2"/>
          <circle cx="8" cy="8" r="2" fill={main} opacity="0.6"/>
          <circle cx="30" cy="10" r="1.5" fill={main} opacity="0.35"/>
          <circle cx="10" cy="30" r="1.5" fill={main} opacity="0.35"/>
        </svg>
      ))}
      <div className="relative z-10">{children}</div>
    </div>
  );
};

const frameComponents: Record<FrameVariant, React.FC<FrameSubProps>> = {
  none: NoneFrame,
  ornate: OrnateFrame,
  flourish: FlourishFrame,
  banner: BannerFrame,
};

export const frameLabels: Record<FrameVariant, string> = {
  none: 'None',
  ornate: 'Ornate',
  flourish: 'Flourish',
  banner: 'Banner',
};

export const allFrameVariants: FrameVariant[] = ['none', 'ornate', 'flourish', 'banner'];

const IslamicFrame: React.FC<IslamicFrameProps> = ({ children, className, variant, color }) => {
  const v = variant || getStoredFrameVariant();
  const c = color || getStoredFrameColor();
  const hsl = frameColorValues[c] || frameColorValues.gold;
  const FrameComponent = frameComponents[v] || NoneFrame;
  return <FrameComponent className={className} hsl={hsl}>{children}</FrameComponent>;
};

export default IslamicFrame;
