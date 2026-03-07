import React, { useState, useEffect, useMemo } from 'react';
import { Users, UserPlus, Search, Share2, Copy, MessageCircle, Swords, Activity, Trophy, Flame, Zap, BookOpen, Check, X, Clock, ArrowLeft, Send } from 'lucide-react';
import Header from '@/components/layout/Header';
import BottomNav from '@/components/layout/BottomNav';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useProfile } from '@/context/ProfileContext';
import { useFriends } from '@/hooks/useFriends';
import { useActivityFeed, useChallenges, useMessages, useUnreadCount, getInviteLink, findUserByInviteCode, Challenge } from '@/hooks/useSocial';
import { supabase } from '@/integrations/supabase/client';
import { surahList } from '@/data/surahs';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useSearchParams } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import DOMPurify from 'dompurify';

const FriendsPage: React.FC = () => {
  const { user, profile, isAuthenticated } = useProfile();
  const { following, followers, isFollowing, follow, unfollow, loading: friendsLoading } = useFriends(user?.id);
  const { activities, loading: activityLoading, postActivity } = useActivityFeed(user?.id);
  const { challenges, createChallenge, respondToChallenge, submitScore } = useChallenges(user?.id);
  const unreadCount = useUnreadCount(user?.id);

  const [searchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<typeof following>([]);
  const [searching, setSearching] = useState(false);
  const [showInviteDialog, setShowInviteDialog] = useState(false);
  const [showChallengeDialog, setShowChallengeDialog] = useState(false);
  const [challengeTarget, setChallengeTarget] = useState<string | null>(null);
  const [challengeSurah, setChallengeSurah] = useState('1');
  const [chatFriendId, setChatFriendId] = useState<string | null>(null);
  const [inviteCode, setInviteCode] = useState('');

  // Get mutual friends (both follow each other)
  const mutualFriends = useMemo(() => {
    const followerIds = new Set(followers.map(f => f.id));
    return following.filter(f => followerIds.has(f.id));
  }, [following, followers]);

  // Handle invite code from URL
  useEffect(() => {
    const invite = searchParams.get('invite');
    if (invite && isAuthenticated && user) {
      findUserByInviteCode(invite).then(async (inviteUser) => {
        if (inviteUser && inviteUser.id !== user.id) {
          if (!isFollowing(inviteUser.id)) {
            await follow(inviteUser.id);
            toast.success(`Now following ${inviteUser.username || 'user'}!`);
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
      setSearchResults((data || []) as typeof following);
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
      await createChallenge(challengeTarget, parseInt(challengeSurah));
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
      case 'memorize': return `memorized ${data.count || 1} ayah(s) in ${data.surahName || 'a surah'}`;
      case 'hafiz_badge': return `earned Hafiz badge for ${data.surahName || 'a surah'} 🎓`;
      case 'streak': return `reached a ${data.days || 0} day streak! 🔥`;
      case 'level_up': return `leveled up to Level ${data.level || 1}!`;
      case 'xp_milestone': return `reached ${data.xp || 0} XP!`;
      case 'challenge_won': return `won a challenge against ${data.opponent || 'a friend'}!`;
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

  if (!isAuthenticated) {
    return (
      <>
        <div className="fixed inset-0 bg-center -z-10" style={{ backgroundImage: 'var(--app-background-image)', backgroundColor: 'hsl(var(--custom-background))', backgroundSize: 'var(--app-background-size, cover)', backgroundRepeat: 'var(--app-background-repeat, no-repeat)' }} />
        <div className="fixed inset-0 -z-10" style={{ backgroundColor: `hsl(var(--custom-background) / var(--app-background-overlay, 0))` }} />
        <div className="min-h-screen pb-20">
          <Header title="Friends" subtitle="Connect & compete" />
          <main className="max-w-lg mx-auto px-4 py-8 text-center">
            <Users className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Sign in to connect</h2>
            <p className="text-muted-foreground mb-6">Create an account to add friends and compete together.</p>
            <Button onClick={() => window.location.href = '/auth'}>Sign In</Button>
          </main>
          <BottomNav />
        </div>
      </>
    );
  }

  // Chat view
  if (chatFriendId) {
    const friend = [...following, ...followers].find(f => f.id === chatFriendId);
    return <ChatView userId={user!.id} friend={friend!} onClose={() => setChatFriendId(null)} />;
  }

  return (
    <>
      <div className="fixed inset-0 bg-center -z-10" style={{ backgroundImage: 'var(--app-background-image)', backgroundColor: 'hsl(var(--custom-background))', backgroundSize: 'var(--app-background-size, cover)', backgroundRepeat: 'var(--app-background-repeat, no-repeat)' }} />
      <div className="fixed inset-0 -z-10" style={{ backgroundColor: `hsl(var(--custom-background) / var(--app-background-overlay, 0))` }} />

      <div className="min-h-screen pb-20">
        <Header title="Friends" subtitle={`${mutualFriends.length} friends`} />

        <main className="max-w-lg mx-auto px-4 py-4">
          <Tabs defaultValue="friends" className="w-full">
            <TabsList className="grid w-full grid-cols-4 mb-4">
              <TabsTrigger value="friends">Friends</TabsTrigger>
              <TabsTrigger value="feed">Feed</TabsTrigger>
              <TabsTrigger value="challenges">
                Challenges
              </TabsTrigger>
              <TabsTrigger value="chat" className="relative">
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
                  {searchResults.map(p => (
                    <Card key={p.id} className="p-3 flex items-center gap-3">
                      <Avatar className="w-10 h-10">
                        <AvatarImage src={p.avatar_url || undefined} />
                        <AvatarFallback className="bg-primary/10 text-primary">{p.username?.charAt(0).toUpperCase() || '?'}</AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{p.username || 'Anonymous'}</p>
                        <p className="text-xs text-muted-foreground">Lvl {p.level} • {p.xp} XP</p>
                      </div>
                      <Button
                        size="sm"
                        variant={isFollowing(p.id) ? "outline" : "default"}
                        onClick={async () => {
                          if (isFollowing(p.id)) { await unfollow(p.id); toast.info('Unfollowed'); }
                          else { await follow(p.id); toast.success('Following!'); }
                        }}
                      >
                        {isFollowing(p.id) ? 'Unfollow' : 'Follow'}
                      </Button>
                    </Card>
                  ))}
                </div>
              )}

              {/* Mutual Friends List */}
              <div>
                <h3 className="text-sm font-semibold text-muted-foreground mb-3">
                  Mutual Friends ({mutualFriends.length})
                </h3>
                {mutualFriends.length === 0 ? (
                  <Card className="p-6 text-center">
                    <Users className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">No mutual friends yet. Follow someone and have them follow you back!</p>
                  </Card>
                ) : (
                  <div className="space-y-2">
                    {mutualFriends.map(friend => (
                      <Card key={friend.id} className="p-3 flex items-center gap-3">
                        <Avatar className="w-10 h-10">
                          <AvatarImage src={friend.avatar_url || undefined} />
                          <AvatarFallback className="bg-primary/10 text-primary">{friend.username?.charAt(0).toUpperCase() || '?'}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm truncate">{friend.username || 'Anonymous'}</p>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span>Lvl {friend.level}</span>
                            <span>•</span>
                            <span>{friend.xp} XP</span>
                            <span>•</span>
                            <span className="flex items-center gap-0.5"><Flame className="w-3 h-3 text-orange-500" />{friend.streak}</span>
                          </div>
                        </div>
                        <div className="flex gap-1">
                          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setChatFriendId(friend.id)}>
                            <MessageCircle className="w-4 h-4" />
                          </Button>
                          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setChallengeTarget(friend.id); setShowChallengeDialog(true); }}>
                            <Swords className="w-4 h-4" />
                          </Button>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>

              {/* Following (not mutual) */}
              {following.filter(f => !mutualFriends.some(m => m.id === f.id)).length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-muted-foreground mb-3">Following</h3>
                  <div className="space-y-2">
                    {following.filter(f => !mutualFriends.some(m => m.id === f.id)).map(f => (
                      <Card key={f.id} className="p-3 flex items-center gap-3">
                        <Avatar className="w-8 h-8">
                          <AvatarImage src={f.avatar_url || undefined} />
                          <AvatarFallback className="bg-muted text-muted-foreground text-xs">{f.username?.charAt(0).toUpperCase() || '?'}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm truncate">{f.username || 'Anonymous'}</p>
                        </div>
                        <Badge variant="outline" className="text-[10px]">Waiting for follow-back</Badge>
                      </Card>
                    ))}
                  </div>
                </div>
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
                  <Card key={a.id} className="p-3 flex items-start gap-3">
                    <Avatar className="w-8 h-8 mt-0.5">
                      <AvatarImage src={a.profile?.avatar_url || undefined} />
                      <AvatarFallback className="bg-primary/10 text-primary text-xs">{a.profile?.username?.charAt(0).toUpperCase() || '?'}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm">
                        <span className="font-medium">{a.profile?.username || 'User'}</span>{' '}
                        {getEventText(a.event_type, a.event_data)}
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-1">
                        {formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}
                      </p>
                    </div>
                    {getEventIcon(a.event_type)}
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
                  const surah = surahList.find(s => s.number === c.surah_number);
                  const myScore = c.challenger_id === user?.id ? c.challenger_score : c.challenged_score;
                  const theirScore = c.challenger_id === user?.id ? c.challenged_score : c.challenger_score;
                  
                  return (
                    <Card key={c.id} className="p-4">
                      <div className="flex items-center gap-3 mb-2">
                        <Avatar className="w-8 h-8">
                          <AvatarImage src={opponent?.avatar_url || undefined} />
                          <AvatarFallback className="bg-primary/10 text-primary text-xs">{opponent?.username?.charAt(0).toUpperCase() || '?'}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                          <p className="font-medium text-sm">{opponent?.username || 'User'}</p>
                          <p className="text-xs text-muted-foreground">{surah?.englishName} • {c.session_limit} ayahs</p>
                        </div>
                        <Badge variant={status === 'incoming' ? 'default' : 'outline'} className="text-[10px]">
                          {status === 'incoming' ? 'New!' : status === 'sent' ? 'Sent' : status === 'active' ? 'Active' : status === 'completed' ? 'Done' : c.status}
                        </Badge>
                      </div>

                      {status === 'incoming' && (
                        <div className="flex gap-2 mt-2">
                          <Button size="sm" className="flex-1" onClick={() => respondToChallenge(c.id, true)}>
                            <Check className="w-4 h-4 mr-1" /> Accept
                          </Button>
                          <Button size="sm" variant="outline" className="flex-1" onClick={() => respondToChallenge(c.id, false)}>
                            <X className="w-4 h-4 mr-1" /> Decline
                          </Button>
                        </div>
                      )}

                      {status === 'completed' && (
                        <div className="flex items-center justify-between mt-2 p-2 bg-muted/30 rounded-lg">
                          <div className="text-center flex-1">
                            <p className="text-lg font-bold text-primary">{myScore ?? '-'}</p>
                            <p className="text-[10px] text-muted-foreground">You</p>
                          </div>
                          <span className="text-muted-foreground text-sm">vs</span>
                          <div className="text-center flex-1">
                            <p className="text-lg font-bold">{theirScore ?? '-'}</p>
                            <p className="text-[10px] text-muted-foreground">{opponent?.username}</p>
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
              {mutualFriends.length === 0 ? (
                <Card className="p-6 text-center">
                  <MessageCircle className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">Add mutual friends to start chatting!</p>
                </Card>
              ) : (
                mutualFriends.map(friend => (
                  <Card
                    key={friend.id}
                    className="p-3 flex items-center gap-3 cursor-pointer hover:border-primary/30 transition-colors"
                    onClick={() => setChatFriendId(friend.id)}
                  >
                    <Avatar className="w-10 h-10">
                      <AvatarImage src={friend.avatar_url || undefined} />
                      <AvatarFallback className="bg-primary/10 text-primary">{friend.username?.charAt(0).toUpperCase() || '?'}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm">{friend.username || 'Anonymous'}</p>
                      <p className="text-xs text-muted-foreground">Tap to chat</p>
                    </div>
                    <MessageCircle className="w-4 h-4 text-muted-foreground" />
                  </Card>
                ))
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
              <div>
                <p className="text-sm text-muted-foreground mb-2">Choose a surah to compete on:</p>
                <Select value={challengeSurah} onValueChange={setChallengeSurah}>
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
              <Button className="w-full" onClick={handleCreateChallenge}>
                <Swords className="w-4 h-4 mr-2" /> Send Challenge
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <BottomNav />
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

const ChatView: React.FC<ChatViewProps> = ({ userId, friend, onClose }) => {
  const { messages, loading, sendMessage } = useMessages(userId, friend.id);
  const [input, setInput] = useState('');
  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim()) return;
    const sanitized = DOMPurify.sanitize(input.trim(), { ALLOWED_TAGS: [] });
    if (!sanitized) return;
    await sendMessage(sanitized);
    setInput('');
  };

  return (
    <>
      <div className="fixed inset-0 bg-center -z-10" style={{ backgroundImage: 'var(--app-background-image)', backgroundColor: 'hsl(var(--custom-background))', backgroundSize: 'var(--app-background-size, cover)', backgroundRepeat: 'var(--app-background-repeat, no-repeat)' }} />
      <div className="fixed inset-0 -z-10" style={{ backgroundColor: `hsl(var(--custom-background) / var(--app-background-overlay, 0))` }} />

      <div className="min-h-screen flex flex-col">
        {/* Header */}
        <div className="flex items-center gap-3 p-4 border-b border-border bg-card/80 backdrop-blur-md sticky top-0 z-10">
          <Button variant="ghost" size="icon" onClick={onClose}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <Avatar className="w-8 h-8">
            <AvatarImage src={friend.avatar_url || undefined} />
            <AvatarFallback className="bg-primary/10 text-primary text-xs">{friend.username?.charAt(0).toUpperCase() || '?'}</AvatarFallback>
          </Avatar>
          <p className="font-medium">{friend.username || 'Anonymous'}</p>
        </div>

        {/* Messages */}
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
            messages.map(msg => {
              const isMine = msg.sender_id === userId;
              return (
                <div key={msg.id} className={cn("flex", isMine ? "justify-end" : "justify-start")}>
                  <div className={cn(
                    "max-w-[75%] rounded-2xl px-4 py-2 text-sm",
                    isMine ? "bg-primary text-primary-foreground rounded-br-sm" : "bg-card border border-border rounded-bl-sm"
                  )}>
                    <p>{msg.content}</p>
                    <p className={cn("text-[10px] mt-1", isMine ? "text-primary-foreground/60" : "text-muted-foreground")}>
                      {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="p-4 border-t border-border bg-card/80 backdrop-blur-md">
          <div className="flex gap-2 max-w-lg mx-auto">
            <Input
              placeholder="Type a message..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              maxLength={500}
            />
            <Button size="icon" onClick={handleSend} disabled={!input.trim()}>
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </>
  );
};

export default FriendsPage;
