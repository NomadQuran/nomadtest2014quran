import React, { useState } from 'react';
import { Frame } from 'lucide-react';
import IslamicFrame, { FrameVariant, allFrameVariants, frameLabels, getStoredFrameVariant, setStoredFrameVariant } from '@/components/ui/IslamicFrame';
import { cn } from '@/lib/utils';

const FrameSelector: React.FC = () => {
  const [selected, setSelected] = useState<FrameVariant>(getStoredFrameVariant());

  const handleSelect = (v: FrameVariant) => {
    setSelected(v);
    setStoredFrameVariant(v);
    // Trigger re-render on Index
    window.dispatchEvent(new Event('frame-changed'));
  };

  return (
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
                ? "border-gold bg-gold/10"
                : "border-border hover:border-gold/40"
            )}
          >
            <IslamicFrame variant={v} className="px-4 py-2">
              <span className="text-xs font-medium text-foreground">{frameLabels[v]}</span>
            </IslamicFrame>
          </button>
        ))}
      </div>
    </div>
  );
};

export default FrameSelector;
