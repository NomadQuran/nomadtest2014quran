import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { UserPlus } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useHideBottomNav } from '@/hooks/useHideBottomNav';

interface JoinLeagueDialogProps {
  onJoinLeague: (inviteCode: string) => Promise<{ error: unknown }>;
}

export const JoinLeagueDialog = ({ onJoinLeague }: JoinLeagueDialogProps) => {
  const [open, setOpen] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  useHideBottomNav(open);

  const handleJoin = async () => {
    if (!inviteCode.trim()) {
      toast({ title: 'Please enter an invite code', variant: 'destructive' });
      return;
    }

    setLoading(true);
    const { error } = await onJoinLeague(inviteCode.trim());
    setLoading(false);

    if (error) {
      toast({ 
        title: error instanceof Error ? error.message : 'Failed to join league', 
        variant: 'destructive' 
      });
    } else {
      toast({ title: 'Joined league successfully!' });
      setInviteCode('');
      setOpen(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="gap-2">
          <UserPlus className="w-4 h-4" />
          Join
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Join a League</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-4">
          <div className="space-y-2">
            <Label htmlFor="code">Invite Code</Label>
            <Input
              id="code"
              placeholder="Enter invite code..."
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
            />
          </div>
          <Button onClick={handleJoin} disabled={loading} className="w-full">
            {loading ? 'Joining...' : 'Join League'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
