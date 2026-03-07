import React from 'react';
import { Shield, Ban, CheckCircle, AlertTriangle, Clock, Undo2 } from 'lucide-react';
import Header from '@/components/layout/Header';
import BottomNav from '@/components/layout/BottomNav';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAdmin } from '@/hooks/useAdmin';
import { useProfile } from '@/context/ProfileContext';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';

const AdminPage: React.FC = () => {
  const { isAuthenticated } = useProfile();
  const { isAdmin, flaggedUsers, loading, banUser, clearUser, unbanUser } = useAdmin();

  if (!isAuthenticated || loading) {
    return (
      <>
        <div className="fixed inset-0 bg-background -z-10" />
        <div className="min-h-screen pb-20">
          <Header title="Admin" subtitle="Moderation panel" />
          <main className="max-w-lg mx-auto px-4 py-8 text-center">
            {loading ? (
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
            ) : (
              <p className="text-muted-foreground">Please sign in.</p>
            )}
          </main>
          <BottomNav />
        </div>
      </>
    );
  }

  if (!isAdmin) {
    return (
      <>
        <div className="fixed inset-0 bg-background -z-10" />
        <div className="min-h-screen pb-20">
          <Header title="Admin" subtitle="Moderation panel" />
          <main className="max-w-lg mx-auto px-4 py-8 text-center">
            <Shield className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Access Denied</h2>
            <p className="text-muted-foreground">You don't have admin permissions.</p>
          </main>
          <BottomNav />
        </div>
      </>
    );
  }

  const flaggedCount = flaggedUsers.filter(f => f.status === 'flagged').length;
  const bannedCount = flaggedUsers.filter(f => f.status === 'banned').length;

  return (
    <>
      <div className="fixed inset-0 bg-background -z-10" />
      <div className="min-h-screen pb-20">
        <Header title="Admin Panel" subtitle={`${flaggedCount} pending review`} />

        <main className="max-w-lg mx-auto px-4 py-4 space-y-4">
          {/* Stats */}
          <div className="grid grid-cols-3 gap-2">
            <Card className="p-3 text-center">
              <AlertTriangle className="w-5 h-5 text-yellow-500 mx-auto mb-1" />
              <p className="text-lg font-bold">{flaggedCount}</p>
              <p className="text-[10px] text-muted-foreground">Flagged</p>
            </Card>
            <Card className="p-3 text-center">
              <Ban className="w-5 h-5 text-destructive mx-auto mb-1" />
              <p className="text-lg font-bold">{bannedCount}</p>
              <p className="text-[10px] text-muted-foreground">Banned</p>
            </Card>
            <Card className="p-3 text-center">
              <CheckCircle className="w-5 h-5 text-green-500 mx-auto mb-1" />
              <p className="text-lg font-bold">{flaggedUsers.filter(f => f.status === 'cleared').length}</p>
              <p className="text-[10px] text-muted-foreground">Cleared</p>
            </Card>
          </div>

          {/* Flagged Users */}
          {flaggedUsers.length === 0 ? (
            <Card className="p-6 text-center">
              <Shield className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No flagged accounts</p>
            </Card>
          ) : (
            flaggedUsers.map(flag => {
              const details = flag.details || {};
              return (
                <Card key={flag.id} className="p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-sm">{flag.username || 'Unknown'}</p>
                        <Badge
                          variant={flag.status === 'banned' ? 'destructive' : flag.status === 'cleared' ? 'outline' : 'default'}
                          className="text-[10px]"
                        >
                          {flag.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">{flag.reason}</p>
                      <p className="text-[10px] text-muted-foreground flex items-center gap-1 mt-1">
                        <Clock className="w-3 h-3" />
                        {formatDistanceToNow(new Date(flag.created_at), { addSuffix: true })}
                      </p>
                    </div>
                  </div>

                  {/* Details */}
                  <div className="bg-muted/30 rounded-lg p-3 text-xs space-y-1">
                    {details.avgIntervalMs !== undefined && (
                      <p>Avg answer time: <span className="font-mono font-bold">{String(details.avgIntervalMs)}ms</span></p>
                    )}
                    {details.fastAnswerRatio !== undefined && (
                      <p>Fast answers: <span className="font-mono font-bold">{String(details.fastAnswerRatio)}%</span></p>
                    )}
                    {details.accuracy !== undefined && (
                      <p>Accuracy: <span className="font-mono font-bold">{String(details.accuracy)}%</span></p>
                    )}
                    {details.totalAnswers !== undefined && (
                      <p>Answers: <span className="font-mono font-bold">{String(details.correctAnswers)}/{String(details.totalAnswers)}</span></p>
                    )}
                    {details.sessionXP !== undefined && (
                      <p>Session XP: <span className="font-mono font-bold">{String(details.sessionXP)}</span></p>
                    )}
                    {details.currentXP !== undefined && (
                      <p>Total XP: <span className="font-mono font-bold">{String(details.currentXP)}</span> (Level {String(details.currentLevel)})</p>
                    )}
                  </div>

                  {/* Actions */}
                  {flag.status === 'flagged' && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="destructive"
                        className="flex-1"
                        onClick={() => {
                          banUser(flag.id, flag.user_id, flag.reason);
                          toast.success(`${flag.username} banned`);
                        }}
                      >
                        <Ban className="w-4 h-4 mr-1" /> Ban
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1"
                        onClick={() => {
                          clearUser(flag.id);
                          toast.success(`${flag.username} cleared`);
                        }}
                      >
                        <CheckCircle className="w-4 h-4 mr-1" /> Clear
                      </Button>
                    </div>
                  )}

                  {flag.status === 'banned' && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full"
                      onClick={() => {
                        unbanUser(flag.user_id);
                        toast.success(`${flag.username} unbanned`);
                      }}
                    >
                      <Undo2 className="w-4 h-4 mr-1" /> Unban
                    </Button>
                  )}
                </Card>
              );
            })
          )}
        </main>

        <BottomNav />
      </div>
    </>
  );
};

export default AdminPage;
