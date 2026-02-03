import React from 'react';
import { Bell, BellOff, Clock, AlertCircle, CheckCircle } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useNotifications } from '@/hooks/useNotifications';
import { cn } from '@/lib/utils';

const timeOptions = [
  { value: '06:00', label: '6:00 AM' },
  { value: '07:00', label: '7:00 AM' },
  { value: '08:00', label: '8:00 AM' },
  { value: '09:00', label: '9:00 AM' },
  { value: '10:00', label: '10:00 AM' },
  { value: '12:00', label: '12:00 PM' },
  { value: '14:00', label: '2:00 PM' },
  { value: '17:00', label: '5:00 PM' },
  { value: '19:00', label: '7:00 PM' },
  { value: '20:00', label: '8:00 PM' },
  { value: '21:00', label: '9:00 PM' },
];

const NotificationSettings: React.FC = () => {
  const { 
    supported, 
    permission, 
    settings, 
    enableNotifications, 
    disableNotifications,
    setReminderTime 
  } = useNotifications();

  const handleToggle = async (enabled: boolean) => {
    if (enabled) {
      await enableNotifications();
    } else {
      disableNotifications();
    }
  };

  if (!supported) {
    return (
      <Card className="p-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 bg-muted rounded-full flex items-center justify-center">
            <BellOff className="w-5 h-5 text-muted-foreground" />
          </div>
          <div>
            <h3 className="font-medium">Notifications Not Supported</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Your browser doesn't support push notifications. Try using a modern browser or install the app.
            </p>
          </div>
        </div>
      </Card>
    );
  }

  const isBlocked = permission === 'denied';

  return (
    <Card className="p-4 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className={cn(
            "w-10 h-10 rounded-full flex items-center justify-center",
            settings.enabled ? "bg-primary/20" : "bg-muted"
          )}>
            <Bell className={cn(
              "w-5 h-5",
              settings.enabled ? "text-primary" : "text-muted-foreground"
            )} />
          </div>
          <div>
            <h3 className="font-medium">Review Reminders</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Get notified when ayahs are due for review
            </p>
          </div>
        </div>
        <Switch 
          checked={settings.enabled && !isBlocked} 
          onCheckedChange={handleToggle}
          disabled={isBlocked}
        />
      </div>

      {isBlocked && (
        <div className="flex items-start gap-2 p-3 bg-destructive/10 rounded-lg">
          <AlertCircle className="w-4 h-4 text-destructive mt-0.5" />
          <div className="text-sm">
            <p className="font-medium text-destructive">Notifications Blocked</p>
            <p className="text-muted-foreground mt-1">
              Please enable notifications in your browser settings to receive reminders.
            </p>
          </div>
        </div>
      )}

      {settings.enabled && !isBlocked && (
        <>
          <div className="flex items-center gap-2 p-3 bg-primary/10 rounded-lg">
            <CheckCircle className="w-4 h-4 text-primary" />
            <p className="text-sm text-primary">
              Notifications enabled
            </p>
          </div>

          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm">Reminder Time</span>
            </div>
            <Select value={settings.reminderTime} onValueChange={setReminderTime}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {timeOptions.map(option => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <p className="text-xs text-muted-foreground">
            You'll receive a notification at {timeOptions.find(t => t.value === settings.reminderTime)?.label || settings.reminderTime} when you have ayahs due for review.
          </p>
        </>
      )}
    </Card>
  );
};

export default NotificationSettings;
