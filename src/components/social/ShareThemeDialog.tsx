/**
 * Friend picker for sending the user's current theme as a chat message.
 *
 * Opens from the theme editor's header. Lists the user's mutual friends with a
 * search filter; tapping "Send" inserts a single row into `messages` whose
 * content uses the `__nomad_theme::v1::` envelope from `themeShare.ts`.
 *
 * Recipients see a rich preview card in chat (rendered by FriendsPage) and can
 * apply the bundle in one tap — the apply step also auto-saves it to "My
 * Presets" named "From @sender".
 */
import React, { useEffect, useMemo, useState } from 'react';
import { resolveAvatarUrl } from '@/lib/avatarPresets';
import { Search, Send } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useAuth } from '@/hooks/useAuth';
import { useFriends } from '@/hooks/useFriends';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { encodeThemeMessage, type SharedThemeBundle } from '@/lib/themeShare';

interface ShareThemeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The full bundle to send — {theme, learn}. fromUsername is added on send. */
  bundle: Omit<SharedThemeBundle, 'fromUsername'>;
}

const ShareThemeDialog: React.FC<ShareThemeDialogProps> = ({ open, onOpenChange, bundle }) => {
  const { user } = useAuth();
  const { friends, loading } = useFriends(user?.id);
  const [query, setQuery] = useState('');
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [senderUsername, setSenderUsername] = useState<string | undefined>(undefined);

  // Reset search when reopened.
  useEffect(() => {
    if (!open) {
      setQuery('');
      setSendingId(null);
    }
  }, [open]);

  // Look up the sender's own username once so the recipient sees who sent it.
  useEffect(() => {
    if (!open || !user?.id || senderUsername !== undefined) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from('profiles')
        .select('username')
        .eq('id', user.id)
        .maybeSingle();
      if (!cancelled) setSenderUsername(data?.username ?? '');
    })();
    return () => {
      cancelled = true;
    };
  }, [open, user?.id, senderUsername]);

  const filteredFriends = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return friends;
    return friends.filter((f) => (f.username ?? '').toLowerCase().includes(q));
  }, [friends, query]);

  const handleSend = async (friendId: string, friendName: string) => {
    if (!user?.id) {
      toast.error('You need to be signed in');
      return;
    }
    setSendingId(friendId);
    try {
      const payload: SharedThemeBundle = {
        ...bundle,
        fromUsername: senderUsername || undefined,
      };
      const content = encodeThemeMessage(payload);
      const { error } = await supabase.from('messages').insert({
        sender_id: user.id,
        receiver_id: friendId,
        content,
      });
      if (error) throw error;
      toast.success(`Theme sent to ${friendName}`);
      onOpenChange(false);
    } catch (err) {
      console.error('Failed to send theme', err);
      toast.error('Could not send theme. Try again.');
    } finally {
      setSendingId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Send theme to a friend</DialogTitle>
          <DialogDescription>
            They'll see a preview in chat and can apply it (with your Learn-card colors) in one tap.
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search friends..."
            className="pl-9"
          />
        </div>

        <ScrollArea className="h-72 -mx-1 px-1">
          {loading ? (
            <div className="text-center py-10">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : filteredFriends.length === 0 ? (
            <div className="text-center py-10 text-sm text-muted-foreground">
              {friends.length === 0
                ? 'No friends yet. Add some from the Friends page.'
                : 'No friends match that name.'}
            </div>
          ) : (
            <ul className="space-y-1">
              {filteredFriends.map((friend) => {
                const isSending = sendingId === friend.id;
                return (
                  <li key={friend.id}>
                    <div
                      className={cn(
                        'flex items-center gap-3 p-2 rounded-lg border border-transparent',
                        'hover:bg-muted/50 transition-colors',
                      )}
                    >
                      <Avatar className="w-9 h-9 shrink-0">
                        <AvatarImage src={resolveAvatarUrl(friend.avatar_url)} />
                        <AvatarFallback className="bg-primary/10 text-primary text-xs">
                          {friend.username?.charAt(0).toUpperCase() || '?'}
                        </AvatarFallback>
                      </Avatar>
                      <p className="flex-1 text-sm font-medium truncate">
                        {friend.username || 'Anonymous'}
                      </p>
                      <Button
                        size="sm"
                        onClick={() => handleSend(friend.id, friend.username || 'friend')}
                        disabled={isSending || sendingId !== null}
                        className="h-8"
                      >
                        {isSending ? (
                          <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <>
                            <Send className="w-3.5 h-3.5 mr-1.5" />
                            Send
                          </>
                        )}
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};

export default ShareThemeDialog;
