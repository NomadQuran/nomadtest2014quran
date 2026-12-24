import { useEffect, useRef } from 'react';
import { useQuran } from '@/context/QuranContext';
import { useNotifications, loadNotificationSettings } from '@/hooks/useNotifications';

const NotificationChecker: React.FC = () => {
  const { progress } = useQuran();
  const { showReviewReminder, settings, permission } = useNotifications();
  const lastCheckRef = useRef<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    // Check if we should show a notification
    const checkAndNotify = () => {
      const currentSettings = loadNotificationSettings();
      
      if (!currentSettings.enabled || permission !== 'granted') return;
      
      const now = new Date();
      const today = now.toDateString();
      
      // Only notify once per day
      if (currentSettings.lastNotificationDate === today) return;
      
      // Check if current time matches reminder time
      const [reminderHour, reminderMinute] = currentSettings.reminderTime.split(':').map(Number);
      const currentHour = now.getHours();
      const currentMinute = now.getMinutes();
      
      // Check within a 5-minute window of the reminder time
      const isReminderTime = 
        currentHour === reminderHour && 
        currentMinute >= reminderMinute! && 
        currentMinute < reminderMinute! + 5;
      
      if (!isReminderTime) return;
      
      // Count due ayahs
      const dueCount = progress.filter(p => {
        if (p.level < 1) return false;
        const nextReview = new Date(p.nextReview);
        return nextReview <= now;
      }).length;
      
      if (dueCount > 0) {
        showReviewReminder(dueCount);
      }
    };

    // Check immediately on mount
    checkAndNotify();

    // Check every minute
    intervalRef.current = setInterval(checkAndNotify, 60000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [progress, permission, showReviewReminder]);

  // Also check when the app regains focus (user returns to the tab)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const currentSettings = loadNotificationSettings();
        
        if (!currentSettings.enabled || permission !== 'granted') return;
        
        const now = new Date();
        const today = now.toDateString();
        
        // Only notify once per day
        if (currentSettings.lastNotificationDate === today) return;
        
        const dueCount = progress.filter(p => {
          if (p.level < 1) return false;
          const nextReview = new Date(p.nextReview);
          return nextReview <= now;
        }).length;
        
        if (dueCount > 0) {
          showReviewReminder(dueCount);
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [progress, permission, showReviewReminder]);

  return null; // This is a background component
};

export default NotificationChecker;
