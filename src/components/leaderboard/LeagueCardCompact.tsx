import { useState, useEffect } from 'react';
import { resolveAvatarUrl } from '@/lib/avatarPresets';
import { Card } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Trophy, Users, ChevronRight } from 'lucide-react';
import { FriendLeague, LeagueMemberWithProfile } from '@/hooks/useLeagues';

interface LeagueCardCompactProps {
  league: FriendLeague;
  getMembers: (leagueId: string) => Promise<LeagueMemberWithProfile[]>;
  onClick: () => void;
}

export const LeagueCardCompact = ({ league, getMembers, onClick }: LeagueCardCompactProps) => {
  const [memberCount, setMemberCount] = useState(0);
  const [creatorName, setCreatorName] = useState<string>('');
  const [memberAvatars, setMemberAvatars] = useState<(string | null)[]>([]);

  useEffect(() => {
    getMembers(league.id).then(members => {
      setMemberCount(members.length);
      const creator = members.find(m => m.role === 'admin');
      setCreatorName(creator?.profile?.username || 'Unknown');
      setMemberAvatars(members.slice(0, 3).map(m => m.profile?.avatar_url || null));
    });
  }, [league.id, getMembers]);

  return (
    <Card
      className="p-4 cursor-pointer hover:border-primary/40 transition-[border-color,box-shadow,background-color] press hover-lift"
      onClick={onClick}
    >
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-primary/15 flex items-center justify-center shrink-0">
          <Trophy className="w-5 h-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-sm truncate">{league.name}</h3>
          <p className="text-xs text-muted-foreground truncate">
            by {creatorName}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {/* Stacked avatars */}
          <div className="flex -space-x-2">
            {memberAvatars.map((url, i) => (
              <Avatar key={i} className="w-6 h-6 border-2 border-card">
                <AvatarImage src={resolveAvatarUrl(url)} />
                <AvatarFallback className="text-[8px] bg-muted">?</AvatarFallback>
              </Avatar>
            ))}
          </div>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Users className="w-3 h-3" />
            {memberCount}
          </div>
          <ChevronRight className="w-4 h-4 text-muted-foreground" />
        </div>
      </div>
    </Card>
  );
};
