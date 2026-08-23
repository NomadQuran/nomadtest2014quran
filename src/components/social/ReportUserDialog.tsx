import React, { useState } from 'react';
import { Flag, AlertTriangle } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useHideBottomNav } from '@/hooks/useHideBottomNav';

const REPORT_REASONS = [
  { id: 'foul_name', label: 'Inappropriate Username', icon: '🚫' },
  { id: 'harassment', label: 'Harassment', icon: '⚠️' },
  { id: 'spam', label: 'Spam / Bot', icon: '🤖' },
  { id: 'cheating', label: 'Cheating', icon: '🎮' },
  { id: 'impersonation', label: 'Impersonation', icon: '🎭' },
  { id: 'other', label: 'Other', icon: '📝' },
];

interface ReportUserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reportedUserId: string;
  reportedUsername: string | null;
  reporterId: string;
}

const ReportUserDialog: React.FC<ReportUserDialogProps> = ({
  open,
  onOpenChange,
  reportedUserId,
  reportedUsername,
  reporterId,
}) => {
  const [selectedReason, setSelectedReason] = useState<string | null>(null);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  useHideBottomNav(open);

  const handleSubmit = async () => {
    if (!selectedReason) {
      toast.error('Please select a reason');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.from('user_reports').insert({
        reporter_id: reporterId,
        reported_user_id: reportedUserId,
        reason: selectedReason,
        details: details.trim() || null,
      });

      if (error) throw error;

      toast.success('Report submitted. Our team will review it.');
      setSelectedReason(null);
      setDetails('');
      onOpenChange(false);
    } catch (err) {
      console.error('Report error:', err);
      toast.error('Failed to submit report. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Flag className="w-5 h-5 text-destructive" />
            Report {reportedUsername || 'User'}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label className="text-sm text-muted-foreground mb-3 block">Why are you reporting this user?</Label>
            <div className="grid grid-cols-2 gap-2">
              {REPORT_REASONS.map(reason => (
                <button
                  key={reason.id}
                  type="button"
                  onClick={() => setSelectedReason(reason.id)}
                  className={cn(
                    "p-3 rounded-xl border text-left text-sm transition-all",
                    selectedReason === reason.id
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border bg-card text-muted-foreground hover:border-primary/30"
                  )}
                >
                  <span className="mr-1.5">{reason.icon}</span>
                  {reason.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label htmlFor="report-details" className="text-sm text-muted-foreground">
              Additional details (optional)
            </Label>
            <Textarea
              id="report-details"
              placeholder="Describe what happened..."
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              maxLength={500}
              className="mt-1.5"
              rows={3}
            />
          </div>

          <div className="flex items-start gap-2 p-3 bg-muted/30 rounded-lg">
            <AlertTriangle className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
            <p className="text-[11px] text-muted-foreground">
              Reports are reviewed by our team. False reports may result in action against your account.
            </p>
          </div>

          <Button
            className="w-full"
            onClick={handleSubmit}
            disabled={!selectedReason || submitting}
          >
            {submitting ? 'Submitting...' : 'Submit Report'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ReportUserDialog;
