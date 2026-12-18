import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import {
  buildExerciseReminderContent,
  computeNextReminderDate,
  formatReminderTimeLabel,
  type ReminderSettings,
} from './reminders';

export type NotificationPermissionState = 'granted' | 'denied' | 'unsupported';

const ANDROID_CHANNEL_ID = 'nomore_exercise_reminders';
const EXERCISE_NOTIFICATION_ID = 1001;
const TEST_NOTIFICATION_ID = 1002;

export function getWebNotificationPermission(): NotificationPermissionState {
  if (typeof Notification === 'undefined') return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  return 'unsupported';
}

export async function ensureNotificationPermission(): Promise<NotificationPermissionState> {
  if (Capacitor.isNativePlatform()) {
    try {
      await LocalNotifications.createChannel({
        id: ANDROID_CHANNEL_ID,
        name: 'Daily Exercise Reminders',
        description: 'Reminds you at your scheduled time to complete Today’s Exercises.',
        importance: 4,
        visibility: 1,
        vibration: true,
      }).catch(() => {});

      const status = await LocalNotifications.checkPermissions();
      if (status.display === 'granted') return 'granted';
      const req = await LocalNotifications.requestPermissions();
      return req.display === 'granted' ? 'granted' : 'denied';
    } catch {
      return 'unsupported';
    }
  }

  if (typeof Notification === 'undefined') {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') {
    return 'granted';
  }
  if (Notification.permission === 'denied') {
    return 'denied';
  }

  try {
    const result = await Notification.requestPermission();
    return result === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'unsupported';
  }
}

export async function showSystemNotification(
  title: string,
  body: string,
  id: number = EXERCISE_NOTIFICATION_ID
): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await ensureNotificationPermission();
      if (perm !== 'granted') return false;
      await LocalNotifications.schedule({
        notifications: [
          {
            id,
            channelId: ANDROID_CHANNEL_ID,
            title,
            body,
            schedule: { at: new Date(Date.now() + 800), allowWhileIdle: true },
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  }

  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    return false;
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 1200)),
      ]);
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: `nomore-exercise-${id}`,
        });
        return true;
      }
    }
  } catch {
    // Fall back to standard Notification constructor below
  }

  try {
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag: `nomore-exercise-${id}`,
    });
    return true;
  } catch {
    return false;
  }
}

export async function syncNativeExerciseReminderSchedule(
  settings: ReminderSettings,
  summary: {
    remainingWorkouts: number;
    totalWorkouts: number;
    nextExerciseTitle?: string;
    activeStreakDays: number;
  },
  nowMs: number = Date.now()
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await LocalNotifications.cancel({
      notifications: [{ id: EXERCISE_NOTIFICATION_ID }],
    }).catch(() => {});

    if (!settings.enabled) return;

    const status = await LocalNotifications.checkPermissions();
    if (status.display !== 'granted') return;

    await LocalNotifications.createChannel({
      id: ANDROID_CHANNEL_ID,
      name: 'Daily Exercise Reminders',
      description: 'Daily scheduled exercise notification from No More.',
      importance: 4,
      visibility: 1,
      vibration: true,
    }).catch(() => {});

    const allDoneToday =
      summary.totalWorkouts > 0 && summary.remainingWorkouts === 0;
    const nextAt = computeNextReminderDate(
      settings.timeHHMM,
      nowMs,
      allDoneToday
    );

    const content = allDoneToday
      ? {
          title: 'No More · Time to Train',
          body: `Ready for today's exercises at ${formatReminderTimeLabel(settings.timeHHMM)}? Keep your streak going!`,
        }
      : buildExerciseReminderContent(summary);

    await LocalNotifications.schedule({
      notifications: [
        {
          id: EXERCISE_NOTIFICATION_ID,
          channelId: ANDROID_CHANNEL_ID,
          title: content.title,
          body: content.body,
          schedule: {
            at: nextAt,
            every: 'day',
            allowWhileIdle: true,
          },
        },
      ],
    });
  } catch {
    // Non-fatal on unsupported WebViews
  }
}

export async function sendTestExerciseNotification(summary: {
  remainingWorkouts: number;
  totalWorkouts: number;
  nextExerciseTitle?: string;
  activeStreakDays: number;
  timeHHMM: string;
}): Promise<{ ok: boolean; statusMessage: string }> {
  const perm = await ensureNotificationPermission();
  if (perm === 'denied') {
    return {
      ok: false,
      statusMessage:
        'Notifications are blocked by your browser or phone settings. Enable notifications for No More to test alerts.',
    };
  }
  if (perm === 'unsupported') {
    return {
      ok: false,
      statusMessage:
        'System notifications are unsupported in this preview frame, so in-app reminder banners will appear instead.',
    };
  }

  const content =
    summary.totalWorkouts > 0 && summary.remainingWorkouts === 0
      ? {
          title: 'No More · Test Exercise Alert',
          body: `Daily exercise reminder is set for ${formatReminderTimeLabel(summary.timeHHMM)}. All today's exercises are complete!`,
        }
      : buildExerciseReminderContent(summary);

  const sent = await showSystemNotification(
    content.title,
    content.body,
    TEST_NOTIFICATION_ID
  );

  return sent
    ? {
        ok: true,
        statusMessage: `Test notification sent! Daily reminders are set for ${formatReminderTimeLabel(summary.timeHHMM)}.`,
      }
    : {
        ok: false,
        statusMessage:
          'Could not trigger system notification here — in-app reminder banners will still appear.',
      };
}
