import React, { useState, useEffect, useMemo, useRef } from 'react';
import { resolveAvatarUrl } from '@/lib/avatarPresets';
import { Link } from '@/lib/router-compat';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { ArrowLeft, Copy, Users, Trophy, LogOut, Trash2, Send, MessageCircle, Radio, ListChecks } from 'lucide-react';
import { FriendLeague, LeagueMemberWithProfile } from '@/hooks/useLeagues';
import { useLeagueChallenges } from '@/hooks/useLeagueChallenges';
import { useActiveHalaqasForLeagues } from '@/hooks/useHalaqa';
import { StartHalaqaDialog } from '@/components/halaqa/StartHalaqaDialog';
import { Profile } from '@/context/ProfileContext';
import { useToast } from '@/hooks/use-toast';
import { CreateChallengeDialog } from './CreateChallengeDialog';
import { LeagueChallengeCard } from './LeagueChallengeCard';
import { LeaguePlanPanel } from './LeaguePlanPanel';
import { PromoteMemberDialog } from './PromoteMemberDialog';
import { supabase } from '@/integrations/supabase/client';
import RecitationMessageCard from '@/components/social/RecitationMessageCard';
import { decodeRecitationMessage, sweepExpiredRecitations } from '@/lib/recitationShare';
import { sanitizePlainText } from '@/lib/sanitizeText';
import { cn } from '@/lib/utils';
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

interface LeagueDetailViewProps {
  league: FriendLeague;
  currentUserId: string;
  onClose: () => void;
  onLeave: (leagueId: string) => Promise<{ error: unknown }>;
  onDelete: (leagueId: string) => Promise<{ error: unknown }>;
  getMembers: (leagueId: string) => Promise<LeagueMemberWithProfile[]>;
  getLeaderboard: (leagueId: string, period: 'weekly' | 'allTime') => Promise<(Profile & { weeklyXp?: number | undefined })[]>;
}

interface LeagueMessage {
  id: string;
  league_id: string;
  user_id: string;
  content: string;
  created_at: string;
  username?: string | undefined;
  avatar_url?: string | null | undefined;
}

