/**
 * Halaqa: live, leader-driven group reading sessions inside a league.
 *
 * Architecture
 * ────────────
 *  • The leader is the only writer to `halaqa_sessions`. Followers only read.
 *  • Realtime broadcasts UPDATE row → all subscribed clients receive the new
 *    state and re-render: same surah, same ayah, same play/pause state.
 *  • Audio sync is **event-driven**, not position-driven: when the leader
 *    changes ayah or toggles play/pause, every follower receives the event
 *    and re-issues the same `playAyah` call locally. The reciter file is
 *    identical across devices so members hear the same recitation in near
 *    real-time (small network jitter, no lipsync — matches real halaqa).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export type HalaqaContentType = 'quran' | 'hisn';

export interface HalaqaSession {
  id: string;
  league_id: string;
  leader_id: string;
  /**
   * For content_type='quran': the surah number (1–114).
   * For content_type='hisn': the Hisn al-Muslim chapter id.
   */
  surah_number: number;
  /**
   * For content_type='quran': the current ayah (1-based).
   * For content_type='hisn': the 1-based dua position within the chapter.
   */
  current_ayah: number;
  reciter_id: string;
  is_playing: boolean;
  playback_position: number;
  playback_started_at: string | null;
  status: 'active' | 'ended';
  content_type: HalaqaContentType;
  started_at: string;
  ended_at: string | null;
  updated_at: string;
}

export interface HalaqaParticipantRow {
  id: string;
  session_id: string;
  user_id: string;
  joined_at: string;
  left_at: string | null;
}

/**
 * Subscribe to all *active* halaqa sessions in a list of leagues. Used by
 * the global banner to surface live halaqas the user can join.
 */
