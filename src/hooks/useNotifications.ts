import { useState, useEffect, useCallback } from 'react';

const NOTIFICATION_SETTINGS_KEY = 'ayah-notification-settings';

interface NotificationSettings {
  enabled: boolean;
  reminderTime: string; // HH:MM format
  lastNotificationDate: string | null;
}

const defaultSettings: NotificationSettings = {
  enabled: false,
  reminderTime: '09:00',
  lastNotificationDate: null,
};

export const loadNotificationSettings = (): NotificationSettings => {
  const saved = localStorage.getItem(NOTIFICATION_SETTINGS_KEY);
  if (saved) {
    return JSON.parse(saved);
  }
  return defaultSettings;
};

export const saveNotificationSettings = (settings: NotificationSettings) => {
  localStorage.setItem(NOTIFICATION_SETTINGS_KEY, JSON.stringify(settings));
};

export const useNotifications = () => {
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [settings, setSettings] = useState<NotificationSettings>(loadNotificationSettings);
  const [supported, setSupported] = useState(false);

  useEffect(() => {
    // Check if notifications are supported
    const isSupported = 'Notification' in window;
    setSupported(isSupported);
    
    if (isSupported) {
      setPermission(Notification.permission);
    }
  }, []);

  const requestPermission = useCallback(async () => {
    if (!supported) return false;
    
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      return result === 'granted';
    } catch (error) {
      console.error('Error requesting notification permission:', error);
      return false;
    }
  }, [supported]);

  const enableNotifications = useCallback(async () => {
    const granted = await requestPermission();
    if (granted) {
      const newSettings = { ...settings, enabled: true };
      setSettings(newSettings);
      saveNotificationSettings(newSettings);
      return true;
    }
    return false;
  }, [requestPermission, settings]);

  const disableNotifications = useCallback(() => {
    const newSettings = { ...settings, enabled: false };
    setSettings(newSettings);
    saveNotificationSettings(newSettings);
  }, [settings]);

  const setReminderTime = useCallback((time: string) => {
    const newSettings = { ...settings, reminderTime: time };
    setSettings(newSettings);
    saveNotificationSettings(newSettings);
  }, [settings]);

  const showNotification = useCallback((title: string, options?: NotificationOptions) => {
    if (!supported || permission !== 'granted') return null;
    
    try {
      const notification = new Notification(title, {
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        ...options,
      });
      
      notification.onclick = () => {
        window.focus();
        notification.close();
      };
      
      return notification;
    } catch (error) {
      console.error('Error showing notification:', error);
      return null;
    }
  }, [supported, permission]);

  const showReviewReminder = useCallback((dueCount: number) => {
    if (dueCount === 0) return;
    
    const title = dueCount === 1 
      ? '1 Ayah Due for Review' 
      : `${dueCount} Ayahs Due for Review`;
    
    showNotification(title, {
      body: 'Keep your memorization strong! Tap to start reviewing.',
      tag: 'review-reminder',
      requireInteraction: true,
    });
    
    // Update last notification date
    const newSettings = { 
      ...settings, 
      lastNotificationDate: new Date().toDateString() 
    };
    setSettings(newSettings);
    saveNotificationSettings(newSettings);
  }, [showNotification, settings]);

  return {
    supported,
    permission,
    settings,
    requestPermission,
    enableNotifications,
    disableNotifications,
    setReminderTime,
    showNotification,
    showReviewReminder,
  };
};
