import React, { useState, useEffect } from 'react';
import { resolveAvatarUrl } from '@/lib/avatarPresets';
import { Trophy, Zap, User, Calendar, Crown, Users, UserPlus } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useLeaderboard, WeeklyLeaderboardEntry } from '@/hooks/useLeaderboard';
import { useProfile, Profile } from '@/context/ProfileContext';
import { useFriends } from '@/hooks/useFriends';
import { useLeagues } from '@/hooks/useLeagues';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import UserSearchDialog from './UserSearchDialog';
import { CreateLeagueDialog } from './CreateLeagueDialog';
import { JoinLeagueDialog } from './JoinLeagueDialog';
import { LeagueCard } from './LeagueCard';

const LeaderboardList: React.FC = () => {
  const { user } = useProfile();
  const { leaderboard, weeklyLeaderboard, friendsLeaderboard, loading, weeklyLoading, friendsLoading, fetchWeeklyLeaderboard, fetchLeaderboard, fetchFriendsLeaderboard } = useLeaderboard(user?.id);
  const { isFollowing, follow, unfollow } = useFriends(user?.id);
  const { leagues, loading: leaguesLoading, createLeague, joinLeague, leaveLeague, deleteLeague, getLeagueMembers, getLeagueLeaderboard } = useLeagues(user?.id);
  const [showSearch, setShowSearch] = useState(false);

  // Fetch default tab (weekly) on mount
  useEffect(() => { fetchWeeklyLeaderboard(); }, [fetchWeeklyLeaderboard]);

  const getRankStyle = (rank: number) => {
    if (rank === 1) return 'bg-gold text-primary-foreground';
    if (rank === 2) return 'bg-primary text-primary-foreground';
    if (rank === 3) return 'bg-accent text-accent-foreground';
    return 'bg-muted text-muted-foreground';
  };

  const getRankEmoji = (rank: number) => {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return `#${rank}`;
  };

  const renderSkeleton = () => (
    <div className="space-y-3">
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="flex items-center gap-3 p-3 bg-card rounded-xl border border-border">
          <Skeleton className="w-8 h-8 rounded-full" />
          <Skeleton className="w-10 h-10 rounded-full" />
          <div className="flex-1">
            <Skeleton className="h-4 w-24 mb-1" />
            <Skeleton className="h-3 w-16" />
          </div>
          <Skeleton className="h-5 w-12" />
        </div>
      ))}
    </div>
  );

  const renderEmpty = (message: string) => (
    <div className="text-center py-12">
      <Trophy className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
      <p className="text-muted-foreground">{message}</p>
    </div>
  );

  const handleFollowToggle = async (profileId: string) => {
    if (isFollowing(profileId)) {
      await unfollow(profileId);
    } else {
      await follow(profileId);
    }
  };

  const renderProfileRow = (profile: Profile, rank: number, showFollowButton: boolean = false) => {
    const isCurrentUser = user?.id === profile.id;

    return (
      <div
        key={profile.id}
        className={cn(
          "flex items-center gap-3 p-3 rounded-xl border transition-all",
          isCurrentUser 
            ? "bg-primary/5 border-primary/30" 
            : "bg-card border-border hover:bg-muted/50"
        )}
      >
        <div className={cn(
          "w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold",
          getRankStyle(rank)
        )}>
          {rank <= 3 ? getRankEmoji(rank) : rank}
        </div>

        <Avatar className="w-10 h-10 border-2 border-background">
          <AvatarImage src={resolveAvatarUrl(profile.avatar_url)} />
          <AvatarFallback className="bg-primary/10 text-primary">
            {profile.username?.charAt(0).toUpperCase() || <User className="w-4 h-4" />}
          </AvatarFallback>
        </Avatar>

        <div className="flex-1 min-w-0">
          <p className={cn(
            "font-medium truncate",
            isCurrentUser ? "text-primary" : "text-foreground"
          )}>
            {profile.username || 'Anonymous'}
            {isCurrentUser && <span className="text-xs ml-1">(You)</span>}
          </p>
          <p className="text-xs text-muted-foreground">Level {profile.level}</p>
        </div>

        {showFollowButton && !isCurrentUser && user && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => handleFollowToggle(profile.id)}
            className={cn(
              "h-8 w-8 p-0",
              isFollowing(profile.id) ? "text-primary" : "text-muted-foreground"
            )}
          >
            <UserPlus className={cn("w-4 h-4", isFollowing(profile.id) && "fill-current")} />
          </Button>
        )}

        <div className="flex items-center gap-1 text-primary font-semibold">
          <Zap className="w-4 h-4" />
          {profile.xp.toLocaleString()}
        </div>
      </div>
    );
  };

  const renderAllTimeList = () => {
    if (loading) return renderSkeleton();
    if (leaderboard.length === 0) return renderEmpty("No learners yet. Be the first!");

    return (
      <div className="space-y-2">
        {leaderboard.map((profile, index) => renderProfileRow(profile, index + 1, true))}
      </div>
    );
  };

  const renderWeeklyList = () => {
    if (weeklyLoading) return renderSkeleton();
    if (weeklyLeaderboard.length === 0) return renderEmpty("No XP earned this week yet. Start learning!");

    return (
      <div className="space-y-2">
        {weeklyLeaderboard.map((entry, index) => {
          const rank = index + 1;
          const isCurrentUser = user?.id === entry.user_id;
          const profile = entry.profile;

          return (
            <div
              key={entry.user_id}
              className={cn(
                "flex items-center gap-3 p-3 rounded-xl border transition-all",
                isCurrentUser 
                  ? "bg-primary/5 border-primary/30" 
                  : "bg-card border-border hover:bg-muted/50"
              )}
            >
              <div className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold",
                getRankStyle(rank)
              )}>
                {rank <= 3 ? getRankEmoji(rank) : rank}
              </div>

              <Avatar className="w-10 h-10 border-2 border-background">
                <AvatarImage src={resolveAvatarUrl(profile?.avatar_url)} />
                <AvatarFallback className="bg-primary/10 text-primary">
                  {profile?.username?.charAt(0).toUpperCase() || <User className="w-4 h-4" />}
                </AvatarFallback>
              </Avatar>

              <div className="flex-1 min-w-0">
                <p className={cn(
                  "font-medium truncate",
                  isCurrentUser ? "text-primary" : "text-foreground"
                )}>
                  {profile?.username || 'Anonymous'}
                  {isCurrentUser && <span className="text-xs ml-1">(You)</span>}
                </p>
                <p className="text-xs text-muted-foreground">Level {profile?.level || 1}</p>
              </div>

              <div className="flex items-center gap-1 text-primary font-semibold">
                <Zap className="w-4 h-4" />
                {entry.xp.toLocaleString()}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderFriendsList = () => {
    if (!user) {
      return (
        <div className="text-center py-12">
          <Users className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground">Sign in to follow friends</p>
        </div>
      );
    }

    if (friendsLoading) return renderSkeleton();
    
    if (friendsLeaderboard.length <= 1) {
      return (
        <div className="text-center py-12">
          <Users className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground mb-4">Follow friends to compete!</p>
          <Button onClick={() => setShowSearch(true)}>
            <UserPlus className="w-4 h-4 mr-2" />
            Find Friends
          </Button>
        </div>
      );
    }

    return (
      <div className="space-y-2">
        {friendsLeaderboard.map((profile, index) => renderProfileRow(profile, index + 1))}
      </div>
    );
  };

  const renderLeaguesList = () => {
    if (!user) {
      return (
        <div className="text-center py-12">
          <Trophy className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground">Sign in to create or join leagues</p>
        </div>
      );
    }

    if (leaguesLoading) return renderSkeleton();

    if (leagues.length === 0) {
      return (
        <div className="text-center py-12">
          <Trophy className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground mb-4">No leagues yet</p>
          <div className="flex gap-2 justify-center">
            <CreateLeagueDialog onCreateLeague={createLeague} />
            <JoinLeagueDialog onJoinLeague={joinLeague} />
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {leagues.map(league => (
          <LeagueCard
            key={league.id}
            league={league}
            currentUserId={user.id}
            onLeave={leaveLeague}
            onDelete={deleteLeague}
            getMembers={getLeagueMembers}
            getLeaderboard={getLeagueLeaderboard}
          />
        ))}
      </div>
    );
  };

  return (
    <>
      <Tabs defaultValue="weekly" className="w-full" onValueChange={(tab) => {
        if (tab === 'weekly') fetchWeeklyLeaderboard();
        else if (tab === 'alltime') fetchLeaderboard();
        else if (tab === 'friends') fetchFriendsLeaderboard();
      }}>
        <TabsList className="grid w-full grid-cols-4 mb-4">
          <TabsTrigger value="weekly" className="flex items-center gap-1 text-xs">
            <Calendar className="w-3 h-3" />
            Week
          </TabsTrigger>
          <TabsTrigger value="friends" className="flex items-center gap-1 text-xs">
            <Users className="w-3 h-3" />
            Friends
          </TabsTrigger>
          <TabsTrigger value="leagues" className="flex items-center gap-1 text-xs">
            <Trophy className="w-3 h-3" />
            Leagues
          </TabsTrigger>
          <TabsTrigger value="alltime" className="flex items-center gap-1 text-xs">
            <Crown className="w-3 h-3" />
            All
          </TabsTrigger>
        </TabsList>

        <TabsContent value="weekly">
          <p className="text-xs text-muted-foreground text-center mb-3">Resets every Monday</p>
          {renderWeeklyList()}
        </TabsContent>

        <TabsContent value="friends">
          <div className="flex justify-between items-center mb-3">
            <p className="text-xs text-muted-foreground">Compete with friends</p>
            {user && (
              <Button variant="ghost" size="sm" onClick={() => setShowSearch(true)}>
                <UserPlus className="w-4 h-4 mr-1" />
                Add
              </Button>
            )}
          </div>
          {renderFriendsList()}
        </TabsContent>

        <TabsContent value="leagues">
          <div className="flex justify-between items-center mb-3">
            <p className="text-xs text-muted-foreground">Private competitions</p>
            {user && (
              <div className="flex gap-2">
                <JoinLeagueDialog onJoinLeague={joinLeague} />
                <CreateLeagueDialog onCreateLeague={createLeague} />
              </div>
            )}
          </div>
          {renderLeaguesList()}
        </TabsContent>

        <TabsContent value="alltime">
          {renderAllTimeList()}
        </TabsContent>
      </Tabs>

      <UserSearchDialog
        open={showSearch}
        onOpenChange={setShowSearch}
        currentUserId={user?.id}
      />
    </>
  );
};

export default LeaderboardList;
