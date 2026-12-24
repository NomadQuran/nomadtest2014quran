import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ListChecks, Sparkles, Trash2 } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Slider } from '@/components/ui/slider';
import SurahPickerSheet from '@/components/surah/SurahPickerSheet';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { resolveAvatarUrl } from '@/lib/avatarPresets';
import { surahMap } from '@/data/surahs';
import { buildPlanDays, daysNeeded } from '@/hooks/useLessonPlan';
import { asLessonPlan, useLeaguePlan } from '@/hooks/useLeagueLessonPlans';
import { LeagueMemberWithProfile } from '@/hooks/useLeagues';
import { useToast } from '@/hooks/use-toast';

interface LeaguePlanPanelProps {
  leagueId: string;
  canManage: boolean;
  members: LeagueMemberWithProfile[];
}

/** The league's shared memorisation plan, plus how far each member has come. */
export const LeaguePlanPanel = ({ leagueId, canManage, members }: LeaguePlanPanelProps) => {
  const { plan, memberProgress, loading, savePlan, deletePlan } = useLeaguePlan(leagueId);
  const { toast } = useToast();

  const [editing, setEditing] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [surahNumber, setSurahNumber] = useState(1);
  const [pace, setPace] = useState(5);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (plan) {
      setSurahNumber(plan.surahNumber);
      setPace(plan.ayahsPerDay);
    }
  }, [plan]);

  const totalDays = useMemo(() => (plan ? buildPlanDays(asLessonPlan(plan)).length : 0), [plan]);
  const editSurah = surahMap.get(surahNumber);
  const maxPace = Math.min(20, Math.max(1, editSurah?.numberOfAyahs ?? 1));
  const previewDays = daysNeeded(surahNumber, pace);

  const progressByUser = useMemo(
    () => new Map(memberProgress.map((p) => [p.userId, p.completedDays.length])),
    [memberProgress],
  );

  const ranked = useMemo(
    () =>
      [...members]
        .map((m) => ({ member: m, done: progressByUser.get(m.user_id) ?? 0 }))
        .sort((a, b) => b.done - a.done),
    [members, progressByUser],
  );

  const handleSave = async () => {
    setSaving(true);
    const { error } = await savePlan(surahNumber, pace);
    setSaving(false);
    if (error) {
      toast({ title: 'Could not save the plan', variant: 'destructive' });
      return;
    }
    toast({ title: plan ? 'League plan updated' : 'League plan created' });
    setEditing(false);
  };

  if (loading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-12 rounded-2xl bg-muted/40 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Current plan */}
      {plan ? (
        <Card className="card-frosted border-border/40 p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                <ListChecks className="w-4 h-4 text-primary" />
                {surahMap.get(plan.surahNumber)?.englishName}
              </h3>
              <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                <CalendarDays className="w-3 h-3" />
                {plan.ayahsPerDay} ayahs a day · {totalDays} day{totalDays === 1 ? '' : 's'}
              </p>
            </div>
            {canManage && (
              <div className="flex gap-1 shrink-0">
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 rounded-full text-xs"
                  onClick={() => setEditing((v) => !v)}
                >
                  Edit
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 rounded-full text-muted-foreground"
                  onClick={() => setConfirmDelete(true)}
                  aria-label="Remove league plan"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>
        </Card>
      ) : (
        <Card className="card-frosted border-border/40 p-5 text-center space-y-2">
          <ListChecks className="w-6 h-6 mx-auto text-muted-foreground" />
          <p className="text-sm font-medium text-foreground">No league plan yet</p>
          <p className="text-[11px] text-muted-foreground">
            {canManage
              ? 'Set a surah and a daily pace — it appears in every member’s lesson plan.'
              : 'Your league admin has not set a plan yet.'}
          </p>
          {canManage && (
            <Button className="h-10 rounded-full mt-1" onClick={() => setEditing(true)}>
              <Sparkles className="w-4 h-4 mr-2" />
              Set the plan
            </Button>
          )}
        </Card>
      )}

      {/* Admin editor */}
      {canManage && editing && (
        <Card className="card-frosted border-border/40 p-4 space-y-4">
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="w-full flex items-center justify-between rounded-2xl border border-border/40 bg-background/30 p-3 text-left"
          >
            <span className="text-sm font-medium text-foreground">
              {editSurah?.englishName ?? 'Pick a surah'}
            </span>
            <span className="text-[11px] text-muted-foreground">
              {editSurah?.numberOfAyahs} ayahs
            </span>
          </button>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Ayahs per day</span>
              <span className="text-sm font-semibold text-foreground">{Math.min(pace, maxPace)}</span>
            </div>
            <Slider
              value={[Math.min(pace, maxPace)]}
              min={1}
              max={maxPace}
              step={1}
              onValueChange={([v]) => setPace(v!)}
            />
            <p className="text-[11px] text-muted-foreground">
              {previewDays} day{previewDays === 1 ? '' : 's'} to finish
            </p>
          </div>

          <div className="flex gap-2">
            <Button
              variant="ghost"
              className="flex-1 h-11 rounded-full"
              onClick={() => setEditing(false)}
            >
              Cancel
            </Button>
            <Button className="flex-1 h-11 rounded-full" onClick={handleSave} disabled={saving}>
              <Sparkles className="w-4 h-4 mr-2" />
              {plan ? 'Update plan' : 'Create plan'}
            </Button>
          </div>
        </Card>
      )}

      {/* Member progress */}
      {plan && (
        <Card className="card-frosted border-border/40 p-4 space-y-3">
          <h3 className="text-sm font-semibold text-foreground">Member progress</h3>
          {ranked.length === 0 ? (
            <p className="text-center text-muted-foreground py-2 text-sm">No members yet</p>
          ) : (
            <div className="space-y-3">
              {ranked.map(({ member, done }) => {
                const pct = totalDays ? Math.round((done / totalDays) * 100) : 0;
                return (
                  <div key={member.user_id} className="flex items-center gap-3">
                    <Avatar className="w-8 h-8 shrink-0">
                      <AvatarImage src={resolveAvatarUrl(member.profile?.avatar_url)} />
                      <AvatarFallback>
                        {member.profile?.username?.[0]?.toUpperCase() || '?'}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm truncate">
                          {member.profile?.username || 'Anonymous'}
                        </span>
                        <span className="text-[11px] text-muted-foreground shrink-0">
                          {done}/{totalDays} days
                        </span>
                      </div>
                      <Progress value={pct} className="h-1.5" />
                    </div>
                    <span className="text-xs font-semibold text-primary w-10 text-right shrink-0">
                      {pct}%
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      <SurahPickerSheet
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        selectedSurah={surahNumber}
        onSelect={(n) => {
          setSurahNumber(n);
          setPace((p) => Math.min(p, Math.max(1, surahMap.get(n)?.numberOfAyahs ?? 1)));
          setPickerOpen(false);
        }}
        title="Plan a surah"
      />

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove the league plan?</AlertDialogTitle>
            <AlertDialogDescription>
              It disappears from every member’s lesson plan, along with their ticked-off days.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                const { error } = await deletePlan();
                setConfirmDelete(false);
                toast({
                  title: error ? 'Could not remove the plan' : 'League plan removed',
                  variant: error ? 'destructive' : undefined,
                });
              }}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
