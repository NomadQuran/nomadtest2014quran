import React, { useState, useEffect } from 'react';
import { resolveAvatarUrl } from '@/lib/avatarPresets';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Send, ExternalLink, Check, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { encodeAyahMessage } from '@/lib/ayahShare';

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
  cardRef: React.RefObject<HTMLDivElement>;
  solidColor?: string;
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
  const [sendingTo, setSendingTo] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setSentTo(new Set());
      setSendingTo(null);
      return;
    }
    
    const fetchFriends = async () => {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }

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

    setSendingTo(friendId);

    const content = encodeAyahMessage({ surahNumber, ayahNumber });

    const { error } = await supabase.from('messages').insert({
      sender_id: user.id,
      receiver_id: friendId,
      content,
    });

    setSendingTo(null);

    if (error) {
      toast.error('Failed to send');
    } else {
      setSentTo(prev => new Set(prev).add(friendId));
      toast.success('Ayah shared!');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm" onClick={e => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle className="text-base">Share Ayah {surahNumber}:{ayahNumber}</DialogTitle>
        </DialogHeader>

        {/* External share option */}
        <Button
          variant="outline"
          className="w-full justify-start gap-3"
          onClick={() => {
            onOpenChange(false);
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
              const isSending = sendingTo === friend.id;
              return (
                <button
                  key={friend.id}
                  onClick={() => !alreadySent && !isSending && handleSendToFriend(friend.id)}
                  disabled={alreadySent || isSending}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors",
                    alreadySent || isSending
                      ? "opacity-60 cursor-default"
                      : "hover:bg-accent"
                  )}
                >
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={resolveAvatarUrl(friend.avatar_url)} />
                    <AvatarFallback className="text-xs">
                      {(friend.username || '?')[0].toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="flex-1 text-sm text-left truncate">
                    {friend.username || 'User'}
                  </span>
                  {alreadySent ? (
                    <Check className="w-4 h-4 text-green-500" />
                  ) : isSending ? (
                    <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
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
