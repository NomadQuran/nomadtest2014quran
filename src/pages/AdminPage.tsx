import React, { useState } from 'react';
import { Shield, Ban, CheckCircle, AlertTriangle, Clock, Undo2, Flag, Eye, Users } from 'lucide-react';
import Header from '@/components/layout/Header';
import BottomNav from '@/components/layout/BottomNav';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAdmin } from '@/hooks/useAdmin';
import { useProfile } from '@/context/ProfileContext';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';
import AdminUserManagement from '@/components/admin/AdminUserManagement';

const REASON_LABELS: Record<string, string> = {
  foul_name: '🚫 Inappropriate Username',
  harassment: '⚠️ Harassment',
  spam: '🤖 Spam / Bot',
  cheating: '🎮 Cheating',
  impersonation: '🎭 Impersonation',
  other: '📝 Other',
};

const AdminPage: React.FC = () => {
  const { isAuthenticated } = useProfile();
  const { isAdmin, flaggedUsers, reports, loading, banUser, clearUser, unbanUser, resolveReport, banFromReport } = useAdmin();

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
  const pendingReports = reports.filter(r => r.status === 'pending').length;

  return (
    <>
      <div className="fixed inset-0 bg-background -z-10" />
      <div className="min-h-screen pb-20">
        <Header title="Admin Panel" subtitle={`${flaggedCount + pendingReports} pending review`} />

        <main className="max-w-lg mx-auto px-4 py-4 space-y-4">
          {/* Stats */}
          <div className="grid grid-cols-4 gap-2">
            <Card className="p-3 text-center">
              <AlertTriangle className="w-4 h-4 text-yellow-500 mx-auto mb-1" />
              <p className="text-lg font-bold">{flaggedCount}</p>
              <p className="text-[10px] text-muted-foreground">Flagged</p>
            </Card>
            <Card className="p-3 text-center">
              <Flag className="w-4 h-4 text-orange-500 mx-auto mb-1" />
              <p className="text-lg font-bold">{pendingReports}</p>
              <p className="text-[10px] text-muted-foreground">Reports</p>
            </Card>
            <Card className="p-3 text-center">
              <Ban className="w-4 h-4 text-destructive mx-auto mb-1" />
              <p className="text-lg font-bold">{bannedCount}</p>
              <p className="text-[10px] text-muted-foreground">Banned</p>
            </Card>
            <Card className="p-3 text-center">
              <CheckCircle className="w-4 h-4 text-green-500 mx-auto mb-1" />
              <p className="text-lg font-bold">{flaggedUsers.filter(f => f.status === 'cleared').length}</p>
              <p className="text-[10px] text-muted-foreground">Cleared</p>
            </Card>
          </div>

          <Tabs defaultValue="users" className="w-full">
            <TabsList className="grid w-full grid-cols-3 mb-4">
              <TabsTrigger value="users">
                <Users className="w-3.5 h-3.5 mr-1" />
                Users
              </TabsTrigger>
              <TabsTrigger value="flags" className="relative">
                Auto-Flags
                {flaggedCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-destructive text-destructive-foreground rounded-full text-[10px] flex items-center justify-center">{flaggedCount}</span>
                )}
              </TabsTrigger>
              <TabsTrigger value="reports" className="relative">
                Reports
                {pendingReports > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-destructive text-destructive-foreground rounded-full text-[10px] flex items-center justify-center">{pendingReports}</span>
                )}
              </TabsTrigger>
            </TabsList>

            {/* Users Tab */}
            <TabsContent value="users">
              <AdminUserManagement />
            </TabsContent>

            {/* Auto-Flags Tab */}
            <TabsContent value="flags" className="space-y-3">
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
                        {details.currentXP !== undefined && (
                          <p>Total XP: <span className="font-mono font-bold">{String(details.currentXP)}</span> (Level {String(details.currentLevel)})</p>
                        )}
                      </div>

                      {flag.status === 'flagged' && (
                        <div className="flex gap-2">
                          <Button size="sm" variant="destructive" className="flex-1" onClick={() => { banUser(flag.id, flag.user_id, flag.reason); toast.success(`${flag.username} banned`); }}>
                            <Ban className="w-4 h-4 mr-1" /> Ban
                          </Button>
                          <Button size="sm" variant="outline" className="flex-1" onClick={() => { clearUser(flag.id); toast.success(`${flag.username} cleared`); }}>
                            <CheckCircle className="w-4 h-4 mr-1" /> Clear
                          </Button>
                        </div>
                      )}

                      {flag.status === 'banned' && (
                        <Button size="sm" variant="outline" className="w-full" onClick={() => { unbanUser(flag.user_id); toast.success(`${flag.username} unbanned`); }}>
                          <Undo2 className="w-4 h-4 mr-1" /> Unban
                        </Button>
                      )}
                    </Card>
                  );
                })
              )}
            </TabsContent>

            {/* User Reports Tab */}
            <TabsContent value="reports" className="space-y-3">
              {reports.length === 0 ? (
                <Card className="p-6 text-center">
                  <Flag className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No user reports</p>
                </Card>
              ) : (
                reports.map(report => (
                  <Card key={report.id} className="p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-sm">{report.reported_username || 'Unknown'}</p>
                          <Badge
                            variant={report.status === 'actioned' ? 'destructive' : report.status === 'dismissed' ? 'outline' : 'default'}
                            className="text-[10px]"
                          >
                            {report.status}
                          </Badge>
                        </div>
                        <p className="text-xs text-foreground mt-1">
                          {REASON_LABELS[report.reason] || report.reason}
                        </p>
                        <p className="text-[10px] text-muted-foreground mt-1">
                          Reported by: {report.reporter_username || 'Unknown'}
                        </p>
                        <p className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3" />
                          {formatDistanceToNow(new Date(report.created_at), { addSuffix: true })}
                        </p>
                      </div>
                    </div>

                    {report.details && (
                      <div className="bg-muted/30 rounded-lg p-3 text-xs">
                        <p className="text-muted-foreground italic">"{report.details}"</p>
                      </div>
                    )}

                    {report.status === 'pending' && (
                      <div className="flex gap-2">
                        <Button size="sm" variant="destructive" className="flex-1" onClick={() => { banFromReport(report.id, report.reported_user_id, report.reason); toast.success('User banned'); }}>
                          <Ban className="w-4 h-4 mr-1" /> Ban User
                        </Button>
                        <Button size="sm" variant="outline" className="flex-1" onClick={() => { resolveReport(report.id, 'dismissed'); toast.info('Report dismissed'); }}>
                          <Eye className="w-4 h-4 mr-1" /> Dismiss
                        </Button>
                      </div>
                    )}
                  </Card>
                ))
              )}
            </TabsContent>
          </Tabs>
        </main>

        <BottomNav />
      </div>
    </>
  );
};

export default AdminPage;
