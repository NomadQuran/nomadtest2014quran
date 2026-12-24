import { useState, useEffect, useMemo } from 'react';
import { resolveAvatarUrl } from '@/lib/avatarPresets';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Copy, Users, Trophy, LogOut, Trash2 } from 'lucide-react';
import { FriendLeague, LeagueMemberWithProfile } from '@/hooks/useLeagues';
import { useLeagueChallenges } from '@/hooks/useLeagueChallenges';
import { Profile } from '@/context/ProfileContext';
import { useToast } from '@/hooks/use-toast';
import { CreateChallengeDialog } from './CreateChallengeDialog';
import { LeagueChallengeCard } from './LeagueChallengeCard';
import { PromoteMemberDialog } from './PromoteMemberDialog';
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

interface LeagueCardProps {
  league: FriendLeague;
  currentUserId: string;
  onLeave: (leagueId: string) => Promise<{ error: unknown }>;
  onDelete: (leagueId: string) => Promise<{ error: unknown }>;
  getMembers: (leagueId: string) => Promise<LeagueMemberWithProfile[]>;
  getLeaderboard: (leagueId: string, period: 'weekly' | 'allTime') => Promise<(Profile & { weeklyXp?: number | undefined })[]>;
}

export const LeagueCard = ({ 
  league, 
  currentUserId, 
  onLeave, 
  onDelete, 
  getMembers,
  getLeaderboard 
}: LeagueCardProps) => {
  const [members, setMembers] = useState<LeagueMemberWithProfile[]>([]);
  const [leaderboard, setLeaderboard] = useState<(Profile & { weeklyXp?: number | undefined })[]>([]);
  const [period, setPeriod] = useState<'weekly' | 'allTime'>('weekly');
  const [activeTab, setActiveTab] = useState<'leaderboard' | 'challenge'>('leaderboard');
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const { challenge, progress, createChallenge, fetchProgress, deleteChallenge } = useLeagueChallenges(league.id, currentUserId);

  const currentMember = members.find(m => m.user_id === currentUserId);
  // UI-only check - actual authorization enforced by RLS policies
  const isAdmin = currentMember?.role === 'admin';
  const isAdminOrLeader = isAdmin || (currentMember?.role as string) === 'leader';

  const memberUserIds = useMemo(() => members.map(m => m.user_id), [members]);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      const [membersData, leaderboardData] = await Promise.all([
        getMembers(league.id),
        getLeaderboard(league.id, period)
      ]);
      setMembers(membersData);
      setLeaderboard(leaderboardData);
      setLoading(false);
    };
    loadData();
  }, [league.id, period, getMembers, getLeaderboard]);

  const copyInviteCode = () => {
    navigator.clipboard.writeText(league.invite_code);
    toast({ title: 'Invite code copied!' });
  };

  const handleLeave = async () => {
    const { error } = await onLeave(league.id);
    if (error) {
      toast({ title: 'Failed to leave league', variant: 'destructive' });
    }
  };

  const handleDelete = async () => {
    const { error } = await onDelete(league.id);
    if (error) {
      toast({ title: 'Failed to delete league', variant: 'destructive' });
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

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <Trophy className="w-5 h-5 text-primary" />
              {league.name}
            </CardTitle>
            {league.description && (
              <p className="text-sm text-muted-foreground mt-1">{league.description}</p>
            )}
          </div>
          <div className="flex gap-1">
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
                  <Button size="sm" variant="destructive" className="gap-1 h-7 w-7 p-0">
                    <Trash2 className="w-3 h-3" />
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
                  <Button size="sm" variant="outline" className="gap-1 h-7 w-7 p-0">
                    <LogOut className="w-3 h-3" />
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
        <div className="flex items-center gap-2 mt-2">
          <Badge variant="secondary" className="gap-1">
            <Users className="w-3 h-3" />
            {members.length} members
          </Badge>
          <Button 
            size="sm" 
            variant="ghost" 
            className="h-6 px-2 text-xs gap-1"
            onClick={copyInviteCode}
          >
            <Copy className="w-3 h-3" />
            {league.invite_code}
          </Button>
          {isAdminOrLeader && (
            <CreateChallengeDialog 
              onCreateChallenge={createChallenge}
              hasActiveChallenge={!!challenge && challenge.status === 'active'}
            />
          )}
        </div>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
          <TabsList className="w-full">
            <TabsTrigger value="leaderboard" className="flex-1">Leaderboard</TabsTrigger>
            <TabsTrigger value="challenge" className="flex-1">
              Challenge {challenge?.status === 'active' && '🔥'}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="leaderboard" className="mt-3">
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
                  <p className="text-center text-muted-foreground py-4 text-sm">
                    No activity yet
                  </p>
                ) : (
                  <div className="space-y-1">
                    {leaderboard.map((profile, index) => (
                      <div 
                        key={profile.id}
                        className={`flex items-center gap-3 p-2 rounded-lg ${
                          profile.id === currentUserId ? 'bg-primary/10' : ''
                        }`}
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
                          <AvatarFallback>
                            {profile.username?.[0]?.toUpperCase() || '?'}
                          </AvatarFallback>
                        </Avatar>
                        <span className="flex-1 truncate text-sm">
                          {profile.username || 'Anonymous'}
                        </span>
                        <span className="text-sm font-medium text-primary">
                          {period === 'weekly' ? profile.weeklyXp || 0 : profile.xp} XP
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </TabsContent>

          <TabsContent value="challenge" className="mt-3">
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
        </Tabs>
      </CardContent>
    </Card>
  );
};
