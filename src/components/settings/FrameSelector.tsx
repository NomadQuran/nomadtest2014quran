import React, { useState } from 'react';
import { Frame, Palette } from 'lucide-react';
import IslamicFrame, {
  FrameVariant, allFrameVariants, frameLabels, getStoredFrameVariant, setStoredFrameVariant,
  FrameColor, allFrameColors, frameColorLabels, frameColorValues, getStoredFrameColor, setStoredFrameColor,
} from '@/components/ui/IslamicFrame';
import { cn } from '@/lib/utils';
import { useProfile } from '@/context/ProfileContext';

const FrameSelector: React.FC = () => {
  const [selected, setSelected] = useState<FrameVariant>(getStoredFrameVariant());
  const [selectedColor, setSelectedColor] = useState<FrameColor>(getStoredFrameColor());
  const { isAuthenticated, updateSettings } = useProfile();

  const handleSelect = (v: FrameVariant) => {
    setSelected(v);
    setStoredFrameVariant(v);
    window.dispatchEvent(new Event('frame-changed'));
    if (isAuthenticated) {
      updateSettings({ frame_variant: v } as any);
    }
  };

  const handleColorSelect = (c: FrameColor) => {
    setSelectedColor(c);
    setStoredFrameColor(c);
    window.dispatchEvent(new Event('frame-changed'));
    if (isAuthenticated) {
      updateSettings({ frame_color: c } as any);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-sm font-medium text-muted-foreground mb-4 flex items-center gap-2">
          <Frame className="w-4 h-4" />
          Header Frame Style
        </h3>
        <div className="grid grid-cols-2 gap-3">
          {allFrameVariants.map((v) => (
            <button
              key={v}
              onClick={() => handleSelect(v)}
              className={cn(
                "relative rounded-xl p-1 transition-all duration-200 border-2",
                selected === v
                  ? "border-primary bg-primary/10"
                  : "border-border hover:border-primary/40"
              )}
            >
              <IslamicFrame variant={v} color={selectedColor} className="px-4 py-2">
                <span className="text-xs font-medium text-foreground">{frameLabels[v]}</span>
              </IslamicFrame>
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
          <Palette className="w-4 h-4" />
          Frame Color
        </h3>
        <div className="flex flex-wrap gap-2">
          {allFrameColors.map((c) => (
            <button
              key={c}
              onClick={() => handleColorSelect(c)}
              className={cn(
                "flex flex-col items-center gap-1 rounded-xl px-3 py-2 transition-all duration-200 border-2",
                selectedColor === c
                  ? "border-primary bg-primary/10"
                  : "border-border hover:border-primary/40"
              )}
            >
              <div
                className="w-6 h-6 rounded-full border border-border/50"
                style={{ backgroundColor: `hsl(${frameColorValues[c]})` }}
              />
              <span className="text-[10px] font-medium text-foreground">{frameColorLabels[c]}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default FrameSelector;
