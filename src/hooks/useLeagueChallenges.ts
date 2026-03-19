import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface LeagueChallenge {
  id: string;
  league_id: string;
  created_by: string;
  surah_number: number;
  deadline: string;
  created_at: string;
  status: string;
}

export interface ChallengeProgress {
  user_id: string;
  username: string | null;
  avatar_url: string | null;
  totalAyahs: number;
  memorizedCount: number;
  avgLevel: number;
  score: number;
}

export const useLeagueChallenges = (leagueId: string, userId: string | undefined) => {
  const [challenge, setChallenge] = useState<LeagueChallenge | null>(null);
  const [progress, setProgress] = useState<ChallengeProgress[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchActiveChallenge = useCallback(async () => {
    if (!leagueId) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('league_challenges')
        .select('*')
        .eq('league_id', leagueId)
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;

      // Check if expired
      if (data && new Date(data.deadline) < new Date()) {
        // Mark as expired
        await supabase
          .from('league_challenges')
          .update({ status: 'completed' } as any)
          .eq('id', data.id);
        setChallenge({ ...data, status: 'completed' });
      } else {
        setChallenge(data);
      }
    } catch (err) {
      console.error('Error fetching challenge:', err);
    } finally {
      setLoading(false);
    }
  }, [leagueId]);

  useEffect(() => {
    fetchActiveChallenge();
  }, [fetchActiveChallenge]);

  const createChallenge = async (surahNumber: number, days: number) => {
    if (!userId) return { error: new Error('Not authenticated') };

    const deadline = new Date();
    deadline.setDate(deadline.getDate() + days);

    try {
      const { error } = await supabase
        .from('league_challenges')
        .insert({
          league_id: leagueId,
          created_by: userId,
          surah_number: surahNumber,
          deadline: deadline.toISOString(),
        } as any);

      if (error) throw error;
      await fetchActiveChallenge();
      return { error: null };
    } catch (error) {
      return { error };
    }
  };

  const fetchProgress = useCallback(async (surahNumber: number, totalAyahs: number, memberUserIds: string[]) => {
    if (memberUserIds.length === 0) return;

    try {
      // Get memorization progress for this surah for all members
      const { data: memData, error: memError } = await supabase
        .from('memorization_progress')
        .select('user_id, ayah_number, level')
        .eq('surah_number', surahNumber)
        .in('user_id', memberUserIds);

      if (memError) throw memError;

      // Get profiles
      const { data: profiles, error: profError } = await supabase
        .from('profiles')
        .select('id, username, avatar_url')
        .in('id', memberUserIds);

      if (profError) throw profError;

      const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);

      // Group by user
      const userProgress = new Map<string, { levels: number[]; count: number }>();
      memData?.forEach(row => {
        const existing = userProgress.get(row.user_id) || { levels: [], count: 0 };
        existing.levels.push(row.level);
        existing.count++;
        userProgress.set(row.user_id, existing);
      });

      // Calculate scores: avg level across ALL ayahs (unmemorized = 0)
      // Max score = 100 (all ayahs at level 10)
      const results: ChallengeProgress[] = memberUserIds.map(uid => {
        const prog = userProgress.get(uid);
        const profile = profileMap.get(uid);
        const totalLevel = prog?.levels.reduce((sum, l) => sum + l, 0) || 0;
        const avgLevel = totalAyahs > 0 ? totalLevel / totalAyahs : 0;
        const score = Math.round((avgLevel / 10) * 100);

        return {
          user_id: uid,
          username: profile?.username || null,
          avatar_url: profile?.avatar_url || null,
          totalAyahs,
          memorizedCount: prog?.count || 0,
          avgLevel: Math.round(avgLevel * 10) / 10,
          score,
        };
      });

      results.sort((a, b) => b.score - a.score);
      setProgress(results);
    } catch (err) {
      console.error('Error fetching challenge progress:', err);
    }
  }, []);

  const deleteChallenge = async (challengeId: string) => {
    try {
      const { error } = await supabase
        .from('league_challenges')
        .delete()
        .eq('id', challengeId);
      if (error) throw error;
      setChallenge(null);
      setProgress([]);
      return { error: null };
    } catch (error) {
      return { error };
    }
  };

  return {
    challenge,
    progress,
    loading,
    createChallenge,
    fetchProgress,
    deleteChallenge,
    refetch: fetchActiveChallenge,
  };
};