export const useActiveHalaqasForLeagues = (leagueIds: string[]) => {
  const [sessions, setSessions] = useState<HalaqaSession[]>([]);
  const idsKey = leagueIds.slice().sort().join(',');

  useEffect(() => {
    let cancelled = false;
    if (leagueIds.length === 0) {
      setSessions([]);
      return;
    }

    const load = async () => {
      const { data, error } = await supabase
        .from('halaqa_sessions')
        .select('*')
        .in('league_id', leagueIds)
        .eq('status', 'active')
        .order('started_at', { ascending: false });
      if (cancelled) return;
      if (!error && data) setSessions(data as HalaqaSession[]);
    };
    load();

    const channel = supabase
      .channel(`halaqa-active-${idsKey}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'halaqa_sessions' },
        (payload) => {
          const row =
            (payload.new as HalaqaSession | undefined) ??
            (payload.old as HalaqaSession | undefined);
          if (!row || !leagueIds.includes(row.league_id)) return;
          // Refresh on any change in any subscribed league. Cheap and reliable.
          load();
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey]);

  return sessions;
};

/**
 * Live state for a single halaqa session (the page-level hook).
 * Subscribes to the session row + participants and exposes leader-only
 * mutations (no-ops for non-leaders).
 */
export const useHalaqa = (sessionId: string | null, currentUserId: string | undefined) => {
  const [session, setSession] = useState<HalaqaSession | null>(null);
  const [participants, setParticipants] = useState<HalaqaParticipantRow[]>([]);
  const [loading, setLoading] = useState<boolean>(!!sessionId);
  const sessionRef = useRef<HalaqaSession | null>(null);
  sessionRef.current = session;

  // Coalesced write queue (leader only). Rapid taps merge into one trailing
  // write; while writes are unconfirmed we ignore realtime echoes of our own
  // older state so the ayah never jumps backwards.
  const queuedPatch = useRef<Partial<HalaqaSession>>({});
  const hasPendingWrites = useRef(false);
  const flushing = useRef(false);

  const flushQueue = useCallback(async () => {
    if (flushing.current) return;
    flushing.current = true;
    try {
      while (Object.keys(queuedPatch.current).length > 0) {
        const sid = sessionRef.current?.id;
        if (!sid) break;
        const patch = queuedPatch.current;
        queuedPatch.current = {};
        const { error } = await supabase.from('halaqa_sessions').update(patch).eq('id', sid);
        if (error) console.error('Halaqa updateLeaderState failed:', error);
      }
    } finally {
      flushing.current = false;
      if (Object.keys(queuedPatch.current).length === 0) hasPendingWrites.current = false;
    }
  }, []);



  // ── Initial load + realtime ─────────────────────────────────────────
  useEffect(() => {
    if (!sessionId) {
      setSession(null);
      setParticipants([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    (async () => {
      const [{ data: s }, { data: ps }] = await Promise.all([
        supabase.from('halaqa_sessions').select('*').eq('id', sessionId).maybeSingle(),
        supabase.from('halaqa_participants').select('*').eq('session_id', sessionId).is('left_at', null),
      ]);
      if (cancelled) return;
      setSession((s ?? null) as HalaqaSession | null);
      setParticipants((ps ?? []) as HalaqaParticipantRow[]);
      setLoading(false);
    })();

    const channel = supabase
      .channel(`halaqa-${sessionId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'halaqa_sessions', filter: `id=eq.${sessionId}` },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            setSession(null);
            return;
          }
          // While the leader has unconfirmed local writes in flight, our own
          // optimistic state is newer than anything echoed back. Applying the
          // echo would visibly bounce the ayah backwards during fast skipping.
          if (hasPendingWrites.current) return;
          setSession(payload.new as HalaqaSession);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'halaqa_participants', filter: `session_id=eq.${sessionId}` },
        () => {
          // Re-pull active participants on any participant change.
          supabase
            .from('halaqa_participants')
            .select('*')
            .eq('session_id', sessionId)
            .is('left_at', null)
            .then(({ data }) => {
              if (!cancelled) setParticipants((data ?? []) as HalaqaParticipantRow[]);
            });
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [sessionId]);

  const isLeader = !!session && !!currentUserId && session.leader_id === currentUserId;

  // ── Auto-join as participant on mount ───────────────────────────────
  useEffect(() => {
    if (!session || !currentUserId || session.status !== 'active') return;
    let cancelled = false;
    (async () => {
      // Upsert (re-join) if missing or previously left.
      await supabase
        .from('halaqa_participants')
        .upsert(
          { session_id: session.id, user_id: currentUserId, left_at: null },
          { onConflict: 'session_id,user_id' }
        );
      if (cancelled) return;
    })();
    return () => {
      cancelled = true;
    };
  }, [session?.id, session?.status, currentUserId]);

  // ── Leader-only mutations ───────────────────────────────────────────
  // Rapid taps (fast ayah skipping) are coalesced into a single trailing
  // write so out-of-order responses can never rewind the session state.
  const updateLeaderState = useCallback(
    (patch: Partial<HalaqaSession>) => {
      if (!sessionRef.current || !isLeader) return;
      // Optimistic local update so the leader's UI feels instant.
      setSession((prev) => (prev ? ({ ...prev, ...patch } as HalaqaSession) : prev));
      queuedPatch.current = { ...queuedPatch.current, ...patch };
      hasPendingWrites.current = true;
      void flushQueue();
    },
    [isLeader, flushQueue]
  );


  const setSurah = useCallback(
    (surahNumber: number, ayah: number = 1) =>
      updateLeaderState({ surah_number: surahNumber, current_ayah: ayah, is_playing: false, playback_position: 0, playback_started_at: null }),
    [updateLeaderState]
  );

  /**
   * Switch the halaqa to a different content source (e.g. Hisn chapter or
   * a Quran surah). Resets dua/ayah position to 1 and stops playback so
   * followers don't continue hearing audio from the previous content.
   */
  const setContent = useCallback(
    (params: { content_type: HalaqaContentType; surah_number: number; ayah?: number | undefined }) =>
      updateLeaderState({
        content_type: params.content_type,
        surah_number: params.surah_number,
        current_ayah: params.ayah ?? 1,
        is_playing: false,
        playback_position: 0,
        playback_started_at: null,
      }),
    [updateLeaderState]
  );

  const setAyah = useCallback(
    (ayah: number) => updateLeaderState({ current_ayah: ayah, playback_position: 0, playback_started_at: new Date().toISOString() }),
    [updateLeaderState]
  );

  const setPlaying = useCallback(
    (playing: boolean) =>
      updateLeaderState({
        is_playing: playing,
        playback_started_at: playing ? new Date().toISOString() : null,
      }),
    [updateLeaderState]
  );

  const setReciter = useCallback(
    (reciter_id: string) => updateLeaderState({ reciter_id }),
    [updateLeaderState]
  );

  const endSession = useCallback(async () => {
    if (!session || !isLeader) return;
    await supabase
      .from('halaqa_sessions')
      .update({ status: 'ended', ended_at: new Date().toISOString(), is_playing: false })
      .eq('id', session.id);
  }, [session, isLeader]);

  // ── Follower: leave participation (does not end the session) ────────
  const leave = useCallback(async () => {
    if (!session || !currentUserId) return;
    await supabase
      .from('halaqa_participants')
      .update({ left_at: new Date().toISOString() })
      .eq('session_id', session.id)
      .eq('user_id', currentUserId);
  }, [session, currentUserId]);

  return {
    session,
    participants,
    isLeader,
    loading,
    setSurah,
    setContent,
    setAyah,
    setPlaying,
    setReciter,
    endSession,
    leave,
  };
};

/**
 * Helper: start a new halaqa session (admin/leader only — RLS enforces).
 * Returns the new session id on success.
 */
export async function startHalaqa(opts: {
  leagueId: string;
  leaderId: string;
  /** Surah number for Quran, or Hisn chapter id for hisn. */
  surahNumber: number;
  reciterId: string;
  contentType?: HalaqaContentType | undefined;
  /**
   * Optional starting position:
   *   • Quran  → ayah number within the surah (1-based)
   *   • Hisn   → dua position within the chapter (1-based)
   * Defaults to 1.
   */
  startAyah?: number | undefined;
}): Promise<{ sessionId?: string | undefined; error?: Error | undefined }> {
  // First end any existing active sessions for this league led by this user
  // (prevents zombies if the leader navigates away without ending).
  await supabase
    .from('halaqa_sessions')
    .update({ status: 'ended', ended_at: new Date().toISOString(), is_playing: false })
    .eq('league_id', opts.leagueId)
    .eq('leader_id', opts.leaderId)
    .eq('status', 'active');

  const { data, error } = await supabase
    .from('halaqa_sessions')
    .insert({
      league_id: opts.leagueId,
      leader_id: opts.leaderId,
      surah_number: opts.surahNumber,
      current_ayah: Math.max(1, Math.floor(opts.startAyah ?? 1)),
      reciter_id: opts.reciterId,
      content_type: opts.contentType ?? 'quran',
    })
    .select('id')
    .single();

  if (error || !data) return { error: error as Error };

  // Auto-join leader as a participant so they appear in the count.
  await supabase
    .from('halaqa_participants')
    .insert({ session_id: data.id, user_id: opts.leaderId });

  return { sessionId: data.id };
}
