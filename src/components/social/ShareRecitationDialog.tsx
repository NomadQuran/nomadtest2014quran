/**
 * Sends a saved full-surah recitation to friends or posts it in a league.
 *
 * The recording is uploaded once, then one shared-recitation row plus one chat
 * message is created per chosen friend or league. The message only carries the
 * row id, so recipients open the same review session — ayah timings, the
 * sender's marks, and the reciter comparison included.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Search, Send, Trophy, Users } from 'lucide-react';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { resolveAvatarUrl } from '@/lib/avatarPresets';
import { useAuth } from '@/hooks/useAuth';
import { useFriends } from '@/hooks/useFriends';
import { useLeagues } from '@/hooks/useLeagues';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import {
  createSharedRecitation,
  encodeRecitationMessage,
  uploadRecitationAudio,
  uploadRecitationTimings,
} from '@/lib/recitationShare';
import type { AyahMark, AyahTiming } from '@/lib/lessonPlanReview';
import { surahMap } from '@/data/surahs';

interface ShareRecitationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  surahNumber: number;
  /** The saved full-surah recording. */
  blob: Blob | null;
  durationSeconds: number;
  totalAyahs: number;
  ayahTimings: Record<number, AyahTiming>;
  marks: Record<number, AyahMark>;
}

const ShareRecitationDialog: React.FC<ShareRecitationDialogProps> = ({
  open,
  onOpenChange,
  surahNumber,
  blob,
  durationSeconds,
  totalAyahs,
  ayahTimings,
  marks,
}) => {
  const { user } = useAuth();
  const { friends, loading: friendsLoading } = useFriends(user?.id);
  const { leagues, loading: leaguesLoading } = useLeagues(user?.id);
  const [query, setQuery] = useState('');
  const [sendingId, setSendingId] = useState<string | null>(null);
  // The audio is uploaded on the first send and reused for the rest.
  const [audioPath, setAudioPath] = useState<string | null>(null);

  const surah = surahMap.get(surahNumber);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setSendingId(null);
    }
  }, [open]);

  const filteredFriends = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return friends;
    return friends.filter((f) => (f.username ?? '').toLowerCase().includes(q));
  }, [friends, query]);

  const filteredLeagues = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return leagues;
    return leagues.filter((l) => l.name.toLowerCase().includes(q));
  }, [leagues, query]);

  const ensureUpload = async (): Promise<string> => {
    if (audioPath) return audioPath;
    if (!blob || !user?.id) throw new Error('missing recording');
    const path = await uploadRecitationAudio(user.id, surahNumber, blob);
    await uploadRecitationTimings(path, {
      surahNumber,
      totalAyahs,
      durationSeconds,
      ayahTimings,
      marks,
    }).catch((err) => console.warn('Timings upload to Cloudflare failed', err));
    setAudioPath(path);
    return path;
  };

  const share = async (target: { type: 'friend' | 'league'; id: string }, name: string) => {
    if (!user?.id) {
      toast.error('You need to be signed in to share a recitation.');
      return;
    }
    if (!blob) {
      toast.error('That recording is no longer on this device.');
      return;
    }
    setSendingId(target.id);
    try {
      const path = await ensureUpload();
      const sharedId = await createSharedRecitation(
        {
          userId: user.id,
          surahNumber,
          audioPath: path,
          durationSeconds,
          totalAyahs,
          ayahTimings,
          marks,
        },
        target,
      );
      const content = encodeRecitationMessage({ id: sharedId });

      if (target.type === 'friend') {
        const { error } = await supabase
          .from('messages')
          .insert({ sender_id: user.id, receiver_id: target.id, content });
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('league_messages')
          .insert({ league_id: target.id, user_id: user.id, content });
        if (error) throw error;
      }
      toast.success(
        target.type === 'friend' ? `Recitation sent to ${name}` : `Posted in ${name}`,
      );
    } catch (err) {
      console.error('Failed to share recitation', err);
      toast.error('Could not share that recitation. Try again.');
    } finally {
      setSendingId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Share your recitation</DialogTitle>
          <DialogDescription>
            {surah ? `${surah.englishName} · ` : ''}
            {totalAyahs} ayahs. They can listen ayah by ayah and compare with the reciter.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="friends">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="friends">
              <Users className="w-3.5 h-3.5 mr-1.5" /> Friends
            </TabsTrigger>
            <TabsTrigger value="leagues">
              <Trophy className="w-3.5 h-3.5 mr-1.5" /> Leagues
            </TabsTrigger>
          </TabsList>

          <div className="relative mt-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search..."
              className="pl-9"
            />
          </div>

          <TabsContent value="friends" className="mt-3">
            <ScrollArea className="h-64 -mx-1 px-1">
              {friendsLoading ? (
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
                  {filteredFriends.map((friend) => (
                    <li key={friend.id}>
                      <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors">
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
                          className="h-8"
                          disabled={sendingId !== null}
                          onClick={() =>
                            void share(
                              { type: 'friend', id: friend.id },
                              friend.username || 'friend',
                            )
                          }
                        >
                          {sendingId === friend.id ? (
                            <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <>
                              <Send className="w-3.5 h-3.5 mr-1.5" /> Send
                            </>
                          )}
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </ScrollArea>
          </TabsContent>

          <TabsContent value="leagues" className="mt-3">
            <ScrollArea className="h-64 -mx-1 px-1">
              {leaguesLoading ? (
                <div className="text-center py-10">
                  <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
                </div>
              ) : filteredLeagues.length === 0 ? (
                <div className="text-center py-10 text-sm text-muted-foreground">
                  {leagues.length === 0
                    ? "You're not in any league yet."
                    : 'No league matches that name.'}
                </div>
              ) : (
                <ul className="space-y-1">
                  {filteredLeagues.map((league) => (
                    <li key={league.id}>
                      <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors">
                        <span className="flex items-center justify-center w-9 h-9 rounded-full bg-primary/10 text-primary shrink-0">
                          <Trophy className="w-4 h-4" />
                        </span>
                        <p className="flex-1 text-sm font-medium truncate">{league.name}</p>
                        <Button
                          size="sm"
                          className="h-8"
                          disabled={sendingId !== null}
                          onClick={() =>
                            void share({ type: 'league', id: league.id }, league.name)
                          }
                        >
                          {sendingId === league.id ? (
                            <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <>
                              <Send className="w-3.5 h-3.5 mr-1.5" /> Post
                            </>
                          )}
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};

export default ShareRecitationDialog;
