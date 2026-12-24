/**
 * Banner shown at the top of the Friends page when one or more active
 * Halaqa sessions exist in the user's leagues. Tapping joins the session.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Link } from '@/lib/router-compat';
import { Radio, Users } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useActiveHalaqasForLeagues } from '@/hooks/useHalaqa';
import { surahMap } from '@/data/surahs';
import { supabase } from '@/integrations/supabase/client';

interface HalaqaActiveBannerProps {
  leagueIds: string[];
  leagueNamesById?: Map<string, string> | undefined;
}

export const HalaqaActiveBanner: React.FC<HalaqaActiveBannerProps> = ({ leagueIds, leagueNamesById }) => {
  const sessions = useActiveHalaqasForLeagues(leagueIds);

  // Live participant counts per session.
  const [counts, setCounts] = useState<Map<string, number>>(new Map());
  const sessionIdsKey = sessions.map((s) => s.id).sort().join(',');

  useEffect(() => {
    if (sessions.length === 0) {
      setCounts(new Map());
      return;
    }
    let cancelled = false;
    const ids = sessions.map((s) => s.id);

    const load = async () => {
      const { data } = await supabase
        .from('halaqa_participants')
        .select('session_id')
        .in('session_id', ids)
        .is('left_at', null);
      if (cancelled) return;
      const map = new Map<string, number>();
      (data ?? []).forEach((row: any) => {
        map.set(row.session_id, (map.get(row.session_id) ?? 0) + 1);
      });
      setCounts(map);
    };
    load();

    const channel = supabase
      .channel(`halaqa-banner-${sessionIdsKey}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'halaqa_participants' },
        (payload) => {
          const row = (payload.new ?? payload.old) as any;
          if (row && ids.includes(row.session_id)) load();
        }
      )
      .subscribe();
    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionIdsKey]);

  if (sessions.length === 0) return null;

  return (
    <div className="space-y-2 mb-3">
      {sessions.map((session) => {
        const meta = surahMap.get(session.surah_number);
        const leagueName = leagueNamesById?.get(session.league_id) ?? 'Your league';
        return (
          <Link
            key={session.id}
            to={`/halaqa/${session.id}`}
            className="block"
          >
            <Card className="p-3 bg-card/85 backdrop-blur border-destructive/40 hover:border-destructive/70 transition-colors">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center shrink-0">
                  <Radio className="w-5 h-5 text-destructive animate-pulse" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-destructive">
                      Live Halaqa
                    </span>
                    <Badge variant="secondary" className="h-4 text-[10px] gap-1 px-1.5">
                      <Users className="w-2.5 h-2.5" />
                      {counts.get(session.id) ?? 0}
                    </Badge>
                  </div>
                  <p className="text-sm font-medium truncate">
                    {meta?.englishName ?? `Surah ${session.surah_number}`} · {leagueName}
                  </p>
                  <p className="text-xs text-muted-foreground">Tap to join</p>
                </div>
              </div>
            </Card>
          </Link>
        );
      })}
    </div>
  );
};
