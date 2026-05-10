import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { getHqDownloadPref, setHqDownloadPref } from '@/data/reciters';

/**
 * Global setting that controls whether surah audio is downloaded in
 * higher resolution (everyayah.com 128–192 kbps) instead of the
 * standard ~64 kbps Quran.com files. Online streaming always uses HQ
 * regardless of this toggle.
 */
const AudioQualityToggle: React.FC = () => {
  const [hq, setHq] = useState(false);

  useEffect(() => {
    setHq(getHqDownloadPref());
  }, []);

  const handle = (v: boolean) => {
    setHq(v);
    setHqDownloadPref(v);
  };

  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
          <Sparkles className="w-5 h-5 text-primary" />
        </div>
        <div>
          <p className="font-medium">High-Quality Downloads</p>
          <p className="text-sm text-muted-foreground">
            Save audio at 128–192 kbps (~2× size)
          </p>
        </div>
      </div>
      <Switch checked={hq} onCheckedChange={handle} />
    </div>
  );
};

export default AudioQualityToggle;
