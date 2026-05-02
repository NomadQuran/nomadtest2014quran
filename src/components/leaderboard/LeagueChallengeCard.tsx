import { useEffect } from 'react';
import { resolveAvatarUrl } from '@/lib/avatarPresets';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { BookOpen, Clock, Trash2, Target } from 'lucide-react';
import { LeagueChallenge, ChallengeProgress } from '@/hooks/useLeagueChallenges';
import { surahList } from '@/data/surahs';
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

interface LeagueChallengeCardProps {
  challenge: LeagueChallenge;
  progress: ChallengeProgress[];
  currentUserId: string;
  canManage: boolean;
  onDelete: (challengeId: string) => Promise<{ error: unknown }>;
  memberUserIds: string[];
  fetchProgress: (challengeId: string, memberUserIds: string[]) => void;
}

export const LeagueChallengeCard = ({
  challenge,
  progress,
  currentUserId,
  canManage,
  onDelete,
  memberUserIds,
  fetchProgress,
}: LeagueChallengeCardProps) => {
  const surah = surahList.find(s => s.number === challenge.surah_number);
  const isExpired = challenge.status === 'completed' || new Date(challenge.deadline) < new Date();

  const deadline = new Date(challenge.deadline);
  const now = new Date();
  const daysLeft = Math.max(0, Math.ceil((deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));

  useEffect(() => {
    if (memberUserIds.length > 0) {
      fetchProgress(challenge.id, memberUserIds);
    }
  }, [challenge.id, memberUserIds, fetchProgress]);

  return (
    <Card className="overflow-hidden border-primary/20">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-primary" />
              Practice {surah?.englishName || `Surah ${challenge.surah_number}`}
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-1">
              {surah?.name} · {surah?.numberOfAyahs} ayahs · Sessions × Accuracy
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isExpired ? (
              <Badge variant="secondary">Ended</Badge>
            ) : (
              <Badge className="gap-1">
                <Clock className="w-3 h-3" />
                {daysLeft}d left
              </Badge>
            )}
            {canManage && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button size="sm" variant="ghost" className="h-7 w-7 p-0">
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete Challenge?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will remove the challenge for all members.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={() => onDelete(challenge.id)}>Delete</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {progress.every(p => p.sessions === 0) ? (
            <p className="text-center text-muted-foreground py-3 text-sm">
              No practice sessions yet. Go to Learn → {surah?.englishName} to start!
            </p>
          ) : (
            progress
              .filter(p => p.sessions > 0)
              .map((p, index) => (
              <div
                key={p.user_id}
                className={`flex items-center gap-3 p-2 rounded-lg ${
                  p.user_id === currentUserId ? 'bg-primary/10' : ''
                }`}
              >
                <span className={`w-5 text-center font-bold text-xs ${
                  index === 0 ? 'text-yellow-500' :
                  index === 1 ? 'text-gray-400' :
                  index === 2 ? 'text-amber-600' : 'text-muted-foreground'
                }`}>
                  {index + 1}
                </span>
                <Avatar className="w-7 h-7">
                  <AvatarImage src={resolveAvatarUrl(p.avatar_url)} />
                  <AvatarFallback className="text-xs">
                    {p.username?.[0]?.toUpperCase() || '?'}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm truncate">{p.username || 'Anonymous'}</span>
                    <span className="text-xs font-medium text-primary">{p.score}pts</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Progress value={Math.min(p.accuracy, 100)} className="h-1.5 flex-1" />
                    <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                      {p.sessions} sess · {p.accuracy}%
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
};
