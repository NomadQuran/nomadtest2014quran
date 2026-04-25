/**
 * Dialog for an admin/leader to start a new Halaqa.
 * Picks the starting surah; reciter defaults to the leader's current selection.
 */
import React, { useState } from 'react';
import { Radio } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { surahList } from '@/data/surahs';
import { startHalaqa } from '@/hooks/useHalaqa';
import { useQuran } from '@/context/QuranContext';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';

interface StartHalaqaDialogProps {
  leagueId: string;
  leaderId: string;
  buttonClassName?: string;
}

export const StartHalaqaDialog: React.FC<StartHalaqaDialogProps> = ({
  leagueId,
  leaderId,
  buttonClassName,
}) => {
  const { selectedReciter } = useQuran();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [surahNumber, setSurahNumber] = useState<number>(1);
  const [filter, setFilter] = useState('');
  const [starting, setStarting] = useState(false);

  const filtered = surahList.filter((s) => {
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    return (
      s.englishName.toLowerCase().includes(q) ||
      s.englishNameTranslation.toLowerCase().includes(q) ||
      String(s.number) === q
    );
  });

  const handleStart = async () => {
    setStarting(true);
    const { sessionId, error } = await startHalaqa({
      leagueId,
      leaderId,
      surahNumber,
      reciterId: selectedReciter.id,
    });
    setStarting(false);
    if (error || !sessionId) {
      toast.error('Could not start Halaqa');
      return;
    }
    setOpen(false);
    toast.success('Halaqa started — members can join now');
    navigate(`/halaqa/${sessionId}`);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className={cn('h-7 gap-1 text-xs', buttonClassName)}>
          <Radio className="w-3 h-3" />
          Start Halaqa
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-destructive" />
            Start a Halaqa
          </DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground">
          Members of this league will be notified and can join. You'll control the surah, ayah,
          and audio for everyone.
        </p>

        <Input
          placeholder="Search surah…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />

        <ScrollArea className="h-72 border border-border rounded-lg">
          <div className="space-y-1 p-2">
            {filtered.map((s) => (
              <button
                key={s.number}
                onClick={() => setSurahNumber(s.number)}
                className={cn(
                  'w-full flex items-center gap-3 p-2 rounded-md text-left hover:bg-accent transition-colors',
                  s.number === surahNumber && 'bg-primary/10 ring-1 ring-primary/40'
                )}
              >
                <span className="w-7 text-center text-xs font-bold text-muted-foreground">
                  {s.number}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{s.englishName}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {s.englishNameTranslation}
                  </p>
                </div>
                <span className="text-[10px] text-muted-foreground">{s.numberOfAyahs} ayahs</span>
              </button>
            ))}
          </div>
        </ScrollArea>

        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={handleStart} disabled={starting}>
            {starting ? 'Starting…' : 'Start Halaqa'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
