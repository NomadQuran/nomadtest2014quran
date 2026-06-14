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
      data-opc="friends-league"
      className="p-4 cursor-pointer hover:border-primary/40 transition-all active:scale-[0.98] border"
      onClick={onClick}
      style={{
        backgroundColor: 'hsl(var(--friends-studio-lg-bg) / calc(0.95 * var(--opacity-friends-league, 1)))',
        borderColor: 'hsl(var(--friends-studio-lg-border) / calc(0.6 * var(--opacity-friends-league, 1)))',
      }}
    >
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={{
          backgroundColor: 'hsl(var(--friends-studio-lg-icon-bg) / 0.25)',
        }}>
          <Trophy className="w-5 h-5" style={{ color: 'hsl(var(--friends-studio-lg-icon))' }} />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-sm truncate" style={{ color: 'hsl(var(--friends-studio-lg-name))' }}>{league.name}</h3>
          <p className="text-xs truncate" style={{ color: 'hsl(var(--friends-studio-lg-meta))' }}>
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
          <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full" style={{
            backgroundColor: 'hsl(var(--friends-studio-lg-badge-bg) / 0.5)',
            color: 'hsl(var(--friends-studio-lg-badge-text))',
          }}>
            <Users className="w-3 h-3" />
            {memberCount}
          </span>
          <ChevronRight className="w-4 h-4" style={{ color: 'hsl(var(--friends-studio-lg-meta))' }} />
        </div>
      </div>
    </Card>
  );
};
