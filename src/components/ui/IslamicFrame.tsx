import React from 'react';
import { cn } from '@/lib/utils';

export type FrameVariant = 'none';
export type FrameColor = 'gold' | 'silver' | 'copper' | 'emerald' | 'sapphire' | 'ruby' | 'ivory';

interface IslamicFrameProps {
  children: React.ReactNode;
  className?: string | undefined;
  variant?: FrameVariant | undefined;
  color?: FrameColor | undefined;
}

const FRAME_KEY = 'islamic-frame-variant';
const FRAME_COLOR_KEY = 'islamic-frame-color';

export function getStoredFrameVariant(): FrameVariant {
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
export const allFrameVariants: FrameVariant[] = ['none'];

export const frameLabels: Record<FrameVariant, string> = {
  none: 'None',
};

const IslamicFrame: React.FC<IslamicFrameProps> = ({ children, className }) => (
  <div className={cn("relative flex items-center justify-center py-4 px-8", className)}>
    <div className="relative z-10">{children}</div>
  </div>
);

export default IslamicFrame;
