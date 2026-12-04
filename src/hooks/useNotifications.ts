// Notification and background fetch hooks

import { useEffect, useCallback, useState } from 'react';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import * as BackgroundFetch from 'expo-background-fetch';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { apiClient } from '@/api/client';
import {
  getFollowedSeries,
  updateFollowedSeries,
  setPushToken,
  getNotificationSettings,
  getLastBackgroundCheck,
  setLastBackgroundCheck,
} from '@/storage';

// Configure notification behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// Background task name
const BACKGROUND_TASK_NAME = 'check-new-chapters';

// Register background task
TaskManager.defineTask(BACKGROUND_TASK_NAME, async () => {
  try {
    const settings = getNotificationSettings();
    if (!settings.enabled || !settings.newChapters) {
      return BackgroundFetch.BackgroundFetchResult.NoData;
    }

    const followed = await getFollowedSeries();
    if (followed.length === 0) {
      return BackgroundFetch.BackgroundFetchResult.NoData;
    }

    const now = Date.now();
    const lastCheck = getLastBackgroundCheck();
    
    // Don't check more than once per 4 hours
    if (now - lastCheck < 4 * 60 * 60 * 1000) {
      return BackgroundFetch.BackgroundFetchResult.NoData;
    }

    const results = await apiClient.checkForNewChapters(
      followed.map(f => ({
        canonicalId: f.canonicalId,
        sourceId: f.sourceId,
        comicId: f.comicId,
        lastNotifiedChapterId: f.lastNotifiedChapterId,
      }))
    );

    let hasNew = false;
    for (const result of results) {
      if (result.newChapters.length > 0) {
        hasNew = true;
        const chapter = result.newChapters[0];
        
        // Send local notification
        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'New Chapter Available! 📖',
            body: `${result.newChapters[0].title || `Chapter ${chapter.number}`} - ${chapter.comicId}`,
            data: {
              canonicalId: result.canonicalId,
              chapterId: chapter.id,
              action: 'open_chapter',
            },
            sound: 'default',
          },
          trigger: null, // Show immediately
        });

        // Update last notified chapter
        await updateFollowedSeries(result.canonicalId, {
          lastNotifiedChapterId: chapter.id,
          lastCheckedAt: new Date().toISOString(),
        });
      }
    }

    setLastBackgroundCheck(now);

    return hasNew 
      ? BackgroundFetch.BackgroundFetchResult.NewData 
      : BackgroundFetch.BackgroundFetchResult.NoData;
  } catch (error) {
    console.error('Background fetch failed:', error);
    return BackgroundFetch.BackgroundFetchResult.Failed;
  }
});

export function useNotifications() {
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [permissionStatus, setPermissionStatus] = useState<Notifications.PermissionStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const mountedRef = useRef(true);

  // Register for push notifications
  const registerForPushNotifications = useCallback(async () => {
    if (!Device.isDevice) {
      console.log('Must use physical device for push notifications');
      return;
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (!mountedRef.current) return;
    setPermissionStatus(finalStatus);

    if (finalStatus !== 'granted') {
      console.log('Failed to get push token for push notification!');
      return;
    }

    try {
      const token = (await Notifications.getExpoPushTokenAsync({
        projectId: 'your-expo-project-id', // Replace with your Expo project ID
      })).data;
      
      if (!mountedRef.current) return;
      setExpoPushToken(token);
      setPushToken(token);
      console.log('Expo push token:', token);
    } catch (error) {
      console.error('Error getting push token:', error);
    }
  }, []);

  // Setup notification listeners
  useEffect(() => {
    mountedRef.current = true;
    registerForPushNotifications();

    // Listen for incoming notifications
    const subscription = Notifications.addNotificationReceivedListener(notification => {
      console.log('Notification received:', notification);
    });

    // Listen for notification responses (user tapped)
    const responseSubscription = Notifications.addNotificationResponseReceivedListener(response => {
      const data = response.notification.request.content.data;
      if (data?.action === 'open_chapter' && data.canonicalId) {
        // Navigation handled by deep linking or app state
        console.log('Open chapter:', data.canonicalId, data.chapterId);
      }
    });

    return () => {
      mountedRef.current = false;
      subscription.remove();
      responseSubscription.remove();
    };
  }, [registerForPushNotifications]);

  // Register background fetch
  useEffect(() => {
    const registerBackgroundFetch = async () => {
      try {
        await BackgroundFetch.registerTaskAsync(BACKGROUND_TASK_NAME, {
          minimumInterval: 60 * 15, // 15 minutes minimum
          stopOnTerminate: false,
          startOnBoot: true,
        });
        
        // Set required minimum interval for Android
        if (Platform.OS === 'android') {
          await BackgroundFetch.setMinimumIntervalAsync(60 * 15);
        }
        
        console.log('Background fetch registered');
      } catch (error) {
        console.error('Failed to register background fetch:', error);
      }
    };

    registerBackgroundFetch();

    return () => {
      BackgroundFetch.unregisterTaskAsync(BACKGROUND_TASK_NAME);
    };
  }, []);

  const sendLocalNotification = useCallback(async (title: string, body: string, data?: Record<string, unknown>) => {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: data || {},
        sound: 'default',
      },
      trigger: null,
    });
  }, []);

  const scheduleNotification = useCallback(async (title: string, body: string, trigger: Notifications.NotificationTriggerInput, data?: Record<string, unknown>) => {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: data || {},
        sound: 'default',
      },
      trigger,
    });
  }, []);

  return {
    expoPushToken,
    permissionStatus,
    loading,
    sendLocalNotification,
    scheduleNotification,
    registerForPushNotifications,
  };
}

// Need to import useRef
import { useRef } from 'react';

// Hook to manually trigger background check (for testing)
export function useBackgroundCheck() {
  const [checking, setChecking] = useState(false);
  const [lastResult, setLastResult] = useState<{ newChapters: number; checkedAt: string } | null>(null);

  const triggerCheck = useCallback(async () => {
    setChecking(true);
    try {
      const followed = await getFollowedSeries();
      const results = await apiClient.checkForNewChapters(
        followed.map(f => ({
          canonicalId: f.canonicalId,
          sourceId: f.sourceId,
          comicId: f.comicId,
          lastNotifiedChapterId: f.lastNotifiedChapterId,
        }))
      );

      let totalNew = 0;
      for (const result of results) {
        if (result.newChapters.length > 0) {
          totalNew += result.newChapters.length;
          const chapter = result.newChapters[0];
          
          await Notifications.scheduleNotificationAsync({
            content: {
              title: 'New Chapter Available! 📖',
              body: `${chapter.title || `Chapter ${chapter.number}`}`,
              data: {
                canonicalId: result.canonicalId,
                chapterId: chapter.id,
                action: 'open_chapter',
              },
              sound: 'default',
            },
            trigger: null,
          });

          await updateFollowedSeries(result.canonicalId, {
            lastNotifiedChapterId: chapter.id,
            lastCheckedAt: new Date().toISOString(),
          });
        }
      }

      const result = { newChapters: totalNew, checkedAt: new Date().toISOString() };
      setLastResult(result);
      return result;
    } catch (error) {
      console.error('Manual check failed:', error);
      throw error;
    } finally {
      setChecking(false);
    }
  }, []);

  return { checking, lastResult, triggerCheck };
}