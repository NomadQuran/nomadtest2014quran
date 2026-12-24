/**
 * Chat card for a shared full-surah recitation.
 *
 * Shows the surah, its length and how the sender graded themselves, and opens
 * the shared review session where the listener steps through the ayahs while
 * the recitation plays.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate } from '@/lib/router-compat';
import { AudioLines, Clock, Play } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { surahMap } from '@/data/surahs';
import {
  getSharedRecitation,
  retentionLabel,
  type SharedRecitation,
} from '@/lib/recitationShare';
import { loadCachedSharedRecitation } from '@/lib/sharedRecitationCache';

import { cn } from '@/lib/utils';

interface RecitationMessageCardProps {
  /** The full message body carrying the recitation envelope. */
  recitationId: string;
  isMine: boolean;
  timestamp: string;
}

const formatTime = (seconds: number): string => {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

const RecitationMessageCard: React.FC<RecitationMessageCardProps> = ({
  recitationId,
  isMine,
  timestamp,
}) => {
  const navigate = useNavigate();
  const [shared, setShared] = useState<SharedRecitation | null>(null);
  const [loading, setLoading] = useState(true);
  const [onDevice, setOnDevice] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void getSharedRecitation(recitationId).then(async (row) => {
      if (cancelled) return;
      setShared(row);
      if (row) {
        const cached = await loadCachedSharedRecitation(row.id);
        if (!cancelled) setOnDevice(!!cached);
      }
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [recitationId]);


  if (loading) {
    return (
      <Card className="my-1 p-4 max-w-[88%] bg-card/80">
        <p className="text-xs text-muted-foreground">Loading recitation…</p>
      </Card>
    );
  }

  if (!shared) {
    return (
      <Card className="my-1 p-4 max-w-[88%] bg-card/80">
        <p className="text-xs text-muted-foreground">This recitation is no longer available.</p>
      </Card>
    );
  }

  const surah = surahMap.get(shared.surahNumber);
  const marks = Object.values(shared.marks);
  const pass = marks.filter((m) => m === 'pass').length;
  const review = marks.filter((m) => m === 'review').length;
  const retention = retentionLabel(shared);
  const gone = !!shared.audioDeletedAt && !onDevice && !isMine;

  return (
    <Card
      className={cn(
        'my-1 max-w-[88%] p-4 space-y-3 card-frosted border-primary/30',
        isMine && 'border-primary/50',
      )}
    >
      <div className="flex items-start gap-3">
        <span className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/15 text-primary shrink-0">
          <AudioLines className="w-4 h-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground truncate">
            {surah?.englishName || `Surah ${shared.surahNumber}`}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {isMine ? 'You recited' : `${shared.senderName || 'A friend'} recited`} ·{' '}
            {shared.totalAyahs} ayahs · {formatTime(shared.durationSeconds)}
          </p>
        </div>
      </div>

      {(pass > 0 || review > 0) && (
        <div className="flex flex-wrap gap-2 text-[11px]">
          <span className="px-2 py-1 rounded-full bg-primary/15 text-primary font-medium">
            {pass} passed
          </span>
          <span className="px-2 py-1 rounded-full bg-destructive/15 text-destructive font-medium">
            {review} need review
          </span>
        </div>
      )}

      {(retention || onDevice) && (
        <p className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
          <Clock className="w-3 h-3" />
          {onDevice ? 'Saved on this device' : retention}
        </p>
      )}

      {gone ? (
        <p className="text-[11px] text-muted-foreground">
          This recitation has expired and is no longer available.
        </p>
      ) : (
        <Button
          size="sm"
          className="rounded-full w-full"
          onClick={() => navigate(`/recitation/${shared.id}`)}
        >
          <Play className="w-3.5 h-3.5 mr-1.5" /> Open review session
        </Button>
      )}


      <p className="text-[10px] text-muted-foreground">
        {new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </p>
    </Card>
  );
};

export default RecitationMessageCard;
