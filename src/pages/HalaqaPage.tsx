/**
 * Halaqa: live group reading session.
 *
 * Both the leader and followers render this page. Differences:
 *  • Leader sees prev/next ayah buttons, play/pause, surah picker, "End".
 *  • Followers see the same ayah card and hear the same audio (event-driven
 *    sync), plus a "Re-sync to leader" pill if they've drifted (soft follow).
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { resolveAvatarUrl } from '@/lib/avatarPresets';
import { useNavigate, useParams } from '@/lib/router-compat';
import { ArrowLeft, ChevronLeft, ChevronRight, Pause, Play, Users, X, Radio } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useAuth } from '@/hooks/useAuth';
import { useHalaqa } from '@/hooks/useHalaqa';
import { useQuranData } from '@/hooks/useQuranData';
import { useQuran } from '@/context/QuranContext';
import { surahList, surahMap } from '@/data/surahs';
import { reciters } from '@/data/reciters';
import { getQuranComAyahUrl } from '@/lib/quranComTimings';
import { hisnAlMuslim } from '@/data/hisnAlMuslim';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { buildTajweedForSurah, prefetchTajweedData } from '@/lib/tajweedOverlay';
import { useTajweedRender } from '@/hooks/useTajweedRender';

interface ParticipantProfile {
  id: string;
  username: string | null;
  avatar_url: string | null;
}

const HalaqaPage: React.FC = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    selectedEdition,
    useTajweed,
    showTranslation,
    showTransliteration,
    arabicFontSize,
    tajweedFontSize,
  } = useQuran();
  const { render: renderTajweed } = useTajweedRender();

  const {
    session,
    participants,
    isLeader,
    loading,
    setSurah,
    setContent,
    setAyah,
    setPlaying,
    endSession,
    leave,
  } = useHalaqa(sessionId ?? null, user?.id);

  const isHisn = session?.content_type === 'hisn';

  const { fetchSurah } = useQuranData();

  // ── Surah text loading (respects user's tajweed/transliteration prefs) ──
  const [ayahsData, setAyahsData] = useState<
    {
      number: number;
      plainArabic: string;
      tajweedHtml: string;
      hasTajweed: boolean;
      translation: string;
      transliteration: string;
    }[]
  >([]);
  const [textLoading, setTextLoading] = useState(false);

  // Prefetch tajweed when enabled (Quran content only)
  useEffect(() => {
    if (!isHisn && session?.surah_number && useTajweed) {
      prefetchTajweedData(session.surah_number);
    }
  }, [session?.surah_number, useTajweed, isHisn]);

  // ── Hisn al-Muslim chapter (instant, local data) ─────────────────────
  const hisnChapter = useMemo(() => {
    if (!isHisn || !session) return null;
    return hisnAlMuslim.find((c) => c.id === session.surah_number) ?? null;
  }, [isHisn, session?.surah_number]);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;

    // ── Hisn path: build ayahsData synchronously from the chapter ──────
    // For hisn, "ayah number" is the 1-based dua position within the chapter.
    if (isHisn) {
      setTextLoading(false);
      if (!hisnChapter) {
        setAyahsData([]);
        return;
      }
      setAyahsData(
        hisnChapter.duas.map((dua, idx) => ({
          number: idx + 1,
          plainArabic: dua.arabic,
          tajweedHtml: dua.arabic,
          hasTajweed: false,
          translation: dua.translation,
          transliteration: dua.transliteration,
        }))
      );
      return () => {
        cancelled = true;
      };
    }

    // ── Quran path ─────────────────────────────────────────────────────
    setTextLoading(true);
    setAyahsData([]);

    const lang = selectedEdition?.languageCode || 'en';
    fetchSurah(session.surah_number, false, lang, selectedEdition, { skipTransliteration: false })
      .then(async (data) => {
        if (cancelled || !data) return;

        const translationByAyah = new Map(data.translation.map((a) => [a.numberInSurah, a.text] as const));
        const transliterationByAyah = new Map(
          data.transliteration.map((a) => [a.numberInSurah, a.text] as const)
        );

        const initial = data.arabic.map((a) => ({
          number: a.numberInSurah,
          plainArabic: a.text,
          tajweedHtml: a.text,
          hasTajweed: false,
          translation: translationByAyah.get(a.numberInSurah) || '',
          transliteration: transliterationByAyah.get(a.numberInSurah) || '',
        }));
        if (!cancelled) setAyahsData(initial);

        // Build tajweed overlay if enabled
        if (useTajweed) {
          const kfgqpcAyahs = data.arabic.map((a) => ({ verse: a.numberInSurah, text: a.text }));
          const tajweedMap = await buildTajweedForSurah(session.surah_number, kfgqpcAyahs);
          if (cancelled || tajweedMap.size === 0) return;
          setAyahsData((prev) =>
            prev.map((ayah) => {
              const html = tajweedMap.get(ayah.number);
              return html ? { ...ayah, tajweedHtml: html, hasTajweed: true } : ayah;
            })
          );
        }
      })
      .finally(() => {
        if (!cancelled) setTextLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [session?.surah_number, selectedEdition, fetchSurah, useTajweed, isHisn, hisnChapter]);

  // ── Soft follow: track if user has drifted from leader's ayah ────────
  // Followers can scroll their own ayah; we show a pill to re-sync when
  // the local view differs from the leader's.
  const [localAyah, setLocalAyah] = useState<number | null>(null);

  useEffect(() => {
    // When leader moves, followers without a local override mirror immediately.
    if (!session) return;
    if (!isLeader && localAyah == null) {
      // Leader moved — nothing to do, the displayed ayah is session.current_ayah.
      return;
    }
  }, [session?.current_ayah, isLeader, localAyah, session]);

  const displayedAyah = isLeader
    ? session?.current_ayah ?? 1
    : localAyah ?? session?.current_ayah ?? 1;

  const isOutOfSync = !isLeader && localAyah !== null && localAyah !== session?.current_ayah;

  // ── Audio engine (self-contained, separate from global AudioContext) ─
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [audioPlaying, setAudioPlaying] = useState(false);

  useEffect(() => {
    const el = new Audio();
    el.preload = 'auto';
    audioRef.current = el;
    const onPlay = () => setAudioPlaying(true);
    const onPause = () => setAudioPlaying(false);
    const onEnded = () => {
      setAudioPlaying(false);
      // For the leader: auto-advance to next ayah and keep playing.
      // (Followers receive that update via realtime.)
    };
    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('ended', onEnded);

    return () => {
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('ended', onEnded);
      try { el.pause(); } catch { }
      audioRef.current = null;
    };
  }, []);

  // ── When current ayah audio finishes, leader stops playback ──────────
  // No auto-advance: the leader manually moves to the next ayah.
  useEffect(() => {
    const el = audioRef.current;
    if (!el || !session || !isLeader) return;
    const handleEnded = () => {
      setPlaying(false);
    };
    el.addEventListener('ended', handleEnded);
    return () => el.removeEventListener('ended', handleEnded);
  }, [session, isLeader, setPlaying]);

  // ── Mirror leader's audio state ──────────────────────────────────────
  // The "audio target" is whatever ayah the **session** says is current,
  // even if the follower has scrolled to a different ayah locally — audio
  // always follows the leader so members hear the same recitation.
  const audioUrl = useMemo(() => {
    if (!session) return null;
    if (isHisn) return hisnChapter?.duas[session.current_ayah - 1]?.audioUrl ?? null;
    return getQuranComAyahUrl(session.reciter_id, session.surah_number, session.current_ayah) ?? null;
  }, [session?.current_ayah, session?.surah_number, session?.reciter_id, isHisn, hisnChapter, session]);

  const loadedUrlRef = useRef<string | null>(null);
  const playTokenRef = useRef(0);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !audioUrl) return;

    // Every change invalidates older play attempts, so a burst of fast skips
    // can't leave a stale attempt resuming the wrong ayah (or aborting the new one).
    const token = ++playTokenRef.current;
    const shouldPlay = !!session?.is_playing;

    if (loadedUrlRef.current !== audioUrl) {
      loadedUrlRef.current = audioUrl;
      el.src = audioUrl;
      try { el.load(); } catch { }
    }

    if (!shouldPlay) {
      try { el.pause(); } catch { }
      return;
    }

    let cancelled = false;
    let retried = false;

    const attempt = () => {
      if (cancelled || token !== playTokenRef.current) return;
      const p = el.play();
      p?.catch(() => {
        if (cancelled || token !== playTokenRef.current) return;
        // A fresh load() aborts the pending play(); retry once the new source
        // is actually ready instead of leaving playback silently stopped.
        if (!retried) {
          retried = true;
          el.addEventListener('canplay', attempt, { once: true });
        }
      });
    };

    attempt();

    return () => {
      cancelled = true;
      el.removeEventListener('canplay', attempt);
    };
  }, [audioUrl, session?.is_playing]);


  // ── Participant profiles (avatars + names) ───────────────────────────
  const [profiles, setProfiles] = useState<Map<string, ParticipantProfile>>(new Map());
  useEffect(() => {
    const ids = participants.map((p) => p.user_id);
    if (ids.length === 0) {
      setProfiles(new Map());
      return;
    }
    let cancelled = false;
    supabase
      .from('profiles')
      .select('id, username, avatar_url')
      .in('id', ids)
      .then(({ data }) => {
        if (cancelled || !data) return;
        setProfiles(new Map(data.map((p: any) => [p.id, p as ParticipantProfile])));
      });
    return () => {
      cancelled = true;
    };
  }, [participants]);

  // ── Leave handler ────────────────────────────────────────────────────
  const handleClose = async () => {
    if (isLeader) {
      // Leader closing the page does NOT end the halaqa (per "Leader ends manually").
      // We just navigate away. Leader can use the explicit "End Halaqa" button.
    } else {
      await leave();
    }
    navigate(-1);
  };

  const handleEnd = async () => {
    await endSession();
    toast.success('Halaqa ended');
    navigate(-1);
  };

  // ── UI: surah picker (leader only) ───────────────────────────────────
  const [surahPickerOpen, setSurahPickerOpen] = useState(false);

  const currentAyahData = useMemo(
    () => ayahsData.find((a) => a.number === displayedAyah),
    [ayahsData, displayedAyah]
  );
  const ayahContentRef = useRef<HTMLDivElement | null>(null);
  const ayahTransitionRef = useRef<Animation | null>(null);

  // Keep the card painted during rapid navigation. A subtle opacity settle
  // gives visual continuity without remounting or exposing an empty frame.
  useLayoutEffect(() => {
    const node = ayahContentRef.current;
    if (!node || textLoading || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    ayahTransitionRef.current?.cancel();
    ayahTransitionRef.current = node.animate(
      [{ opacity: 0.9 }, { opacity: 1 }],
      { duration: 90, easing: 'linear', fill: 'both' }
    );

    return () => ayahTransitionRef.current?.cancel();
  }, [session?.surah_number, displayedAyah, textLoading]);

  const surahMeta = !isHisn && session ? surahMap.get(session.surah_number) : null;
  const totalAyahs = isHisn
    ? hisnChapter?.duas.length ?? 0
    : surahMeta?.numberOfAyahs ?? 0;
  const contentTitle = isHisn
    ? hisnChapter?.name ?? `Chapter ${session?.surah_number ?? ''}`
    : surahMeta?.englishName ?? `Surah ${session?.surah_number ?? ''}`;
  const positionLabel = isHisn ? 'Dua' : 'Ayah';

  // ── Loading / not-found states ───────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 bg-background">
        <p className="text-muted-foreground text-center">This Halaqa is no longer available.</p>
        <Button onClick={() => navigate(-1)}>Go back</Button>
      </div>
    );
  }

  if (session.status === 'ended') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 bg-background">
        <Radio className="w-12 h-12 text-muted-foreground" />
        <p className="text-lg font-medium">This Halaqa has ended</p>
        <p className="text-sm text-muted-foreground">Thank you for joining 🤲</p>
        <Button onClick={() => navigate(-1)}>Go back</Button>
      </div>
    );
  }

  return (
    <>
      {/* Background */}
      <div className="fixed inset-0 bg-center -z-10" style={{
        backgroundImage: 'var(--app-background-image)',
        backgroundColor: 'hsl(var(--custom-background))',
        backgroundSize: 'var(--app-background-size, cover)',
        backgroundRepeat: 'var(--app-background-repeat, no-repeat)',
      }} />
      <div className="fixed inset-0 -z-10" style={{
        backgroundColor: `hsl(var(--custom-background) / var(--app-background-overlay, 0))`,
      }} />

      <div className="min-h-screen flex flex-col">
        {/* Header */}
        <div className="flex items-center gap-3 p-4 border-b border-border bg-card/80 backdrop-blur-md sticky top-0 z-20">
          <Button variant="ghost" size="icon" onClick={handleClose} aria-label="Back">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex-1 min-w-0">
            <h1 className="font-semibold truncate flex items-center gap-2">
              <Radio className="w-4 h-4 text-destructive shrink-0 animate-pulse" />
              <span className="truncate capitalize">Halaqa — {contentTitle}</span>
            </h1>
            <p className="text-xs text-muted-foreground truncate">
              {isLeader ? 'You are leading' : 'Following the leader'}
            </p>
          </div>

          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 gap-1 px-2">
                <Users className="w-3.5 h-3.5" />
                <span className="text-xs">{participants.length}</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-sm">
              <DialogHeader>
                <DialogTitle>Listening now ({participants.length})</DialogTitle>
              </DialogHeader>
              <ScrollArea className="max-h-72">
                <div className="space-y-2 pr-2">
                  {participants.map((p) => {
                    const prof = profiles.get(p.user_id);
                    const isThisLeader = p.user_id === session.leader_id;
                    return (
                      <div key={p.id} className="flex items-center gap-3 p-2 rounded-lg bg-card/50">
                        <Avatar className="w-8 h-8">
                          <AvatarImage src={resolveAvatarUrl(prof?.avatar_url)} />
                          <AvatarFallback>{prof?.username?.[0]?.toUpperCase() || '?'}</AvatarFallback>
                        </Avatar>
                        <span className="flex-1 truncate text-sm">{prof?.username || 'Member'}</span>
                        {isThisLeader && <Badge variant="secondary" className="text-[10px]">Leader</Badge>}
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            </DialogContent>
          </Dialog>

          {isLeader && (
            <Button variant="destructive" size="sm" className="h-8 gap-1 px-2" onClick={handleEnd}>
              <X className="w-3.5 h-3.5" />
              <span className="text-xs">End</span>
            </Button>
          )}
        </div>

        {/* Surah / Chapter selector (leader only) */}
        {isLeader && (
          <div className="px-4 py-2 border-b border-border bg-card/40">
            <Dialog open={surahPickerOpen} onOpenChange={setSurahPickerOpen}>
              <DialogTrigger asChild>
                <Button variant="ghost" size="sm" className="w-full justify-between h-9">
                  <span className="text-sm font-medium truncate capitalize">
                    {session.surah_number}. {contentTitle}
                  </span>
                  <span className="text-xs text-muted-foreground shrink-0 ml-2">Tap to change</span>
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>{isHisn ? 'Choose Chapter' : 'Choose Surah'}</DialogTitle>
                </DialogHeader>
                <ScrollArea className="h-[60vh]">
                  <div className="space-y-1 pr-2">
                    {isHisn
                      ? hisnAlMuslim.map((c) => (
                          <button
                            key={c.id}
                            onClick={() => {
                              setSurah(c.id, 1);
                              setLocalAyah(null);
                              setSurahPickerOpen(false);
                            }}
                            className={cn(
                              'w-full flex items-center gap-3 p-2 rounded-lg text-left hover:bg-accent transition-colors',
                              c.id === session.surah_number && 'bg-primary/10'
                            )}
                          >
                            <span className="w-8 text-center text-sm font-bold text-muted-foreground">
                              {c.id}
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate capitalize">{c.name}</p>
                              <p className="text-xs text-muted-foreground truncate font-dua text-right" dir="rtl">{c.arabicName}</p>
                            </div>
                            <span className="text-xs text-muted-foreground">{c.duas.length}</span>
                          </button>
                        ))
                      : surahList.map((s) => (
                          <button
                            key={s.number}
                            onClick={() => {
                              setSurah(s.number, 1);
                              setLocalAyah(null);
                              setSurahPickerOpen(false);
                            }}
                            className={cn(
                              'w-full flex items-center gap-3 p-2 rounded-lg text-left hover:bg-accent transition-colors',
                              s.number === session.surah_number && 'bg-primary/10'
                            )}
                          >
                            <span className="w-8 text-center text-sm font-bold text-muted-foreground">
                              {s.number}
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate">{s.englishName}</p>
                              <p className="text-xs text-muted-foreground truncate">{s.englishNameTranslation}</p>
                            </div>
                            <span className="text-xs text-muted-foreground">{s.numberOfAyahs}</span>
                          </button>
                        ))}
                  </div>
                </ScrollArea>
              </DialogContent>
            </Dialog>
          </div>
        )}

        {/* Out-of-sync pill (followers, soft follow) */}
        {isOutOfSync && (
          <div className="sticky top-[57px] z-10 px-4 py-2 flex justify-center pointer-events-none">
            <Button
              size="sm"
              className="pointer-events-auto h-8 rounded-full shadow-lg gap-1"
              onClick={() => setLocalAyah(null)}
            >
              <Radio className="w-3.5 h-3.5" />
              Re-sync to leader ({positionLabel} {session.current_ayah})
            </Button>
          </div>
        )}

        {/* Main ayah card */}
        <main className="flex-1 flex flex-col items-center justify-center p-4">
          <div className="w-full max-w-xl flex items-center justify-between mb-2 text-xs text-muted-foreground px-1">
            <span>{positionLabel} {displayedAyah} of {totalAyahs}</span>
            {isOutOfSync && <span className="text-primary">Leader at {session.current_ayah}</span>}
          </div>
          <Card className="w-full max-w-xl bg-card/85 backdrop-blur border-border/50 p-6 sm:p-8 min-h-[280px] flex flex-col justify-center">
            {textLoading ? (
              <div className="space-y-4 animate-pulse">
                <div className="h-8 bg-muted/50 rounded" />
                <div className="h-8 bg-muted/50 rounded w-5/6 mx-auto" />
                <div className="h-4 bg-muted/30 rounded mt-6" />
                <div className="h-4 bg-muted/30 rounded w-3/4" />
              </div>
            ) : (
              <div ref={ayahContentRef}>

                {isHisn ? (
                  (() => {
                    const dua = hisnChapter?.duas[displayedAyah - 1];
                    if (!dua) return <p className="text-center text-muted-foreground">...</p>;
                    return (
                      <>
                        {(dua.reference || (dua.repeat && dua.repeat > 1)) && (
                          <div className="flex items-center gap-2 mb-3 flex-wrap">
                            {dua.reference && (
                              <span className="text-xs text-muted-foreground">{dua.reference}</span>
                            )}
                            {dua.repeat && dua.repeat > 1 && (
                              <span className="text-xs bg-accent/20 text-accent-foreground px-2 py-0.5 rounded-full">
                                ×{dua.repeat}
                              </span>
                            )}
                          </div>
                        )}
                        <p
                          className="font-dua leading-loose text-foreground text-right"
                          style={{ fontSize: `${1.5 * arabicFontSize}rem`, direction: 'rtl' }}
                          lang="ar"
                        >
                          {dua.arabic}
                        </p>
                        {dua.transliteration && (
                          <p className="mt-4 text-sm italic leading-relaxed text-muted-foreground">
                            {dua.transliteration}
                          </p>
                        )}
                        {dua.translation && (
                          <p className="mt-4 text-sm leading-relaxed text-foreground/80">
                            {dua.translation}
                          </p>
                        )}
                      </>
                    );
                  })()
                ) : (
                  <>
                    {(() => {
                      const isTajweed = !!(useTajweed && currentAyahData?.hasTajweed);
                      const arabicText = isTajweed
                        ? currentAyahData?.tajweedHtml ?? ''
                        : currentAyahData?.plainArabic ?? '';
                      const fontSizeRem = isTajweed
                        ? `${2.1 * tajweedFontSize}rem`
                        : `${2.1 * arabicFontSize}rem`;
                      return isTajweed ? (
                        <div
                          className="tajweed-text text-center block"
                          style={{ fontSize: fontSizeRem, direction: 'rtl', maxWidth: '100%' }}
                          lang="ar"
                          dangerouslySetInnerHTML={{ __html: renderTajweed(arabicText, session?.surah_number) || '...' }}
                        />
                      ) : (
                        <p
                          className="text-right leading-loose font-arabic"
                          style={{ fontSize: fontSizeRem, direction: 'rtl' }}
                          lang="ar"
                        >
                          {arabicText || '...'}
                        </p>
                      );
                    })()}

                    {showTransliteration && currentAyahData?.transliteration && (
                      <p
                        className="mt-4 text-sm italic leading-relaxed text-center"
                        style={{ color: 'hsl(var(--custom-transliteration-text))' }}
                      >
                        {currentAyahData.transliteration}
                      </p>
                    )}

                    {showTranslation && currentAyahData?.translation && (
                      <p className="mt-6 text-base leading-relaxed text-foreground/90">
                        {currentAyahData.translation}
                      </p>
                    )}
                  </>
                )}
              </div>

            )}
          </Card>

          {/* Audio enable nudge for followers (handles autoplay block) */}
          {!isLeader && session.is_playing && !audioPlaying && (
            <Button
              size="sm"
              variant="outline"
              className="mt-4 gap-2"
              onClick={() => audioRef.current?.play().catch(() => {})}
            >
              <Play className="w-4 h-4" />
              Tap to hear leader
            </Button>
          )}
        </main>

        {/* Bottom controls */}
        <div className="sticky bottom-0 z-10 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 pointer-events-none">
          <div className="pointer-events-auto mx-auto w-fit flex items-center justify-center gap-3 rounded-full border border-border/50 bg-card/50 backdrop-blur-xl shadow-lg px-3 py-2">
            {isLeader ? (
              <>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-11 w-11 rounded-full"
                  disabled={(session.current_ayah ?? 1) <= 1}
                  onClick={() => setAyah(Math.max(1, (session.current_ayah ?? 1) - 1))}
                  aria-label="Previous ayah"
                >
                  <ChevronLeft className="w-5 h-5" />
                </Button>

                <Button
                  size="icon"
                  className="h-14 w-14 rounded-full"
                  onClick={() => setPlaying(!session.is_playing)}
                  aria-label={session.is_playing ? 'Pause' : 'Play'}
                >
                  {session.is_playing ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
                </Button>

                <Button
                  variant="outline"
                  size="icon"
                  className="h-11 w-11 rounded-full"
                  disabled={(session.current_ayah ?? 1) >= totalAyahs}
                  onClick={() => setAyah(Math.min(totalAyahs, (session.current_ayah ?? 1) + 1))}
                  aria-label="Next ayah"
                >
                  <ChevronRight className="w-5 h-5" />
                </Button>
              </>
            ) : (
              <>
                {/* Soft-follow controls for followers */}
                <Button
                  variant="outline"
                  size="icon"
                  className="h-11 w-11 rounded-full"
                  disabled={displayedAyah <= 1}
                  onClick={() => setLocalAyah(Math.max(1, displayedAyah - 1))}
                  aria-label="Previous ayah"
                >
                  <ChevronLeft className="w-5 h-5" />
                </Button>
                <div className="text-xs text-muted-foreground px-2 text-center">
                  {audioPlaying ? '🔊 Hearing leader' : session.is_playing ? 'Tap above to enable audio' : 'Audio paused'}
                </div>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-11 w-11 rounded-full"
                  disabled={displayedAyah >= totalAyahs}
                  onClick={() => setLocalAyah(Math.min(totalAyahs, displayedAyah + 1))}
                  aria-label="Next ayah"
                >
                  <ChevronRight className="w-5 h-5" />
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default HalaqaPage;
