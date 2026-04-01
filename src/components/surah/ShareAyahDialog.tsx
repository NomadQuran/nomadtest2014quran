import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Send, ExternalLink, Check } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface Friend {
  id: string;
  username: string | null;
  avatar_url: string | null;
}

interface ShareAyahDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  surahNumber: number;
  ayahNumber: number;
  onShareExternal: () => void;
}

const ShareAyahDialog: React.FC<ShareAyahDialogProps> = ({
  open,
  onOpenChange,
  surahNumber,
  ayahNumber,
  onShareExternal,
}) => {
  const [friends, setFriends] = useState<Friend[]>([]);
  const [loading, setLoading] = useState(true);
  const [sentTo, setSentTo] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!open) {
      setSentTo(new Set());
      return;
    }
    
    const fetchFriends = async () => {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }

      // Get accepted mutual follows (friends)
      const { data: outgoing } = await supabase
        .from('user_follows')
        .select('following_id')
        .eq('follower_id', user.id)
        .eq('status', 'accepted');

      if (!outgoing?.length) { setFriends([]); setLoading(false); return; }

      const friendIds = outgoing.map(f => f.following_id);
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, username, avatar_url')
        .in('id', friendIds);

      setFriends(profiles || []);
      setLoading(false);
    };

    fetchFriends();
  }, [open]);

  const handleSendToFriend = async (friendId: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const appUrl = `${window.location.origin}/surah/${surahNumber}?ayah=${ayahNumber}`;
    const content = `📖 Shared Quran ${surahNumber}:${ayahNumber}\n${appUrl}`;

    const { error } = await supabase.from('messages').insert({
      sender_id: user.id,
      receiver_id: friendId,
      content,
    });

    if (error) {
      toast.error('Failed to send');
    } else {
      setSentTo(prev => new Set(prev).add(friendId));
      toast.success('Ayah shared!');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-base">Share Ayah {surahNumber}:{ayahNumber}</DialogTitle>
        </DialogHeader>

        {/* External share option */}
        <Button
          variant="outline"
          className="w-full justify-start gap-3"
          onClick={() => {
            onOpenChange(false);
            // Delay so dialog fully unmounts before card screenshot
            setTimeout(() => onShareExternal(), 350);
          }}
        >
          <ExternalLink className="w-4 h-4 text-primary" />
          Share externally (SMS, etc.)
        </Button>

        {/* Friends list */}
        <div className="space-y-1 max-h-64 overflow-y-auto">
          <p className="text-xs text-muted-foreground px-1 pt-1">Send to a friend</p>
          {loading ? (
            <p className="text-sm text-muted-foreground text-center py-4">Loading...</p>
          ) : friends.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No friends yet</p>
          ) : (
            friends.map(friend => {
              const alreadySent = sentTo.has(friend.id);
              return (
                <button
                  key={friend.id}
                  onClick={() => !alreadySent && handleSendToFriend(friend.id)}
                  disabled={alreadySent}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors",
                    alreadySent
                      ? "opacity-60 cursor-default"
                      : "hover:bg-accent"
                  )}
                >
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={friend.avatar_url || undefined} />
                    <AvatarFallback className="text-xs">
                      {(friend.username || '?')[0].toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="flex-1 text-sm text-left truncate">
                    {friend.username || 'User'}
                  </span>
                  {alreadySent ? (
                    <Check className="w-4 h-4 text-green-500" />
                  ) : (
                    <Send className="w-4 h-4 text-muted-foreground" />
                  )}
                </button>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ShareAyahDialog;
