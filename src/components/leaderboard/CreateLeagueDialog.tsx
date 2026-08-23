import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Plus } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useHideBottomNav } from '@/hooks/useHideBottomNav';

interface CreateLeagueDialogProps {
  onCreateLeague: (name: string, description?: string) => Promise<{ error: unknown; data: unknown }>;
}

export const CreateLeagueDialog = ({ onCreateLeague }: CreateLeagueDialogProps) => {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  useHideBottomNav(open);

  const handleCreate = async () => {
    if (!name.trim()) {
      toast({ title: 'Please enter a league name', variant: 'destructive' });
      return;
    }

    setLoading(true);
    const { error } = await onCreateLeague(name.trim(), description.trim() || undefined);
    setLoading(false);

    if (error) {
      toast({ title: 'Failed to create league', variant: 'destructive' });
    } else {
      toast({ title: 'League created successfully!' });
      setName('');
      setDescription('');
      setOpen(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2">
          <Plus className="w-4 h-4" />
          Create League
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Private League</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label htmlFor="name">League Name</Label>
            <Input
              id="name"
              placeholder="Enter league name..."
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="description">Description (optional)</Label>
            <Textarea
              id="description"
              placeholder="Describe your league..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>
          <Button onClick={handleCreate} disabled={loading} className="w-full">
            {loading ? 'Creating...' : 'Create League'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
