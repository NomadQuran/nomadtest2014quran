import { supabase } from '@/integrations/supabase/client';
import { checkSuspiciousActivity } from '@/lib/checkSuspiciousActivity.functions';

// Track answer timestamps during a session
let answerTimestamps: number[] = [];
let sessionStartTime: number = 0;

export const startSessionTracking = () => {
  answerTimestamps = [];
  sessionStartTime = Date.now();
};

export const recordAnswer = () => {
  answerTimestamps.push(Date.now());
};

export const reportSession = async (sessionXP: number, correctCount: number, totalCount: number) => {
  if (answerTimestamps.length < 5) return; // Not enough data

  try {
    const sessionDuration = Date.now() - sessionStartTime;
    
    const data = await checkSuspiciousActivity({
      data: {
        answerTimestamps,
        sessionXP,
        sessionDuration,
        correctCount,
        totalCount,
      },
    });

    if (data?.banned) {
      // Force sign out banned users
      await supabase.auth.signOut();
      window.location.href = '/auth?banned=true';
    }
  } catch (err) {
    // Silent fail - don't block the user experience for monitoring
    console.error('Session report error:', err);
  }
};

export const checkBanStatus = async (userId: string): Promise<boolean> => {
  const { data } = await supabase
    .from('banned_users')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle();
  return !!data;
};
