import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import { Label } from '@/components/ui/label';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

export interface HSLColor {
  h: number;
  s: number;
  l: number;
}

export const parseHSL = (hslString: string): HSLColor => {
  const parts = hslString.split(' ');
  return {
    h: parseInt(parts[0]) || 0,
    s: parseInt(parts[1]) || 0,
    l: parseInt(parts[2]) || 50,
  };
};

export const hslToString = (hsl: HSLColor): string => {
  return `${hsl.h} ${hsl.s}% ${hsl.l}%`;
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

  const updateHue = (newHue: number[]) => {
    onChange(hslToString({ ...hsl, h: newHue[0] }));
  };

  const updateSaturation = (newSat: number[]) => {
    onChange(hslToString({ ...hsl, s: newSat[0] }));
  };

  const updateLightness = (newLight: number[]) => {
    onChange(hslToString({ ...hsl, l: newLight[0] }));
  };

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

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger asChild>
        <button className="w-full flex items-center justify-between p-3 rounded-xl border border-border hover:border-primary/50 transition-all bg-card">
          <div className="flex items-center gap-3">
            <div 
              className="w-8 h-8 rounded-lg border-2 border-border shadow-sm"
              style={{ backgroundColor: `hsl(${value})` }}
            />
            <div className="text-left">
              <div className="flex items-center gap-2">
                {icon}
                <span className="font-medium text-xs">{label}</span>
              </div>
              <span className="text-[10px] text-muted-foreground">
                H:{hsl.h}° S:{hsl.s}% L:{hsl.l}%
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
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
};

export default HSLColorPicker;
