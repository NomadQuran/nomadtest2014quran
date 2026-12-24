import React, { useEffect, useState } from 'react';
import { resolveAvatarUrl } from '@/lib/avatarPresets';
import { Trophy, Zap, User, Users, UserPlus } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useProfile, Profile } from '@/context/ProfileContext';
import { useFriends } from '@/hooks/useFriends';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import UserSearchDialog from '@/components/leaderboard/UserSearchDialog';

const FriendsRankings: React.FC = () => {
  const { user } = useProfile();
  const { isFollowing, follow, unfollow } = useFriends(user?.id);
  const [friends, setFriends] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(false);
  const [showSearch, setShowSearch] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    const fetchFriends = async () => {
      setLoading(true);
      try {
        const { data: followData } = await supabase
          .from('user_follows')
          .select('following_id')
          .eq('follower_id', user.id);

        const friendIds = followData?.map(f => f.following_id) || [];
        const allIds = [...friendIds, user.id];

        const { data: profiles } = await supabase
          .from('profiles')
          .select('*')
          .in('id', allIds)
          .order('xp', { ascending: false });

        setFriends((profiles || []) as unknown as Parameters<typeof setFriends>[0]);
      } catch (e) {
        console.error('Error fetching friends rankings:', e);
      } finally {
        setLoading(false);
      }
    };
    fetchFriends();
  }, [user?.id]);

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

  if (!user) {
    return (
      <div className="bg-card rounded-2xl p-5 border border-border text-center py-12">
        <Users className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
        <p className="text-muted-foreground">Sign in to see friend rankings</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="bg-card rounded-2xl p-5 border border-border space-y-3">
        {[1, 2, 3, 4, 5].map(i => (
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
  }

  if (friends.length <= 1) {
    return (
      <div className="bg-card rounded-2xl p-5 border border-border text-center py-12">
        <Users className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
        <p className="text-muted-foreground mb-4">Follow friends to compete!</p>
        <Button onClick={() => setShowSearch(true)}>
          <UserPlus className="w-4 h-4 mr-2" />
          Find Friends
        </Button>
        <UserSearchDialog open={showSearch} onOpenChange={setShowSearch} currentUserId={user?.id} />
      </div>
    );
  }

  return (
    <div className="bg-card rounded-2xl p-5 border border-border">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold flex items-center gap-2">
          <Trophy className="w-5 h-5 text-gold" />
          Friend Rankings
        </h3>
        <Button variant="ghost" size="sm" onClick={() => setShowSearch(true)}>
          <UserPlus className="w-4 h-4 mr-1" />
          Add
        </Button>
      </div>

      <div className="space-y-2">
        {friends.map((profile, index) => {
          const rank = index + 1;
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

              <div className="flex items-center gap-1 text-primary font-semibold">
                <Zap className="w-4 h-4" />
                {profile.xp.toLocaleString()}
              </div>
            </div>
          );
        })}
      </div>

      <UserSearchDialog open={showSearch} onOpenChange={setShowSearch} currentUserId={user?.id} />
    </div>
  );
};

export default FriendsRankings;