export const LeagueDetailView = ({
  league,
  currentUserId,
  onClose,
  onLeave,
  onDelete,
  getMembers,
  getLeaderboard,
}: LeagueDetailViewProps) => {
  const [members, setMembers] = useState<LeagueMemberWithProfile[]>([]);
  const [leaderboard, setLeaderboard] = useState<(Profile & { weeklyXp?: number | undefined })[]>([]);
  const [period, setPeriod] = useState<'weekly' | 'allTime'>('weekly');
  const [activeTab, setActiveTab] = useState<'leaderboard' | 'plan' | 'challenge' | 'chat'>('leaderboard');
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState<LeagueMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  const { challenge, progress, createChallenge, fetchProgress, deleteChallenge } = useLeagueChallenges(league.id, currentUserId);

  const currentMember = members.find(m => m.user_id === currentUserId);
  const isAdmin = currentMember?.role === 'admin';
  const isAdminOrLeader = isAdmin || (currentMember?.role as string) === 'leader';

  const memberUserIds = useMemo(() => members.map(m => m.user_id), [members]);

  // Shared recitations only stay in the cloud for three days.
  useEffect(() => {
    void sweepExpiredRecitations();
  }, []);

  useEffect(() => {

    const loadData = async () => {
      setLoading(true);
      const [membersData, leaderboardData] = await Promise.all([
        getMembers(league.id),
        getLeaderboard(league.id, period),
      ]);
      setMembers(membersData);
      setLeaderboard(leaderboardData);
      setLoading(false);
    };
    loadData();
  }, [league.id, period, getMembers, getLeaderboard]);

  // Load chat messages
  useEffect(() => {
    const loadMessages = async () => {
      setChatLoading(true);
      const { data, error } = await supabase
        .from('league_messages')
        .select('*')
        .eq('league_id', league.id)
        .order('created_at', { ascending: true })
        .limit(200);

      if (!error && data) {
        // Enrich with profile info
        const userIds = [...new Set(data.map(m => m.user_id))];
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, username, avatar_url')
          .in('id', userIds);

        const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);
        setMessages(data.map(m => ({
          ...m,
          username: profileMap.get(m.user_id)?.username || 'Anonymous',
          avatar_url: profileMap.get(m.user_id)?.avatar_url || null,
        })));
      }
      setChatLoading(false);
    };

    loadMessages();

    // Realtime subscription
    const channel = supabase
      .channel(`league-chat-${league.id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'league_messages',
        filter: `league_id=eq.${league.id}`,
      }, async (payload) => {
        const newMsg = payload.new as LeagueMessage;
        const { data: profile } = await supabase
          .from('profiles')
          .select('username, avatar_url')
          .eq('id', newMsg.user_id)
          .single();

        setMessages(prev => [...prev, {
          ...newMsg,
          username: profile?.username || 'Anonymous',
          avatar_url: profile?.avatar_url || null,
        }]);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [league.id]);

  useEffect(() => {
    if (activeTab === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, activeTab]);

  const copyInviteCode = () => {
    navigator.clipboard.writeText(league.invite_code);
    toast({ title: 'Invite code copied!' });
  };

  const handleLeave = async () => {
    const { error } = await onLeave(league.id);
    if (error) {
      toast({ title: 'Failed to leave league', variant: 'destructive' });
    } else {
      onClose();
    }
  };

  const handleDelete = async () => {
    const { error } = await onDelete(league.id);
    if (error) {
      toast({ title: 'Failed to delete league', variant: 'destructive' });
    } else {
      onClose();
    }
  };

  const handleDeleteChallenge = async (challengeId: string): Promise<{ error: unknown }> => {
    const result = await deleteChallenge(challengeId);
    if (result.error) {
      toast({ title: 'Failed to delete challenge', variant: 'destructive' });
    }
    return result;
  };

  const refreshMembers = async () => {
    const membersData = await getMembers(league.id);
    setMembers(membersData);
  };

  const handleSendMessage = async () => {
    if (!chatInput.trim()) return;
    const sanitized = sanitizePlainText(chatInput);
    if (!sanitized) return;

    const { error } = await supabase
      .from('league_messages')
      .insert({ league_id: league.id, user_id: currentUserId, content: sanitized } as any);

    if (error) {
      toast({ title: 'Failed to send message', variant: 'destructive' });
    }
    setChatInput('');
  };

  return (
    <>
      <div className="fixed inset-0 bg-center -z-10" style={{ backgroundImage: 'var(--app-background-image)', backgroundColor: 'hsl(var(--custom-background))', backgroundSize: 'var(--app-background-size, cover)', backgroundRepeat: 'var(--app-background-repeat, no-repeat)' }} />
      <div className="fixed inset-0 -z-10" style={{ backgroundColor: `hsl(var(--custom-background) / var(--app-background-overlay, 0))` }} />

      <div className="min-h-screen flex flex-col">
        {/* Frosted floating panel: header + info bar */}
        <div className="sticky top-0 z-10 px-3 pt-3 pb-1">
        <div className="card-frosted rounded-2xl border border-border/40 shadow-lg overflow-hidden">
        <div className="flex items-center gap-3 px-3 py-2.5">

          <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={onClose}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex-1 min-w-0 text-center">
            <h2 className="font-semibold truncate flex items-center justify-center gap-2">
              <Trophy className="w-4 h-4 text-primary shrink-0" />
              {league.name}
            </h2>
            {league.description && (
              <p className="text-xs text-muted-foreground truncate">{league.description}</p>
            )}
          </div>
          <div className="flex gap-1 shrink-0 items-center">
            {isAdmin && (
              <PromoteMemberDialog
                members={members}
                currentUserId={currentUserId}
                onUpdate={refreshMembers}
              />
            )}
            {isAdmin ? (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button size="icon" variant="destructive" className="h-9 w-9">
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete League?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will permanently delete the league and remove all members.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button size="icon" variant="outline" className="h-9 w-9">
                    <LogOut className="w-4 h-4" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Leave League?</AlertDialogTitle>
                    <AlertDialogDescription>
                      You will need an invite code to rejoin.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleLeave}>Leave</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        </div>

        {/* Info bar */}
        <div className="flex items-center gap-2 px-3 py-2 border-t border-border/30 flex-wrap">

          <Badge variant="secondary" className="gap-1">
            <Users className="w-3 h-3" />
            {members.length} members
          </Badge>
          <Button
            size="sm"
            variant="ghost"
            className="h-8 px-2 text-xs gap-1"
            onClick={copyInviteCode}
          >
            <Copy className="w-3.5 h-3.5" />
            <span className="text-muted-foreground">League Code:</span>
            <span className="font-mono">{league.invite_code}</span>
          </Button>
          {isAdminOrLeader && (
            <CreateChallengeDialog
              onCreateChallenge={createChallenge}
              hasActiveChallenge={!!challenge && challenge.status === 'active'}
            />
          )}
          <HalaqaInlineControls
            leagueId={league.id}
            leaderId={currentUserId}
            canStart={isAdminOrLeader}
          />
        </div>
        </div>
        </div>


        {/* Tabs content */}
        <div className="flex-1 flex flex-col">
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="flex-1 flex flex-col">
            <TabsList className="w-full shrink-0 mx-4 mt-3" style={{ width: 'calc(100% - 2rem)' }}>
              <TabsTrigger value="leaderboard" className="flex-1 text-xs">Board</TabsTrigger>
              <TabsTrigger value="plan" className="flex-1 text-xs gap-1">
                <ListChecks className="w-3 h-3" />
                Plan
              </TabsTrigger>
              <TabsTrigger value="challenge" className="flex-1 text-xs">
                Challenge {challenge?.status === 'active' && '🔥'}
              </TabsTrigger>
              <TabsTrigger value="chat" className="flex-1 text-xs gap-1">
                <MessageCircle className="w-3 h-3" />
                Chat
              </TabsTrigger>
            </TabsList>

            <TabsContent value="plan" className="flex-1 overflow-auto px-4 pb-4 mt-3">
              <LeaguePlanPanel
                leagueId={league.id}
                canManage={isAdminOrLeader}
                members={members}
              />
            </TabsContent>


            <TabsContent value="leaderboard" className="flex-1 overflow-auto px-4 pb-4 mt-3">
              <Tabs value={period} onValueChange={(v) => setPeriod(v as 'weekly' | 'allTime')}>
                <TabsList className="w-full">
                  <TabsTrigger value="weekly" className="flex-1">This Week</TabsTrigger>
                  <TabsTrigger value="allTime" className="flex-1">All Time</TabsTrigger>
                </TabsList>
                <TabsContent value={period} className="mt-3">
                  {loading ? (
                    <div className="space-y-2">
                      {[1, 2, 3].map(i => (
                        <div key={i} className="flex items-center gap-3 p-2 animate-pulse">
                          <div className="w-6 h-6 bg-muted rounded" />
                          <div className="w-8 h-8 bg-muted rounded-full" />
                          <div className="flex-1 h-4 bg-muted rounded" />
                          <div className="w-12 h-4 bg-muted rounded" />
                        </div>
                      ))}
                    </div>
                  ) : leaderboard.length === 0 ? (
                    <p className="text-center text-muted-foreground py-4 text-sm">No activity yet</p>
                  ) : (
                    <div className="space-y-1">
                      {leaderboard.map((profile, index) => (
                        <div
                          key={profile.id}
                          className={cn(
                            "flex items-center gap-3 p-2 rounded-full",
                            profile.id === currentUserId
                              ? "bg-yellow-500/10"
                              : "bg-primary/10"
                          )}
                        >
                          <span className={`w-6 text-center font-bold ${
                            index === 0 ? 'text-yellow-500' :
                            index === 1 ? 'text-gray-400' :
                            index === 2 ? 'text-amber-600' : 'text-muted-foreground'
                          }`}>
                            {index + 1}
                          </span>
                          <Avatar className="w-8 h-8">
                            <AvatarImage src={resolveAvatarUrl(profile.avatar_url)} />
                            <AvatarFallback>{profile.username?.[0]?.toUpperCase() || '?'}</AvatarFallback>
                          </Avatar>
                          <span className="flex-1 truncate text-sm">{profile.username || 'Anonymous'}</span>
                          <span className="text-sm font-medium text-primary pr-2">
                            {period === 'weekly' ? profile.weeklyXp || 0 : profile.xp} pts
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </TabsContent>
              </Tabs>
            </TabsContent>

            <TabsContent value="challenge" className="flex-1 overflow-auto px-4 pb-4 mt-3">
              {challenge ? (
                <LeagueChallengeCard
                  challenge={challenge}
                  progress={progress}
                  currentUserId={currentUserId}
                  canManage={isAdminOrLeader}
                  onDelete={handleDeleteChallenge}
                  memberUserIds={memberUserIds}
                  fetchProgress={fetchProgress}
                />
              ) : (
                <p className="text-center text-muted-foreground py-6 text-sm">
                  {isAdminOrLeader
                    ? 'No active challenge. Create one to get started!'
                    : 'No active challenge yet.'}
                </p>
              )}
            </TabsContent>

            <TabsContent value="chat" className="flex-1 flex flex-col overflow-hidden mt-0">
              <div className="flex-1 overflow-auto px-4 py-3 space-y-2">
                {chatLoading ? (
                  <div className="text-center py-8">
                    <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground text-sm">
                    No messages yet. Say salam! 👋
                  </div>
                ) : (
                  messages.map(msg => {
                    const isMine = msg.user_id === currentUserId;
                    const recitation = decodeRecitationMessage(msg.content);
                    return (
                      <div key={msg.id} className={cn("flex gap-2", isMine ? "flex-row-reverse" : "flex-row")}>
                        {!isMine && (
                          <Avatar className="w-6 h-6 shrink-0 mt-1">
                            <AvatarImage src={resolveAvatarUrl(msg.avatar_url)} />
                            <AvatarFallback className="text-[8px]">{msg.username?.[0]?.toUpperCase() || '?'}</AvatarFallback>
                          </Avatar>
                        )}
                        {recitation ? (
                          <RecitationMessageCard recitationId={recitation.id} isMine={isMine} timestamp={msg.created_at} />
                        ) : (
                        <div className={cn(
                          "max-w-[75%] rounded-2xl px-3 py-2 text-sm",
                          isMine ? "bg-primary text-primary-foreground rounded-br-sm" : "bg-card border border-border rounded-bl-sm"
                        )}>
                          {!isMine && (
                            <p className="text-[10px] font-medium text-primary mb-0.5">{msg.username}</p>
                          )}
                          <p>{msg.content}</p>
                          <p className={cn("text-[10px] mt-0.5", isMine ? "text-primary-foreground/60" : "text-muted-foreground")}>
                            {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                        )}
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>
              <div className="p-3 border-t border-border bg-card/80 backdrop-blur-md">
                <div className="flex gap-2 max-w-lg mx-auto">
                  <Input
                    placeholder="Type a message..."
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                    maxLength={500}
                  />
                  <Button size="icon" onClick={handleSendMessage} disabled={!chatInput.trim()}>
                    <Send className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </>
  );
};

/**
 * Compact controls in the league info bar:
 *  • If a Halaqa is active for this league → "Join Live Halaqa" pill
 *  • Else if user is admin/leader → "Start Halaqa" dialog
 */
const HalaqaInlineControls: React.FC<{
  leagueId: string;
  leaderId: string;
  canStart: boolean;
}> = ({ leagueId, leaderId, canStart }) => {
  const sessions = useActiveHalaqasForLeagues(useMemo(() => [leagueId], [leagueId]));
  const active = sessions[0];

  if (active) {
    return (
      <Link to={`/halaqa/${active.id}`}>
        <Button size="sm" className="h-7 gap-1 text-xs bg-destructive hover:bg-destructive/90 text-destructive-foreground">
          <Radio className="w-3 h-3 animate-pulse" />
          Join Halaqa
        </Button>
      </Link>
    );
  }
  if (!canStart) return null;
  return <StartHalaqaDialog leagueId={leagueId} leaderId={leaderId} />;
};
