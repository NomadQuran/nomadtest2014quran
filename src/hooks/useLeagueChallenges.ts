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
  sessions: number;
  totalCorrect: number;
  totalQuestions: number;
  accuracy: number;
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

  const fetchProgress = useCallback(async (challengeId: string, memberUserIds: string[]) => {
    if (memberUserIds.length === 0) return;

    try {
      // Get scores from league_challenge_scores
      const { data: scoreData, error: scoreError } = await supabase
        .from('league_challenge_scores')
        .select('user_id, sessions_completed, total_correct, total_questions, score')
        .eq('challenge_id', challengeId)
        .in('user_id', memberUserIds);

      if (scoreError) throw scoreError;

      // Get profiles
      const { data: profiles, error: profError } = await supabase
        .from('profiles')
        .select('id, username, avatar_url')
        .in('id', memberUserIds);

      if (profError) throw profError;

      const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);
      const scoreMap = new Map(scoreData?.map(s => [s.user_id, s]) || []);

      const results: ChallengeProgress[] = memberUserIds.map(uid => {
        const score = scoreMap.get(uid);
        const profile = profileMap.get(uid);
        const accuracy = score && score.total_questions > 0
          ? Math.round((score.total_correct / score.total_questions) * 100)
          : 0;

        return {
          user_id: uid,
          username: profile?.username || null,
          avatar_url: profile?.avatar_url || null,
          sessions: score?.sessions_completed || 0,
          totalCorrect: score?.total_correct || 0,
          totalQuestions: score?.total_questions || 0,
          accuracy,
          score: score?.score || 0,
        };
      });

      results.sort((a, b) => b.score - a.score);
      setProgress(results);
    } catch (err) {
      console.error('Error fetching challenge progress:', err);
    }
  }, []);

  // Submit a practice session result
  const submitSessionResult = useCallback(async (challengeId: string, correct: number, total: number) => {
    if (!userId) return;

    try {
      // Fetch existing score
      const { data: existing } = await supabase
        .from('league_challenge_scores')
        .select('*')
        .eq('challenge_id', challengeId)
        .eq('user_id', userId)
        .maybeSingle();

      const newSessions = (existing?.sessions_completed || 0) + 1;
      const newCorrect = (existing?.total_correct || 0) + correct;
      const newTotal = (existing?.total_questions || 0) + total;
      const accuracy = newTotal > 0 ? newCorrect / newTotal : 0;
      // Score = sessions × accuracy × 10 (max meaningful score grows with practice)
      const newScore = Math.round(newSessions * accuracy * 10);

      const { error } = await supabase
        .from('league_challenge_scores')
        .upsert({
          challenge_id: challengeId,
          user_id: userId,
          sessions_completed: newSessions,
          total_correct: newCorrect,
          total_questions: newTotal,
          score: newScore,
        } as any, { onConflict: 'challenge_id,user_id' });

      if (error) throw error;
    } catch (err) {
      console.error('Error submitting session result:', err);
    }
  }, [userId]);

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
    submitSessionResult,
    deleteChallenge,
    refetch: fetchActiveChallenge,
  };
};
