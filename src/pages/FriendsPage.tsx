import React, { useState, useEffect, useMemo, lazy, Suspense } from 'react';
import { resolveAvatarUrl } from '@/lib/avatarPresets';
import { preloadImages, warmPresetAvatars } from '@/lib/imagePreload';
import { Users, UserPlus, Search, Share2, Copy, MessageCircle, Swords, Activity, Trophy, Flame, Zap, BookOpen, Check, X, Clock, ArrowLeft, Send, UserX, UserCheck, Flag, Star, Heart } from 'lucide-react';
import Header from '@/components/layout/Header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { useProfile } from '@/context/ProfileContext';
import { useFriends } from '@/hooks/useFriends';
import { useActivityFeed, useChallenges, useMessages, useUnreadCount, useUnreadPerFriend, getInviteLink, findUserByInviteCode, Challenge } from '@/hooks/useSocial';
import { supabase } from '@/integrations/supabase/client';
import { useHideBottomNav } from '@/hooks/useHideBottomNav';
import { useLeagues } from '@/hooks/useLeagues';
import { CreateLeagueDialog } from '@/components/leaderboard/CreateLeagueDialog';
import { JoinLeagueDialog } from '@/components/leaderboard/JoinLeagueDialog';
import { LeagueCardCompact } from '@/components/leaderboard/LeagueCardCompact';
import { HalaqaActiveBanner } from '@/components/halaqa/HalaqaActiveBanner';
import { surahList, surahMap } from '@/data/surahs';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useSearchParams, useNavigate } from '@/lib/router-compat';
import { formatRelativeTime } from '@/lib/relativeTime';
import { sanitizePlainText } from '@/lib/sanitizeText';
import ReportUserDialog from '@/components/social/ReportUserDialog';
import ThemeMessageCard from '@/components/social/ThemeMessageCard';
import RecitationMessageCard from '@/components/social/RecitationMessageCard';
import { decodeRecitationMessage } from '@/lib/recitationShare';
import { isThemeMessage } from '@/lib/themeShare';
import AyahMessageCard from '@/components/social/AyahMessageCard';
import { decodeAyahMessage, isAyahMessage } from '@/lib/ayahShare';

/* Heavy, rarely-mounted fullscreen views load on demand so they stay out of
   the Friends tab chunk (quizzes pull in course data, LeagueDetailView pulls
   in DOMPurify + chat UI). */
const ChallengeQuiz = lazy(() => import('@/components/social/ChallengeQuiz'));
const NamesOfAllahChallengeQuiz = lazy(() => import('@/components/social/NamesOfAllahChallengeQuiz'));
const PillarsChallengeQuiz = lazy(() => import('@/components/social/PillarsChallengeQuiz'));
const ImanChallengeQuiz = lazy(() => import('@/components/social/ImanChallengeQuiz'));
const LeagueDetailView = lazy(() =>
  import('@/components/leaderboard/LeagueDetailView').then((m) => ({ default: m.LeagueDetailView }))
);

const LazyFullscreen: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Suspense fallback={<div className="min-h-screen bg-background" />}>{children}</Suspense>
);

