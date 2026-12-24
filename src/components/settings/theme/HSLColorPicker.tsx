import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import { Label } from '@/components/ui/label';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

export interface HSLColor {
  h: number;
  s: number;
  l: number;
  a: number; // 0..1
}

/**
 * Accepts:
 *   "H S% L%"
 *   "H S% L% / A"      (A as 0..1)
 *   "H S% L% / A%"     (A as 0..100)
 */
export const parseHSL = (hslString: string): HSLColor => {
  if (!hslString) return { h: 0, s: 0, l: 50, a: 1 };
  const [colorPart, alphaPart] = hslString.split('/').map((s) => s.trim());
  const parts = colorPart!.split(/\s+/);
  let a = 1;
  if (alphaPart) {
    if (alphaPart.endsWith('%')) {
      a = (parseFloat(alphaPart) || 0) / 100;
    } else {
      a = parseFloat(alphaPart);
      if (Number.isNaN(a)) a = 1;
    }
  }
  return {
    h: parseInt(parts[0]!) || 0,
    s: parseInt(parts[1]!) || 0,
    l: parseInt(parts[2]!) || 50,
    a: Math.max(0, Math.min(1, a)),
  };
};

export const hslToString = (hsl: HSLColor): string => {
  const base = `${hsl.h} ${hsl.s}% ${hsl.l}%`;
  // Keep backward-compatible format when fully opaque.
  if (hsl.a >= 1) return base;
  return `${base} / ${Math.round(hsl.a * 100) / 100}`;
};

interface HSLColorPickerProps {
  label: string;
  icon: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
}

const HSLColorPicker: React.FC<HSLColorPickerProps> = ({ label, icon, value, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const hsl = parseHSL(value);

  const updateHue = (n: number[]) => onChange(hslToString({ ...hsl, h: n[0]! }));
  const updateSaturation = (n: number[]) => onChange(hslToString({ ...hsl, s: n[0]! }));
  const updateLightness = (n: number[]) => onChange(hslToString({ ...hsl, l: n[0]! }));
  const updateAlpha = (n: number[]) => onChange(hslToString({ ...hsl, a: n[0]! / 100 }));

  const hueGradient = `linear-gradient(to right, 
    hsl(0, ${hsl.s}%, ${hsl.l}%), 
    hsl(60, ${hsl.s}%, ${hsl.l}%), 
    hsl(120, ${hsl.s}%, ${hsl.l}%), 
    hsl(180, ${hsl.s}%, ${hsl.l}%), 
    hsl(240, ${hsl.s}%, ${hsl.l}%), 
    hsl(300, ${hsl.s}%, ${hsl.l}%), 
    hsl(360, ${hsl.s}%, ${hsl.l}%)
  )`;

  const satGradient = `linear-gradient(to right, 
    hsl(${hsl.h}, 0%, ${hsl.l}%), 
    hsl(${hsl.h}, 100%, ${hsl.l}%)
  )`;

  const lightGradient = `linear-gradient(to right, 
    hsl(${hsl.h}, ${hsl.s}%, 0%), 
    hsl(${hsl.h}, ${hsl.s}%, 50%), 
    hsl(${hsl.h}, ${hsl.s}%, 100%)
  )`;

  const alphaGradient = `linear-gradient(to right,
    hsla(${hsl.h}, ${hsl.s}%, ${hsl.l}%, 0),
    hsla(${hsl.h}, ${hsl.s}%, ${hsl.l}%, 1)
  )`;

  const checkerboard =
    'conic-gradient(#ccc 0 25%, #fff 0 50%, #ccc 0 75%, #fff 0) 0 0/8px 8px';

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger asChild>
        <button className="w-full flex items-center justify-between p-3 rounded-xl border border-border hover:border-primary/50 transition-all bg-card">
          <div className="flex items-center gap-3">
            <div
              className="w-8 h-8 rounded-lg border-2 border-border shadow-xs"
              style={{ background: checkerboard }}
            >
              <div
                className="w-full h-full rounded-md"
                style={{ backgroundColor: `hsl(${hslToString(hsl)})` }}
              />
            </div>
            <div className="text-left">
              <div className="flex items-center gap-2">
                {icon}
                <span className="font-medium text-xs">{label}</span>
              </div>
              <span className="text-[10px] text-muted-foreground">
                H:{hsl.h}° S:{hsl.s}% L:{hsl.l}% A:{Math.round(hsl.a * 100)}%
              </span>
            </div>
          </div>
          {isOpen ? (
            <ChevronUp className="w-4 h-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="w-4 h-4 text-muted-foreground" />
          )}
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="mt-2 p-3 rounded-xl border border-border bg-muted/30 space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-[10px] text-muted-foreground">Hue</Label>
              <span className="text-[10px] font-mono bg-muted px-1.5 py-0.5 rounded">{hsl.h}°</span>
            </div>
            <div className="relative">
              <div
                className="absolute inset-0 rounded-full h-2 top-1/2 -translate-y-1/2"
                style={{ background: hueGradient }}
              />
              <Slider
                value={[hsl.h]}
                onValueChange={updateHue}
                min={0}
                max={360}
                step={1}
                className="relative [&>span:first-child]:bg-transparent [&>span:first-child>span]:bg-transparent"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-[10px] text-muted-foreground">Saturation</Label>
              <span className="text-[10px] font-mono bg-muted px-1.5 py-0.5 rounded">{hsl.s}%</span>
            </div>
            <div className="relative">
              <div
                className="absolute inset-0 rounded-full h-2 top-1/2 -translate-y-1/2"
                style={{ background: satGradient }}
              />
              <Slider
                value={[hsl.s]}
                onValueChange={updateSaturation}
                min={0}
                max={100}
                step={1}
                className="relative [&>span:first-child]:bg-transparent [&>span:first-child>span]:bg-transparent"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-[10px] text-muted-foreground">Lightness</Label>
              <span className="text-[10px] font-mono bg-muted px-1.5 py-0.5 rounded">{hsl.l}%</span>
            </div>
            <div className="relative">
              <div
                className="absolute inset-0 rounded-full h-2 top-1/2 -translate-y-1/2"
                style={{ background: lightGradient }}
              />
              <Slider
                value={[hsl.l]}
                onValueChange={updateLightness}
                min={0}
                max={100}
                step={1}
                className="relative [&>span:first-child]:bg-transparent [&>span:first-child>span]:bg-transparent"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-[10px] text-muted-foreground">Opacity</Label>
              <span className="text-[10px] font-mono bg-muted px-1.5 py-0.5 rounded">
                {Math.round(hsl.a * 100)}%
              </span>
            </div>
            <div className="relative">
              <div
                className="absolute inset-0 rounded-full h-2 top-1/2 -translate-y-1/2 overflow-hidden"
                style={{ background: 'linear-gradient(to right, #000 0%, #fff 100%)' }}
              />
              <div
                className="absolute inset-0 rounded-full h-2 top-1/2 -translate-y-1/2"
                style={{ background: alphaGradient }}
              />

              <Slider
                value={[Math.round(hsl.a * 100)]}
                onValueChange={updateAlpha}
                min={0}
                max={100}
                step={1}
                className="relative [&>span:first-child]:bg-transparent [&>span:first-child>span]:bg-transparent"
              />
            </div>
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
};

export default HSLColorPicker;
