import React, { useState } from 'react';
import { resolveAvatarUrl } from '@/lib/avatarPresets';
import { Search, UserPlus, UserCheck, Clock, User } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { supabase } from '@/integrations/supabase/client';
import { Profile } from '@/context/ProfileContext';
import { useFriends } from '@/hooks/useFriends';
import { toast } from 'sonner';

interface UserSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentUserId: string | undefined;
}

const UserSearchDialog: React.FC<UserSearchDialogProps> = ({
  open,
  onOpenChange,
  currentUserId,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<Profile[]>([]);
  const [searching, setSearching] = useState(false);
  const { isFriend, hasPendingSent, sendRequest, cancelRequest } = useFriends(currentUserId);

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .ilike('username', `%${searchQuery}%`)
        .neq('id', currentUserId || '')
        .limit(20);
      if (error) throw error;
      setResults((data || []) as unknown as Profile[]);
    } catch (error) {
      console.error('Error searching users:', error);
    } finally {
      setSearching(false);
    }
  };

  const handleAction = async (userId: string) => {
    if (isFriend(userId)) return;
    if (hasPendingSent(userId)) {
      await cancelRequest(userId);
      toast.info('Request cancelled');
    } else {
      await sendRequest(userId);
      toast.success('Friend request sent!');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Find Friends</DialogTitle>
        </DialogHeader>

        <div className="flex gap-2">
          <Input
            placeholder="Search by username..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          />
          <Button onClick={handleSearch} disabled={searching}>
            <Search className="w-4 h-4" />
          </Button>
        </div>

        <div className="space-y-2 max-h-80 overflow-y-auto">
          {results.length === 0 && searchQuery && !searching && (
            <p className="text-center text-muted-foreground py-4">No users found</p>
          )}

          {results.map((profile) => (
            <div
              key={profile.id}
              className="flex items-center gap-3 p-3 rounded-xl border border-border bg-card"
            >
              <Avatar className="w-10 h-10">
                <AvatarImage src={resolveAvatarUrl(profile.avatar_url)} />
                <AvatarFallback className="bg-primary/10 text-primary">
                  {profile.username?.charAt(0).toUpperCase() || <User className="w-4 h-4" />}
                </AvatarFallback>
              </Avatar>

              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{profile.username || 'Anonymous'}</p>
                <p className="text-xs text-muted-foreground">Level {profile.level}</p>
              </div>

              {isFriend(profile.id) ? (
                <Badge variant="outline" className="text-[10px]">
                  <UserCheck className="w-3 h-3 mr-1" /> Friends
                </Badge>
              ) : hasPendingSent(profile.id) ? (
                <Button size="sm" variant="outline" onClick={() => handleAction(profile.id)}>
                  <Clock className="w-4 h-4 mr-1" /> Pending
                </Button>
              ) : (
                <Button size="sm" onClick={() => handleAction(profile.id)}>
                  <UserPlus className="w-4 h-4 mr-1" /> Add Friend
                </Button>
              )}
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default UserSearchDialog;
