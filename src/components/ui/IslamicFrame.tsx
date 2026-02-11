import React from 'react';
import { cn } from '@/lib/utils';

interface IslamicFrameProps {
  children: React.ReactNode;
  className?: string;
  variant?: 'primary' | 'secondary';
}

const IslamicFrame: React.FC<IslamicFrameProps> = ({ children, className, variant = 'primary' }) => {
  return (
    <div className={cn("relative flex items-center justify-center py-4 px-8", className)}>
      {/* Outer decorative border */}
      <div className="absolute inset-0 rounded-2xl border-2 border-gold/40" />
      
      {/* Inner decorative border */}
      <div className="absolute inset-[5px] rounded-xl border border-gold/25" />

      {/* Corner ornaments - top left */}
      <svg className="absolute top-[-4px] left-[-4px] w-8 h-8 text-gold" viewBox="0 0 32 32" fill="none">
        <path d="M4 28 L4 8 Q4 4 8 4 L28 4" stroke="currentColor" strokeWidth="2" fill="none" />
        <circle cx="8" cy="8" r="2.5" fill="currentColor" opacity="0.7" />
        <path d="M4 16 L4 8 Q4 4 8 4 L16 4" stroke="currentColor" strokeWidth="1" opacity="0.4" />
      </svg>
      
      {/* Corner ornaments - top right */}
      <svg className="absolute top-[-4px] right-[-4px] w-8 h-8 text-gold" viewBox="0 0 32 32" fill="none">
        <path d="M28 28 L28 8 Q28 4 24 4 L4 4" stroke="currentColor" strokeWidth="2" fill="none" />
        <circle cx="24" cy="8" r="2.5" fill="currentColor" opacity="0.7" />
        <path d="M28 16 L28 8 Q28 4 24 4 L16 4" stroke="currentColor" strokeWidth="1" opacity="0.4" />
      </svg>
      
      {/* Corner ornaments - bottom left */}
      <svg className="absolute bottom-[-4px] left-[-4px] w-8 h-8 text-gold" viewBox="0 0 32 32" fill="none">
        <path d="M4 4 L4 24 Q4 28 8 28 L28 28" stroke="currentColor" strokeWidth="2" fill="none" />
        <circle cx="8" cy="24" r="2.5" fill="currentColor" opacity="0.7" />
        <path d="M4 16 L4 24 Q4 28 8 28 L16 28" stroke="currentColor" strokeWidth="1" opacity="0.4" />
      </svg>
      
      {/* Corner ornaments - bottom right */}
      <svg className="absolute bottom-[-4px] right-[-4px] w-8 h-8 text-gold" viewBox="0 0 32 32" fill="none">
        <path d="M28 4 L28 24 Q28 28 24 28 L4 28" stroke="currentColor" strokeWidth="2" fill="none" />
        <circle cx="24" cy="24" r="2.5" fill="currentColor" opacity="0.7" />
        <path d="M28 16 L28 24 Q28 28 24 28 L16 28" stroke="currentColor" strokeWidth="1" opacity="0.4" />
      </svg>

      {/* Side diamond ornaments */}
      <svg className="absolute left-[-6px] top-1/2 -translate-y-1/2 w-3 h-3 text-gold" viewBox="0 0 12 12">
        <path d="M6 0 L12 6 L6 12 L0 6 Z" fill="currentColor" opacity="0.6" />
      </svg>
      <svg className="absolute right-[-6px] top-1/2 -translate-y-1/2 w-3 h-3 text-gold" viewBox="0 0 12 12">
        <path d="M6 0 L12 6 L6 12 L0 6 Z" fill="currentColor" opacity="0.6" />
      </svg>

      {/* Top & bottom center ornaments */}
      <svg className="absolute top-[-6px] left-1/2 -translate-x-1/2 w-3 h-3 text-gold" viewBox="0 0 12 12">
        <path d="M6 0 L12 6 L6 12 L0 6 Z" fill="currentColor" opacity="0.6" />
      </svg>
      <svg className="absolute bottom-[-6px] left-1/2 -translate-x-1/2 w-3 h-3 text-gold" viewBox="0 0 12 12">
        <path d="M6 0 L12 6 L6 12 L0 6 Z" fill="currentColor" opacity="0.6" />
      </svg>

      {/* Inner glow background */}
      <div className="absolute inset-[6px] rounded-xl bg-gold/[0.04]" />

      {/* Content */}
      <div className="relative z-10">
        {children}
      </div>
    </div>
  );
};

export default IslamicFrame;
