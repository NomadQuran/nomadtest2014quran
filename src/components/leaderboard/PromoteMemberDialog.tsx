import { useState } from 'react';
import { resolveAvatarUrl } from '@/lib/avatarPresets';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Shield, ShieldCheck, UserMinus } from 'lucide-react';
import { LeagueMemberWithProfile } from '@/hooks/useLeagues';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

interface PromoteMemberDialogProps {
  members: LeagueMemberWithProfile[];
  currentUserId: string;
  onUpdate: () => void;
}

export const PromoteMemberDialog = ({ members, currentUserId, onUpdate }: PromoteMemberDialogProps) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);
  const { toast } = useToast();

  const toggleRole = async (memberId: string, currentRole: string) => {
    const newRole = currentRole === 'leader' ? 'member' : 'leader';
    setLoading(memberId);
    
    const { error } = await supabase
      .from('league_members')
      .update({ role: newRole })
      .eq('id', memberId);

    setLoading(null);

    if (error) {
      toast({ title: 'Failed to update role', variant: 'destructive' });
    } else {
      toast({ title: `Member ${newRole === 'leader' ? 'promoted to leader' : 'demoted to member'}` });
      onUpdate();
    }
  };

  const removeMember = async (memberId: string, username: string | null) => {
    setLoading(memberId);
    
    const { error } = await supabase
      .from('league_members')
      .delete()
      .eq('id', memberId);

    setLoading(null);

    if (error) {
      toast({ title: 'Failed to remove member', variant: 'destructive' });
    } else {
      toast({ title: `${username || 'Member'} removed from league` });
      onUpdate();
    }
  };

  const nonAdminMembers = members.filter(m => m.user_id !== currentUserId && m.role !== 'admin');

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost" className="gap-1 h-7 px-2 text-xs">
          <Shield className="w-3 h-3" />
          Manage
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Manage Members</DialogTitle>
        </DialogHeader>
        <div className="space-y-2 pt-2">
          {nonAdminMembers.length === 0 ? (
            <p className="text-center text-muted-foreground py-4 text-sm">No members to manage</p>
          ) : (
            nonAdminMembers.map(member => (
              <div key={member.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50">
                <Avatar className="w-8 h-8">
                  <AvatarImage src={resolveAvatarUrl(member.profile?.avatar_url)} />
                  <AvatarFallback>
                    {member.profile?.username?.[0]?.toUpperCase() || '?'}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <span className="text-sm truncate block">
                    {member.profile?.username || 'Anonymous'}
                  </span>
                  <Badge variant="secondary" className="text-[10px] h-4">
                    {member.role}
                  </Badge>
                </div>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant={(member.role as string) === 'leader' ? 'secondary' : 'outline'}
                    className="gap-1 h-7 text-xs"
                    disabled={loading === member.id}
                    onClick={() => toggleRole(member.id, member.role)}
                  >
                    <ShieldCheck className="w-3 h-3" />
                    {(member.role as string) === 'leader' ? 'Demote' : 'Promote'}
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        size="sm"
                        variant="destructive"
                        className="gap-1 h-7 text-xs"
                        disabled={loading === member.id}
                      >
                        <UserMinus className="w-3 h-3" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Remove Member?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Remove {member.profile?.username || 'this member'} from the league? They can rejoin with the invite code.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => removeMember(member.id, member.profile?.username || null)}>
                          Remove
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
