import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Swords } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { surahList } from '@/data/surahs';

interface CreateChallengeDialogProps {
  onCreateChallenge: (surahNumber: number, days: number) => Promise<{ error: unknown }>;
  hasActiveChallenge: boolean;
}

const TIME_OPTIONS = [
  { label: '3 days', value: 3 },
  { label: '5 days', value: 5 },
  { label: '7 days', value: 7 },
  { label: '14 days', value: 14 },
  { label: '30 days', value: 30 },
];

export const CreateChallengeDialog = ({ onCreateChallenge, hasActiveChallenge }: CreateChallengeDialogProps) => {
  const [open, setOpen] = useState(false);
  const [surahNumber, setSurahNumber] = useState<string>('');
  const [days, setDays] = useState<string>('7');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleCreate = async () => {
    if (!surahNumber) {
      toast({ title: 'Please select a surah', variant: 'destructive' });
      return;
    }

    setLoading(true);
    const { error } = await onCreateChallenge(parseInt(surahNumber), parseInt(days));
    setLoading(false);

    if (error) {
      toast({ title: 'Failed to create challenge', variant: 'destructive' });
    } else {
      toast({ title: 'Memorization challenge created!' });
      setSurahNumber('');
      setDays('7');
      setOpen(false);
    }
  };

  if (hasActiveChallenge) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="h-8 gap-2 text-xs">
          <Swords className="w-4 h-4" />
          New Challenge
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Memorization Challenge</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label>Surah</Label>
            <Select value={surahNumber} onValueChange={setSurahNumber}>
              <SelectTrigger>
                <SelectValue placeholder="Select a surah..." />
              </SelectTrigger>
              <SelectContent className="max-h-60">
                {surahList.map(s => (
                  <SelectItem key={s.number} value={String(s.number)}>
                    {s.number}. {s.englishName} ({s.numberOfAyahs} ayahs)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Time Limit</Label>
            <Select value={days} onValueChange={setDays}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIME_OPTIONS.map(opt => (
                  <SelectItem key={opt.value} value={String(opt.value)}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={handleCreate} disabled={loading} className="w-full">
            {loading ? 'Creating...' : 'Start Challenge'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