const FriendsPage: React.FC = () => {
  const { user, profile, isAuthenticated } = useProfile();
  const {
    friends,
    pendingReceived,
    pendingSent,
    isFriend,
    hasPendingSent,
    sendRequest,
    acceptRequest,
    declineRequest,
    cancelRequest,
    removeFriend,
    loading: friendsLoading,
  } = useFriends(user?.id);
  const { activities, loading: activityLoading } = useActivityFeed(user?.id);
  const { challenges, createChallenge, respondToChallenge, submitScore } = useChallenges(user?.id);
  const { leagues, loading: leaguesLoading, createLeague, joinLeague, leaveLeague, deleteLeague, getLeagueMembers, getLeagueLeaderboard } = useLeagues(user?.id);
  const { count: unreadCount, refetch: refetchTotalUnread } = useUnreadCount(user?.id);
  const { counts: unreadPerFriend, refetch: refetchUnread } = useUnreadPerFriend(user?.id);

  // Warm every avatar referenced by the page's data as soon as it arrives, so
  // faces are decoded before the list paints instead of popping in one by one.
  useEffect(() => { warmPresetAvatars(); }, []);
  useEffect(() => {
    preloadImages([
      ...friends.map(f => resolveAvatarUrl(f.avatar_url)),
      ...pendingReceived.map(r => resolveAvatarUrl(r.profile?.avatar_url)),
      ...pendingSent.map(r => resolveAvatarUrl(r.profile?.avatar_url)),
      ...activities.map(a => resolveAvatarUrl(a.profile?.avatar_url)),
    ]);
  }, [friends, pendingReceived, pendingSent, activities]);

  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [showChallengeDialog, setShowChallengeDialog] = useState(false);
  useHideBottomNav(showChallengeDialog);
  const [challengeTarget, setChallengeTarget] = useState<string | null>(null);
  const [challengeSurah, setChallengeSurah] = useState('1');
  const [challengeType, setChallengeType] = useState<'surah' | 'names' | 'pillars' | 'iman'>('surah');
  const [challengeQuestionCount, setChallengeQuestionCount] = useState(10);
  const [surahQuestionCount, setSurahQuestionCount] = useState(10);
  const [chatFriendId, setChatFriendId] = useState<string | null>(null);
  const [inviteCode, setInviteCode] = useState('');
  const [reportTarget, setReportTarget] = useState<{ id: string; username: string | null } | null>(null);
  const [activeChallenge, setActiveChallenge] = useState<Challenge | null>(null);
  const [selectedLeague, setSelectedLeague] = useState<typeof leagues[0] | null>(null);
  const [activeTab, setActiveTab] = useState('friends');

  // League detail is an immersive view — hide the global bottom nav so it
  // doesn't overlap the league chat composer.
  useEffect(() => {
    if (selectedLeague) document.body.dataset["hideBottomNav"] = '1';
    else delete document.body.dataset["hideBottomNav"];
    return () => { delete document.body.dataset["hideBottomNav"]; };
  }, [selectedLeague]);

  // Handle invite code from URL — sends a friend request

  useEffect(() => {
    const invite = searchParams.get('invite');
    if (invite && isAuthenticated && user) {
      findUserByInviteCode(invite).then(async (inviteUser) => {
        if (inviteUser && inviteUser.id !== user.id) {
          if (!isFriend(inviteUser.id) && !hasPendingSent(inviteUser.id)) {
            await sendRequest(inviteUser.id);
            toast.success(`Friend request sent to ${inviteUser.username || 'user'}!`);
          }
        }
      });
    }
  }, [searchParams, isAuthenticated, user]);

  // Fetch invite code
  useEffect(() => {
    if (profile) {
      supabase.from('profiles').select('invite_code').eq('id', profile.id).single().then(({ data }) => {
        if (data?.invite_code) setInviteCode(data.invite_code);
      });
    }
  }, [profile]);

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .ilike('username', `%${searchQuery}%`)
        .neq('id', user?.id || '')
        .limit(20);
      if (error) throw error;
      setSearchResults(data || []);
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setSearching(false);
    }
  };

  const handleCopyInvite = () => {
    if (!inviteCode) return;
    navigator.clipboard.writeText(getInviteLink(inviteCode));
    toast.success('Invite link copied!');
  };

  const handleCreateChallenge = async () => {
    if (!challengeTarget) return;
    try {
      const surahNum = challengeType === 'names' ? 0 : challengeType === 'pillars' ? -1 : challengeType === 'iman' ? -2 : parseInt(challengeSurah);
      const limit = challengeType === 'surah' ? surahQuestionCount : challengeQuestionCount;
      await createChallenge(challengeTarget, surahNum, limit);
      toast.success('Challenge sent!');
      setShowChallengeDialog(false);
      setChallengeTarget(null);
    } catch {
      toast.error('Failed to send challenge');
    }
  };

  const getEventIcon = (type: string) => {
    switch (type) {
      case 'memorize': return <BookOpen className="w-4 h-4 text-primary" />;
      case 'ayah_memorized': return <Check className="w-4 h-4 text-primary" />;
      case 'surah_completed': return <Trophy className="w-4 h-4 text-gold" />;
      case 'hafiz_badge': return <Trophy className="w-4 h-4 text-gold" />;
      case 'streak': return <Flame className="w-4 h-4 text-orange-500" />;
      case 'level_up': return <Zap className="w-4 h-4 text-primary" />;
      case 'xp_milestone': return <Zap className="w-4 h-4 text-gold" />;
      case 'challenge_won': return <Swords className="w-4 h-4 text-primary" />;
      default: return <Activity className="w-4 h-4 text-muted-foreground" />;
    }
  };

  const getEventText = (type: string, data: Record<string, unknown>) => {
    switch (type) {
      case 'memorize': return `completed a memorization session in ${data["surahName"] || 'a surah'} (${data["count"] || 1} ayahs, ${data["accuracy"] || 0}% accuracy)`;
      case 'ayah_memorized': return `marked Ayah ${data["ayahNumber"] || '?'} of ${data["surahName"] || 'a surah'} as memorized ✅`;
      case 'surah_completed': return `completed memorizing ${data["surahName"] || 'a surah'} (${data["totalAyahs"] || '?'} ayahs) 🎉🕌`;
      case 'hafiz_badge': return `earned Hafiz badge for ${data["surahName"] || 'a surah'} 🎓`;
      case 'streak': return `reached a ${data["days"] || 0} day streak! 🔥`;
      case 'level_up': return `leveled up to Level ${data["level"] || 1}!`;
      case 'xp_milestone': return `reached ${data["xp"] || 0} XP!`;
      case 'challenge_won': return `won a challenge against ${data["opponent"] || 'a friend'}!`;
      default: return 'had some activity';
    }
  };

  const getChallengeStatus = (challenge: Challenge) => {
    if (challenge.status === 'pending' && challenge.challenged_id === user?.id) return 'incoming';
    if (challenge.status === 'pending') return 'sent';
    if (challenge.status === 'accepted') return 'active';
    if (challenge.status === 'completed') return 'completed';
    return challenge.status;
  };

  const getSearchButtonState = (profileId: string) => {
    if (isFriend(profileId)) return 'friend';
    if (hasPendingSent(profileId)) return 'pending';
    return 'none';
  };

  if (!isAuthenticated) {
    return (
      <>
        <div className="min-h-screen pb-20">
          <Header title="Friends" subtitle="Connect & compete" />
          <main className="max-w-lg mx-auto px-4 py-8 text-center">
            <Users className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Sign in to connect</h2>
            <p className="text-muted-foreground mb-6">Create an account to add friends and compete together.</p>
            <Button onClick={() => navigate('/auth')}>Sign In</Button>
          </main>
        </div>
      </>
    );
  }

  // Challenge quiz view
  if (activeChallenge) {
    const opponent = activeChallenge.challenger_id === user?.id
      ? activeChallenge.challenged_profile
      : activeChallenge.challenger_profile;

    // 99 Names challenge (surah_number = 0)
    if (activeChallenge.surah_number === 0) {
      return (
        <LazyFullscreen><NamesOfAllahChallengeQuiz
          sessionLimit={activeChallenge.session_limit}
          opponentName={opponent?.username || 'Opponent'}
          onComplete={async (finalScore) => {
            await submitScore(activeChallenge.id, finalScore);
          }}
          onClose={() => setActiveChallenge(null)}
        /></LazyFullscreen>
      );
    }

    // 5 Pillars challenge (surah_number = -1)
    if (activeChallenge.surah_number === -1) {
      return (
        <LazyFullscreen><PillarsChallengeQuiz
          sessionLimit={activeChallenge.session_limit}
          opponentName={opponent?.username || 'Opponent'}
          onComplete={async (finalScore) => {
            await submitScore(activeChallenge.id, finalScore);
          }}
          onClose={() => setActiveChallenge(null)}
        /></LazyFullscreen>
      );
    }

    // 6 Articles of Iman challenge (surah_number = -2)
    if (activeChallenge.surah_number === -2) {
      return (
        <LazyFullscreen><ImanChallengeQuiz
          sessionLimit={activeChallenge.session_limit}
          opponentName={opponent?.username || 'Opponent'}
          onComplete={async (finalScore) => {
            await submitScore(activeChallenge.id, finalScore);
          }}
          onClose={() => setActiveChallenge(null)}
        /></LazyFullscreen>
      );
    }

    return (
      <LazyFullscreen><ChallengeQuiz
        surahNumber={activeChallenge.surah_number}
        sessionLimit={activeChallenge.session_limit}
        opponentName={opponent?.username || 'Opponent'}
        onComplete={async (finalScore) => {
          await submitScore(activeChallenge.id, finalScore);
        }}
        onClose={() => setActiveChallenge(null)}
      /></LazyFullscreen>
    );
  }

  // League detail fullscreen view
  if (selectedLeague) {
    return (
      <LazyFullscreen><LeagueDetailView
        league={selectedLeague}
        currentUserId={user!.id}
        onClose={() => setSelectedLeague(null)}
        onLeave={async (id) => {
          const result = await leaveLeague(id);
          setSelectedLeague(null);
          return result;
        }}
        onDelete={async (id) => {
          const result = await deleteLeague(id);
          setSelectedLeague(null);
          return result;
        }}
        getMembers={getLeagueMembers}
        getLeaderboard={getLeagueLeaderboard}
      /></LazyFullscreen>
    );
  }

  // Chat view
  if (chatFriendId) {
    const friend = friends.find(f => f.id === chatFriendId);
    if (!friend) { setChatFriendId(null); return null; }
    return <ChatView userId={user!.id} friend={friend} onClose={() => { setChatFriendId(null); refetchUnread(); refetchTotalUnread(); }} />;
  }

  return (
    <>
      <div className="min-h-screen pb-20">
        <Header title="Friends" subtitle={`${friends.length} friend${friends.length !== 1 ? 's' : ''}`} />

        <main className="max-w-lg mx-auto px-4 py-4">
          <HalaqaActiveBanner
            leagueIds={leagues.map((l) => l.id)}
            leagueNamesById={new Map(leagues.map((l) => [l.id, l.name]))}
          />
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-5 mb-4">
              <TabsTrigger value="friends" className="relative text-xs">
                Friends
                {pendingReceived.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-destructive text-destructive-foreground rounded-full text-[10px] flex items-center justify-center">{pendingReceived.length}</span>
                )}
              </TabsTrigger>
              <TabsTrigger value="leagues" className="text-xs">Leagues</TabsTrigger>
              <TabsTrigger value="feed" className="text-xs">Feed</TabsTrigger>
              <TabsTrigger value="challenges" className="text-xs">Battles</TabsTrigger>
              <TabsTrigger value="chat" className="relative text-xs">
                Chat
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-destructive text-destructive-foreground rounded-full text-[10px] flex items-center justify-center">{unreadCount}</span>
                )}
              </TabsTrigger>
            </TabsList>

            {/* ── Friends Tab ── */}
            <TabsContent value="friends" className="space-y-4">
              {/* Invite Link */}
              <Card className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                    <Share2 className="w-5 h-5 text-primary" />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-sm">Invite Friends</p>
                    <p className="text-xs text-muted-foreground">Share your link to connect</p>
                  </div>
                  <Button size="sm" variant="outline" onClick={handleCopyInvite}>
                    <Copy className="w-4 h-4 mr-1" /> Copy Link
                  </Button>
                </div>
              </Card>

              {/* Search */}
              <div className="flex gap-2">
                <Input
                  placeholder="Search by username..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                />
                <Button onClick={handleSearch} disabled={searching} size="icon">
                  <Search className="w-4 h-4" />
                </Button>
              </div>

              {/* Search Results */}
              {searchResults.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">{searchResults.length} results</p>
                  {searchResults.map(p => {
                    const state = getSearchButtonState(p.id);
                    return (
                      <Card key={p.id} data-opc="friends-friend" className="p-3 flex items-center gap-3 border" style={{
                        backgroundColor: 'hsl(var(--friends-studio-friend-bg) / calc(calc(0.95 * var(--opacity-friends-friend, 1)) * var(--friends-studio-friend-bg-a, 1)))',
                        borderColor: 'hsl(var(--friends-studio-friend-border) / calc(calc(0.6 * var(--opacity-friends-friend, 1)) * var(--friends-studio-friend-border-a, 1)))',
                      }}>
                        <Avatar className="w-10 h-10">
                          <AvatarImage src={resolveAvatarUrl(p.avatar_url)} />
                          <AvatarFallback style={{
                            backgroundColor: 'hsl(var(--friends-studio-friend-avatar-bg) / calc(0.25 * var(--friends-studio-friend-avatar-bg-a, 1)))',
                            color: 'hsl(var(--friends-studio-friend-avatar-text) / var(--friends-studio-friend-avatar-text-a, 1))',
                          }}>{p.username?.charAt(0).toUpperCase() || '?'}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm truncate" style={{ color: 'hsl(var(--friends-studio-friend-username) / var(--friends-studio-friend-username-a, 1))' }}>{p.username || 'Anonymous'}</p>
                          <p className="text-xs" style={{ color: 'hsl(var(--friends-studio-friend-meta) / var(--friends-studio-friend-meta-a, 1))' }}>Lvl {p.level} • {p.xp} XP</p>
                        </div>
                        <div className="flex items-center gap-1">
                          {state === 'friend' ? (
                            <Badge variant="outline" className="text-[10px]">
                              <UserCheck className="w-3 h-3 mr-1" /> Friends
                            </Badge>
                          ) : state === 'pending' ? (
                            <Button size="sm" variant="outline" onClick={async () => {
                              await cancelRequest(p.id);
                              toast.info('Request cancelled');
                            }}>
                              <Clock className="w-4 h-4 mr-1" /> Pending
                            </Button>
                          ) : (
                            <Button size="sm" onClick={async () => {
                              await sendRequest(p.id);
                              toast.success('Friend request sent!');
                            }} style={{
                              backgroundColor: 'hsl(var(--friends-studio-friend-add-bg) / var(--friends-studio-friend-add-bg-a, 1))',
                              color: 'hsl(var(--friends-studio-friend-add-text) / var(--friends-studio-friend-add-text-a, 1))',
                            }}>
                              <UserPlus className="w-4 h-4 mr-1" /> Add Friend
                            </Button>
                          )}
                          <Button size="icon" variant="ghost" className="h-8 w-8" style={{ color: 'hsl(var(--friends-studio-friend-icon-report) / var(--friends-studio-friend-icon-report-a, 1))' }} onClick={() => setReportTarget({ id: p.id, username: p.username })}>
                            <Flag className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}

              {/* Pending Received Requests */}
              {pendingReceived.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-muted-foreground mb-3">
                    Friend Requests ({pendingReceived.length})
                  </h3>
                  <div className="space-y-2">
                    {pendingReceived.map(req => (
                      <Card key={req.id} data-opc="friends-request" className="p-3 flex items-center gap-3 border" style={{
                        backgroundColor: 'hsl(var(--friends-studio-req-bg) / calc(calc(0.95 * var(--opacity-friends-request, 1)) * var(--friends-studio-req-bg-a, 1)))',
                        borderColor: 'hsl(var(--friends-studio-req-border) / calc(calc(0.6 * var(--opacity-friends-request, 1)) * var(--friends-studio-req-border-a, 1)))',
                      }}>
                        <Avatar className="w-10 h-10">
                          <AvatarImage src={resolveAvatarUrl(req.profile?.avatar_url)} />
                          <AvatarFallback style={{
                            backgroundColor: 'hsl(var(--friends-studio-friend-avatar-bg) / calc(0.25 * var(--friends-studio-friend-avatar-bg-a, 1)))',
                            color: 'hsl(var(--friends-studio-friend-avatar-text) / var(--friends-studio-friend-avatar-text-a, 1))',
                          }}>{req.profile?.username?.charAt(0).toUpperCase() || '?'}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm truncate" style={{ color: 'hsl(var(--friends-studio-req-username) / var(--friends-studio-req-username-a, 1))' }}>{req.profile?.username || 'Anonymous'}</p>
                          <p className="text-xs" style={{ color: 'hsl(var(--friends-studio-req-subtitle) / var(--friends-studio-req-subtitle-a, 1))' }}>Wants to be your friend</p>
                        </div>
                        <div className="flex gap-1">
                          <Button size="sm" style={{
                            backgroundColor: 'hsl(var(--friends-studio-req-accept-bg) / var(--friends-studio-req-accept-bg-a, 1))',
                            color: 'hsl(var(--friends-studio-req-accept-icon) / var(--friends-studio-req-accept-icon-a, 1))',
                          }} onClick={async () => {
                            await acceptRequest(req.id);
                            toast.success(`You and ${req.profile?.username || 'user'} are now friends!`);
                          }}>
                            <Check className="w-4 h-4" />
                          </Button>
                          <Button size="sm" variant="outline" style={{
                            borderColor: 'hsl(var(--friends-studio-req-decline-bg) / var(--friends-studio-req-decline-bg-a, 1))',
                            color: 'hsl(var(--friends-studio-req-decline-icon) / var(--friends-studio-req-decline-icon-a, 1))',
                          }} onClick={async () => {
                            await declineRequest(req.id);
                            toast.info('Request declined');
                          }}>
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {/* Pending Sent Requests */}
              {pendingSent.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-muted-foreground mb-3">
                    Sent Requests ({pendingSent.length})
                  </h3>
                  <div className="space-y-2">
                    {pendingSent.map(req => (
                      <Card key={req.id} className="p-3 flex items-center gap-3">
                        <Avatar className="w-8 h-8">
                          <AvatarImage src={resolveAvatarUrl(req.profile?.avatar_url)} />
                          <AvatarFallback className="bg-muted text-muted-foreground text-xs">{req.profile?.username?.charAt(0).toUpperCase() || '?'}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm truncate">{req.profile?.username || 'Anonymous'}</p>
                        </div>
                        <Badge variant="outline" className="text-[10px]">
                          <Clock className="w-3 h-3 mr-1" /> Pending
                        </Badge>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {/* Friends List */}
              <div>
                <h3 className="text-sm font-semibold text-muted-foreground mb-3">
                  Friends ({friends.length})
                </h3>
                {friends.length === 0 ? (
                  <Card className="p-6 text-center">
                    <Users className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">No friends yet. Search for users or share your invite link!</p>
                  </Card>
                ) : (
                  <div className="space-y-2">
                    {friends.map(friend => (
                      <Card key={friend.id} data-opc="friends-friend" className="p-3 flex items-center gap-3 border" style={{
                        backgroundColor: 'hsl(var(--friends-studio-friend-bg) / calc(calc(0.95 * var(--opacity-friends-friend, 1)) * var(--friends-studio-friend-bg-a, 1)))',
                        borderColor: 'hsl(var(--friends-studio-friend-border) / calc(calc(0.6 * var(--opacity-friends-friend, 1)) * var(--friends-studio-friend-border-a, 1)))',
                      }}>
                        <Avatar className="w-10 h-10">
                          <AvatarImage src={resolveAvatarUrl(friend.avatar_url)} />
                          <AvatarFallback style={{
                            backgroundColor: 'hsl(var(--friends-studio-friend-avatar-bg) / calc(0.25 * var(--friends-studio-friend-avatar-bg-a, 1)))',
                            color: 'hsl(var(--friends-studio-friend-avatar-text) / var(--friends-studio-friend-avatar-text-a, 1))',
                          }}>{friend.username?.charAt(0).toUpperCase() || '?'}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm truncate" style={{ color: 'hsl(var(--friends-studio-friend-username) / var(--friends-studio-friend-username-a, 1))' }}>{friend.username || 'Anonymous'}</p>
                          <div className="flex items-center gap-2 text-xs" style={{ color: 'hsl(var(--friends-studio-friend-meta) / var(--friends-studio-friend-meta-a, 1))' }}>
                            <span>Lvl {friend.level}</span>
                            <span>•</span>
                            <span>{friend.xp} XP</span>
                            <span>•</span>
                            <span className="flex items-center gap-0.5"><Flame className="w-3 h-3" style={{ color: 'hsl(var(--friends-studio-friend-streak) / var(--friends-studio-friend-streak-a, 1))' }} />{friend.streak}</span>
                          </div>
                        </div>
                        <div className="flex gap-1">
                          <Button size="icon" variant="ghost" className="h-8 w-8" style={{ color: 'hsl(var(--friends-studio-friend-icon-msg) / var(--friends-studio-friend-icon-msg-a, 1))' }} onClick={() => setChatFriendId(friend.id)}>
                            <MessageCircle className="w-4 h-4" />
                          </Button>
                          <Button size="icon" variant="ghost" className="h-8 w-8" style={{ color: 'hsl(var(--friends-studio-friend-icon-challenge) / var(--friends-studio-friend-icon-challenge-a, 1))' }} onClick={() => { setChallengeTarget(friend.id); setShowChallengeDialog(true); }}>
                            <Swords className="w-4 h-4" />
                          </Button>
                          <Button size="icon" variant="ghost" className="h-8 w-8" style={{ color: 'hsl(var(--friends-studio-friend-icon-report) / var(--friends-studio-friend-icon-report-a, 1))' }} onClick={() => setReportTarget({ id: friend.id, username: friend.username })}>
                            <Flag className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>

            {/* ── Leagues Tab ── */}
            <TabsContent value="leagues" className="space-y-4">
              <div className="flex gap-2 justify-center">
                <JoinLeagueDialog onJoinLeague={joinLeague} />
                <CreateLeagueDialog onCreateLeague={createLeague} />
              </div>

              {leaguesLoading ? (
                <div className="text-center py-8">
                  <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
                </div>
              ) : leagues.length === 0 ? (
                <Card className="p-6 text-center">
                  <Trophy className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No leagues yet. Join one with an invite code or create your own!</p>
                </Card>
              ) : (
                leagues.map(league => (
                  <LeagueCardCompact
                    key={league.id}
                    league={league}
                    getMembers={getLeagueMembers}
                    onClick={() => setSelectedLeague(league)}
                  />
                ))
              )}
            </TabsContent>

            {/* ── Feed Tab ── */}
            <TabsContent value="feed" className="space-y-3">
              {activityLoading ? (
                <div className="text-center py-8">
                  <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
                </div>
              ) : activities.length === 0 ? (
                <Card className="p-6 text-center">
                  <Activity className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No activity yet. Add friends to see their progress!</p>
                </Card>
              ) : (
                activities.map(a => (
                  <Card key={a.id} data-opc="friends-activity" className="p-3 flex items-start gap-3 border" style={{
                    backgroundColor: 'hsl(var(--friends-studio-act-bg) / calc(calc(0.95 * var(--opacity-friends-activity, 1)) * var(--friends-studio-act-bg-a, 1)))',
                    borderColor: 'hsl(var(--friends-studio-act-border) / calc(calc(0.6 * var(--opacity-friends-activity, 1)) * var(--friends-studio-act-border-a, 1)))',
                  }}>
                    <Avatar className="w-8 h-8 mt-0.5">
                      <AvatarImage src={resolveAvatarUrl(a.profile?.avatar_url)} />
                      <AvatarFallback className="text-xs" style={{
                        backgroundColor: 'hsl(var(--friends-studio-act-avatar-bg) / calc(0.25 * var(--friends-studio-act-avatar-bg-a, 1)))',
                        color: 'hsl(var(--friends-studio-friend-avatar-text) / var(--friends-studio-friend-avatar-text-a, 1))',
                      }}>{a.profile?.username?.charAt(0).toUpperCase() || '?'}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm" style={{ color: 'hsl(var(--friends-studio-act-text) / var(--friends-studio-act-text-a, 1))' }}>
                        <span className="font-medium" style={{ color: 'hsl(var(--friends-studio-act-username) / var(--friends-studio-act-username-a, 1))' }}>{a.profile?.username || 'User'}</span>{' '}
                        {getEventText(a.event_type, a.event_data)}
                      </p>
                      <p className="text-[10px] mt-1" style={{ color: 'hsl(var(--friends-studio-act-timestamp) / var(--friends-studio-act-timestamp-a, 1))' }}>
                        {formatRelativeTime(a.created_at)}
                      </p>
                    </div>
                    <span style={{ color: 'hsl(var(--friends-studio-act-icon) / var(--friends-studio-act-icon-a, 1))' }}>{getEventIcon(a.event_type)}</span>
                  </Card>
                ))
              )}
            </TabsContent>

            {/* ── Challenges Tab ── */}
            <TabsContent value="challenges" className="space-y-3">
              {challenges.length === 0 ? (
                <Card className="p-6 text-center">
                  <Swords className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No challenges yet. Challenge a friend from the Friends tab!</p>
                </Card>
              ) : (
                challenges.map(c => {
                  const status = getChallengeStatus(c);
                  const opponent = c.challenger_id === user?.id ? c.challenged_profile : c.challenger_profile;
                  const surah = surahMap.get(c.surah_number);
                  const myScore = c.challenger_id === user?.id ? c.challenger_score : c.challenged_score;
                  const theirScore = c.challenger_id === user?.id ? c.challenged_score : c.challenger_score;

                  return (
                    <Card key={c.id} data-opc="friends-challenge" className="p-4 border" style={{
                      backgroundColor: 'hsl(var(--friends-studio-ch-bg) / calc(calc(0.95 * var(--opacity-friends-challenge, 1)) * var(--friends-studio-ch-bg-a, 1)))',
                      borderColor: 'hsl(var(--friends-studio-ch-border) / calc(calc(0.6 * var(--opacity-friends-challenge, 1)) * var(--friends-studio-ch-border-a, 1)))',
                    }}>
                      <div className="flex items-center gap-3 mb-2">
                        <Avatar className="w-8 h-8">
                          <AvatarImage src={resolveAvatarUrl(opponent?.avatar_url)} />
                          <AvatarFallback className="text-xs" style={{
                            backgroundColor: 'hsl(var(--friends-studio-friend-avatar-bg) / calc(0.25 * var(--friends-studio-friend-avatar-bg-a, 1)))',
                            color: 'hsl(var(--friends-studio-friend-avatar-text) / var(--friends-studio-friend-avatar-text-a, 1))',
                          }}>{opponent?.username?.charAt(0).toUpperCase() || '?'}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                          <p className="font-medium text-sm" style={{ color: 'hsl(var(--friends-studio-ch-username) / var(--friends-studio-ch-username-a, 1))' }}>{opponent?.username || 'User'}</p>
                          <p className="text-xs" style={{ color: 'hsl(var(--friends-studio-ch-subtitle) / var(--friends-studio-ch-subtitle-a, 1))' }}>
                            {c.surah_number === 0 ? '99 Names of Allah' : c.surah_number === -1 ? '5 Pillars of Islam' : c.surah_number === -2 ? '6 Articles of Iman' : surah?.englishName} • {c.session_limit} questions
                          </p>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded-full" style={{
                          backgroundColor: 'hsl(var(--friends-studio-ch-badge-bg) / calc(0.25 * var(--friends-studio-ch-badge-bg-a, 1)))',
                          color: 'hsl(var(--friends-studio-ch-badge-text) / var(--friends-studio-ch-badge-text-a, 1))',
                        }}>
                          {status === 'incoming' ? 'New!' : status === 'sent' ? 'Sent' : status === 'active' ? 'Active' : status === 'completed' ? 'Done' : c.status}
                        </span>
                      </div>

                      {status === 'incoming' && (
                        <div className="flex gap-2 mt-2">
                          <Button size="sm" className="flex-1" style={{
                            backgroundColor: 'hsl(var(--friends-studio-ch-cta-bg) / var(--friends-studio-ch-cta-bg-a, 1))',
                            color: 'hsl(var(--friends-studio-ch-cta-text) / var(--friends-studio-ch-cta-text-a, 1))',
                          }} onClick={() => respondToChallenge(c.id, true)}>
                            <Check className="w-4 h-4 mr-1" /> Accept
                          </Button>
                          <Button size="sm" variant="outline" className="flex-1" onClick={() => respondToChallenge(c.id, false)}>
                            <X className="w-4 h-4 mr-1" /> Decline
                          </Button>
                        </div>
                      )}

                      {status === 'active' && (
                        <div className="mt-2">
                          {myScore !== null ? (
                            <div className="p-2 rounded-lg text-center" style={{ backgroundColor: 'hsl(var(--friends-studio-ch-score-bg) / calc(0.5 * var(--friends-studio-ch-score-bg-a, 1)))' }}>
                              <p className="text-sm" style={{ color: 'hsl(var(--friends-studio-ch-score-label) / var(--friends-studio-ch-score-label-a, 1))' }}>Your score: <span className="font-bold" style={{ color: 'hsl(var(--friends-studio-ch-score-text) / var(--friends-studio-ch-score-text-a, 1))' }}>{myScore}</span></p>
                              <p className="text-xs mt-1" style={{ color: 'hsl(var(--friends-studio-ch-score-label) / var(--friends-studio-ch-score-label-a, 1))' }}>Waiting for {opponent?.username || 'opponent'}...</p>
                            </div>
                          ) : (
                            <Button size="sm" className="w-full" style={{
                              backgroundColor: 'hsl(var(--friends-studio-ch-cta-bg) / var(--friends-studio-ch-cta-bg-a, 1))',
                              color: 'hsl(var(--friends-studio-ch-cta-text) / var(--friends-studio-ch-cta-text-a, 1))',
                            }} onClick={() => setActiveChallenge(c)}>
                              <Swords className="w-4 h-4 mr-1" /> Play Now
                            </Button>
                          )}
                        </div>
                      )}

                      {status === 'completed' && (
                        <div className="flex items-center justify-between mt-2 p-2 rounded-lg" style={{ backgroundColor: 'hsl(var(--friends-studio-ch-score-bg) / calc(0.5 * var(--friends-studio-ch-score-bg-a, 1)))' }}>
                          <div className="text-center flex-1">
                            <p className="text-lg font-bold" style={{ color: 'hsl(var(--friends-studio-ch-score-text) / var(--friends-studio-ch-score-text-a, 1))' }}>{myScore ?? '-'}</p>
                            <p className="text-[10px]" style={{ color: 'hsl(var(--friends-studio-ch-score-label) / var(--friends-studio-ch-score-label-a, 1))' }}>You</p>
                          </div>
                          <span className="text-sm" style={{ color: 'hsl(var(--friends-studio-ch-score-label) / var(--friends-studio-ch-score-label-a, 1))' }}>vs</span>
                          <div className="text-center flex-1">
                            <p className="text-lg font-bold" style={{ color: 'hsl(var(--friends-studio-ch-username) / var(--friends-studio-ch-username-a, 1))' }}>{theirScore ?? '-'}</p>
                            <p className="text-[10px]" style={{ color: 'hsl(var(--friends-studio-ch-score-label) / var(--friends-studio-ch-score-label-a, 1))' }}>{opponent?.username}</p>
                          </div>
                        </div>
                      )}
                    </Card>
                  );
                })
              )}
            </TabsContent>

            {/* ── Chat Tab ── */}
            <TabsContent value="chat" className="space-y-2">
              {friends.length === 0 ? (
                <Card className="p-6 text-center">
                  <MessageCircle className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">Add friends to start chatting!</p>
                </Card>
              ) : (
                friends.map(friend => {
                  const friendUnread = unreadPerFriend[friend.id] || 0;
                  return (
                  <Card
                    key={friend.id}
                    className="p-3 flex items-center gap-3 cursor-pointer hover:border-primary/30 transition-colors"
                    onClick={() => setChatFriendId(friend.id)}
                  >
                    <Avatar className="w-10 h-10">
                      <AvatarImage src={resolveAvatarUrl(friend.avatar_url)} />
                      <AvatarFallback className="bg-primary/10 text-primary">{friend.username?.charAt(0).toUpperCase() || '?'}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm">{friend.username || 'Anonymous'}</p>
                      <p className="text-xs text-muted-foreground">Tap to chat</p>
                    </div>
                    {friendUnread > 0 ? (
                      <span className="min-w-5 h-5 px-1 bg-destructive text-destructive-foreground rounded-full text-[11px] font-semibold flex items-center justify-center">
                        {friendUnread}
                      </span>
                    ) : (
                      <MessageCircle className="w-4 h-4 text-muted-foreground" />
                    )}
                  </Card>
                  );
                })
              )}
            </TabsContent>
          </Tabs>
        </main>

        {/* Challenge Dialog */}
        <Dialog open={showChallengeDialog} onOpenChange={setShowChallengeDialog}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Send Challenge</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              {/* Challenge Type Toggle */}
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant={challengeType === 'surah' ? 'default' : 'outline'}
                  className="text-sm"
                  onClick={() => setChallengeType('surah')}
                >
                  <BookOpen className="w-4 h-4 mr-1.5" /> Surah Quiz
                </Button>
                <Button
                  variant={challengeType === 'names' ? 'default' : 'outline'}
                  className="text-sm"
                  onClick={() => setChallengeType('names')}
                >
                  <Star className="w-4 h-4 mr-1.5" /> 99 Names
                </Button>
                <Button
                  variant={challengeType === 'pillars' ? 'default' : 'outline'}
                  className="text-sm"
                  onClick={() => setChallengeType('pillars')}
                >
                  <BookOpen className="w-4 h-4 mr-1.5" /> 5 Pillars
                </Button>
                <Button
                  variant={challengeType === 'iman' ? 'default' : 'outline'}
                  className="text-sm"
                  onClick={() => setChallengeType('iman')}
                >
                  <Heart className="w-4 h-4 mr-1.5" /> 6 Articles
                </Button>
              </div>

              {challengeType === 'surah' ? (
                <div className="space-y-4">
                  <div>
                    <p className="text-sm text-muted-foreground mb-2">Choose a surah to compete on:</p>
                    <Select value={challengeSurah} onValueChange={(v) => {
                      setChallengeSurah(v);
                      const s = surahList.find(s => String(s.number) === v);
                      if (s) {
                        const maxQ = s.numberOfAyahs;
                        if (maxQ < 10) {
                          setSurahQuestionCount(maxQ);
                        } else {
                          setSurahQuestionCount(Math.max(10, Math.min(surahQuestionCount, maxQ)));
                        }
                      }
                    }}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="max-h-60">
                        {surahList.map(s => (
                          <SelectItem key={s.number} value={String(s.number)}>
                            {s.number}. {s.englishName} ({s.numberOfAyahs} ayahs)
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    {(() => {
                      const ayahCount = surahList.find(s => String(s.number) === challengeSurah)?.numberOfAyahs || 5;
                      if (ayahCount < 10) {
                        return (
                          <p className="text-sm text-muted-foreground">
                            Questions: <span className="font-semibold text-foreground">{ayahCount} (all ayahs)</span>
                          </p>
                        );
                      }
                      const displayValue = surahQuestionCount >= ayahCount ? 'All' : String(surahQuestionCount);
                      return (
                        <>
                          <p className="text-sm text-muted-foreground mb-2">
                            Number of questions: <span className="font-semibold text-foreground">{displayValue}</span>
                          </p>
                          <Slider
                            value={[Math.min(surahQuestionCount, ayahCount)]}
                            onValueChange={([v]) => setSurahQuestionCount(v!)}
                            min={10}
                            max={ayahCount}
                            step={1}
                            className="py-2"
                          />
                          <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
                            <span>10</span>
                            <span>{ayahCount} total</span>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </div>
              ) : challengeType === 'names' ? (
                <div>
                  <p className="text-sm text-muted-foreground mb-2">
                    Number of questions: <span className="font-semibold text-foreground">{challengeQuestionCount}</span>
                  </p>
                  <Slider
                    value={[challengeQuestionCount]}
                    onValueChange={([v]) => setChallengeQuestionCount(v!)}
                    min={5}
                    max={99}
                    step={1}
                    className="py-2"
                  />
                  <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
                    <span>5</span>
                    <span>25</span>
                    <span>50</span>
                    <span>75</span>
                    <span>99</span>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {challengeType === 'pillars' ? 'Test your knowledge of the 5 Pillars of Islam!' : 'Test your knowledge of the 6 Articles of Iman!'}
                </p>
              )}

              <Button className="w-full" onClick={handleCreateChallenge}>
                <Swords className="w-4 h-4 mr-2" /> Send Challenge
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Report Dialog */}
        {reportTarget && user && (
          <ReportUserDialog
            open={!!reportTarget}
            onOpenChange={(open) => !open && setReportTarget(null)}
            reportedUserId={reportTarget.id}
            reportedUsername={reportTarget.username}
            reporterId={user.id}
          />
        )}

      </div>
    </>
  );
};

// ── Chat View Component ──
interface ChatViewProps {
  userId: string;
  friend: { id: string; username: string | null; avatar_url: string | null };
  onClose: () => void;
}
const renderMessageContent = (text: string) => {
  if (isAyahMessage(text)) {
    const ayah = decodeAyahMessage(text);
    return ayah ? [
      <AyahMessageCard
        key="shared-ayah"
        surahNumber={ayah.surahNumber}
        ayahNumber={ayah.ayahNumber}
      />,
    ] : [];
  }

  const legacySharedAyah = text.match(/\/surah\/(\d+)[^\s]*[?&]ayah=(\d+)/);
  if (legacySharedAyah && text.includes('[ayah-image]')) {
    return [
      <AyahMessageCard
        key="legacy-shared-ayah"
        surahNumber={Number(legacySharedAyah[1])}
        ayahNumber={Number(legacySharedAyah[2])}
      />,
    ];
  }

  const elements: React.ReactNode[] = [];
  
  // Extract [ayah-image]...[/ayah-image] blocks first
  const imageRegex = /\[ayah-image\](.*?)\[\/ayah-image\]/g;
  let lastIndex = 0;
  let match;
  
  while ((match = imageRegex.exec(text)) !== null) {
    // Text before the image tag
    if (match.index > lastIndex) {
      elements.push(...linkifyText(text.slice(lastIndex, match.index), elements.length));
    }
    // Render image
    elements.push(
      <img
        key={`img-${elements.length}`}
        src={match[1]}
        alt="Shared Ayah"
        className="rounded-lg max-w-full mt-1 mb-1"
        loading="lazy"
      />
    );
    lastIndex = match.index + match[0].length;
  }
  
  // Remaining text after last image
  if (lastIndex < text.length) {
    elements.push(...linkifyText(text.slice(lastIndex), elements.length));
  }
  
  return elements;
};

const isSharedAyahContent = (text: string) =>
  isAyahMessage(text) || (text.includes('[ayah-image]') && /\/surah\/(\d+)[^\s]*[?&]ayah=(\d+)/.test(text));

const linkifyText = (text: string, keyOffset: number): React.ReactNode[] => {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);
  return parts.map((part, i) => {
    if (urlRegex.test(part)) {
      const isInternal = part.includes(window.location.origin);
      const href = isInternal ? part.replace(window.location.origin, '') : part;
      return isInternal ? (
        <a key={`${keyOffset}-${i}`} href={href} className="underline font-medium break-all" onClick={(e) => { e.preventDefault(); window.location.href = href; }}>{part}</a>
      ) : (
        <a key={`${keyOffset}-${i}`} href={part} target="_blank" rel="noopener noreferrer" className="underline font-medium break-all">{part}</a>
      );
    }
    return part;
  });
};

const ChatView: React.FC<ChatViewProps> = ({ userId, friend, onClose }) => {
  const { messages, loading, sendMessage } = useMessages(userId, friend.id);
  const [input, setInput] = useState('');
  const messagesEndRef = React.useRef<HTMLDivElement>(null);
  const firstUnreadRef = React.useRef<HTMLDivElement>(null);
  const hasScrolledToUnread = React.useRef(false);

  // Hide the global bottom nav while the chat view is open so it doesn't
  // overlap the message input on mobile.
  useEffect(() => {
    const prev = document.body.dataset["hideBottomNav"];
    document.body.dataset["hideBottomNav"] = '1';
    return () => {
      if (prev) document.body.dataset["hideBottomNav"] = prev;
      else delete document.body.dataset["hideBottomNav"];
    };
  }, []);

  useEffect(() => {
    if (loading || messages.length === 0) return;
    // On first load, scroll to the first unread message; afterwards scroll to bottom for new messages
    if (!hasScrolledToUnread.current) {
      hasScrolledToUnread.current = true;
      if (firstUnreadRef.current) {
        firstUnreadRef.current.scrollIntoView({ behavior: 'auto', block: 'center' });
        return;
      }
    }
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  // Find the index of the first unread message from the friend
  const firstUnreadIndex = React.useMemo(() => {
    return messages.findIndex(m => m.sender_id !== userId && !m.read);
  }, [messages, userId]);

  const handleSend = async () => {
    if (!input.trim()) return;
    const sanitized = sanitizePlainText(input);
    if (!sanitized) return;
    await sendMessage(sanitized);
    setInput('');
  };

  return (
    <>
      <div className="min-h-screen flex flex-col">
        <div className="flex items-center gap-3 p-4 border-b backdrop-blur-md sticky top-0 z-10" style={{
          backgroundColor: 'hsl(var(--friends-studio-chat-header-bg) / calc(0.9 * var(--friends-studio-chat-header-bg-a, 1)))',
          borderColor: 'hsl(var(--friends-studio-chat-theirs-border) / calc(0.6 * var(--friends-studio-chat-theirs-border-a, 1)))',
        }}>
          <Button variant="ghost" size="icon" onClick={onClose} style={{ color: 'hsl(var(--friends-studio-chat-header-text) / var(--friends-studio-chat-header-text-a, 1))' }}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <Avatar className="w-8 h-8">
            <AvatarImage src={resolveAvatarUrl(friend.avatar_url)} />
            <AvatarFallback className="text-xs" style={{
              backgroundColor: 'hsl(var(--friends-studio-friend-avatar-bg) / calc(0.25 * var(--friends-studio-friend-avatar-bg-a, 1)))',
              color: 'hsl(var(--friends-studio-friend-avatar-text) / var(--friends-studio-friend-avatar-text-a, 1))',
            }}>{friend.username?.charAt(0).toUpperCase() || '?'}</AvatarFallback>
          </Avatar>
          <p className="font-medium" style={{ color: 'hsl(var(--friends-studio-chat-header-text) / var(--friends-studio-chat-header-text-a, 1))' }}>{friend.username || 'Anonymous'}</p>
        </div>

        <div className="flex-1 overflow-auto p-4 space-y-2">
          {loading ? (
            <div className="text-center py-8">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
            </div>
          ) : messages.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground text-sm">
              No messages yet. Say salam! 👋
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isMine = msg.sender_id === userId;
              const isTheme = isThemeMessage(msg.content);
              const isSharedAyah = isSharedAyahContent(msg.content);
              const recitation = decodeRecitationMessage(msg.content);
              return (
                <div key={msg.id} ref={idx === firstUnreadIndex ? firstUnreadRef : undefined} className={cn("flex", isMine ? "justify-end" : "justify-start")}>
                  {recitation ? (
                    <RecitationMessageCard recitationId={recitation.id} isMine={isMine} timestamp={msg.created_at} />
                  ) : isTheme ? (
                    <ThemeMessageCard content={msg.content} isMine={isMine} timestamp={msg.created_at} />
                  ) : (
                    <div
                      data-opc="friends-chat"
                      className={cn(
                        isSharedAyah
                          ? "max-w-[88%] text-sm"
                          : "max-w-[75%] rounded-2xl px-4 py-2 text-sm",
                        !isSharedAyah && (isMine ? "rounded-br-sm" : "border rounded-bl-sm")
                      )}
                      style={isSharedAyah ? undefined : (isMine ? {
                        backgroundColor: 'hsl(var(--friends-studio-chat-mine-bg) / calc(calc(1 * var(--opacity-friends-chat, 1)) * var(--friends-studio-chat-mine-bg-a, 1)))',
                        color: 'hsl(var(--friends-studio-chat-mine-text) / var(--friends-studio-chat-mine-text-a, 1))',
                      } : {
                        backgroundColor: 'hsl(var(--friends-studio-chat-theirs-bg) / calc(calc(1 * var(--opacity-friends-chat, 1)) * var(--friends-studio-chat-theirs-bg-a, 1)))',
                        color: 'hsl(var(--friends-studio-chat-theirs-text) / var(--friends-studio-chat-theirs-text-a, 1))',
                        borderColor: 'hsl(var(--friends-studio-chat-theirs-border) / calc(calc(0.6 * var(--opacity-friends-chat, 1)) * var(--friends-studio-chat-theirs-border-a, 1)))',
                      })}
                    >
                      <div>{renderMessageContent(msg.content)}</div>
                      <p
                        className="text-[10px] mt-1"
                        style={isSharedAyah ? { color: 'hsl(var(--muted-foreground))' } : {
                          color: isMine
                            ? 'hsl(var(--friends-studio-chat-mine-ts) / var(--friends-studio-chat-mine-ts-a, 1))'
                            : 'hsl(var(--friends-studio-chat-theirs-ts) / var(--friends-studio-chat-theirs-ts-a, 1))',
                        }}
                      >
                        {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="p-4 border-t backdrop-blur-md" style={{
          backgroundColor: 'hsl(var(--friends-studio-chat-header-bg) / calc(0.9 * var(--friends-studio-chat-header-bg-a, 1)))',
          borderColor: 'hsl(var(--friends-studio-chat-theirs-border) / calc(0.6 * var(--friends-studio-chat-theirs-border-a, 1)))',
        }}>
          <div className="flex gap-2 max-w-lg mx-auto">
            <Input
              placeholder="Type a message..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              maxLength={500}
              style={{
                backgroundColor: 'hsl(var(--friends-studio-chat-input-bg) / var(--friends-studio-chat-input-bg-a, 1))',
                color: 'hsl(var(--friends-studio-chat-input-text) / var(--friends-studio-chat-input-text-a, 1))',
              }}
            />
            <Button size="icon" onClick={handleSend} disabled={!input.trim()} style={{
              backgroundColor: 'hsl(var(--friends-studio-chat-send-bg) / var(--friends-studio-chat-send-bg-a, 1))',
              color: 'hsl(var(--friends-studio-chat-send-icon) / var(--friends-studio-chat-send-icon-a, 1))',
            }}>
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </>
  );
};

export default FriendsPage;
