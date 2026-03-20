import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface ActiveChallenge {
  id: string;
  league_id: string;
  league_name: string;
  surah_number: number;
  deadline: string;
}

/**
 * Fetches active league challenges for the current user across all their leagues.
 * Used to show "Practice for Challenge" buttons on surah cards in the learn page.
 */
export const useActiveChallenges = (userId: string | undefined) => {
  const [activeChallenges, setActiveChallenges] = useState<ActiveChallenge[]>([]);

  useEffect(() => {
    if (!userId) {
      setActiveChallenges([]);
      return;
    }

    const fetchChallenges = async () => {
      try {
        // Get user's leagues
        const { data: memberships, error: memError } = await supabase
          .from('league_members')
          .select('league_id')
          .eq('user_id', userId);

        if (memError || !memberships?.length) return;

        const leagueIds = memberships.map(m => m.league_id);

        // Get active challenges for those leagues
        const { data: challenges, error: chalError } = await supabase
          .from('league_challenges')
          .select('id, league_id, surah_number, deadline')
          .in('league_id', leagueIds)
          .eq('status', 'active');

        if (chalError || !challenges?.length) return;

        // Filter out expired ones
        const now = new Date();
        const active = challenges.filter(c => new Date(c.deadline) > now);

        if (active.length === 0) {
          setActiveChallenges([]);
          return;
        }

        // Get league names
        const { data: leagues } = await supabase
          .from('friend_leagues')
          .select('id, name')
          .in('id', active.map(c => c.league_id));

        const leagueMap = new Map(leagues?.map(l => [l.id, l.name]) || []);

        setActiveChallenges(active.map(c => ({
          id: c.id,
          league_id: c.league_id,
          league_name: leagueMap.get(c.league_id) || 'League',
          surah_number: c.surah_number,
          deadline: c.deadline,
        })));
      } catch (err) {
        console.error('Error fetching active challenges:', err);
      }
    };

    fetchChallenges();
  }, [userId]);

  const getChallengeBySurah = (surahNumber: number): ActiveChallenge | undefined => {
    return activeChallenges.find(c => c.surah_number === surahNumber);
  };

  return { activeChallenges, getChallengeBySurah };
};
