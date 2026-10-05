import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import i18n from '@/i18n';

/**
 * One local, repeating daily notification. Nothing leaves the device: local
 * notifications need no server and no push token.
 */
const REMINDER_ID = 'khatmah-daily';
const CHANNEL_ID = 'khatmah';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/** Asks for permission if needed. Returns false when the user declined. */
async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/**
 * Schedules (or clears, with null) the daily reminder at 'HH:MM'. Returns
 * false only when the user has declined notifications. Web has no local
 * notifications, so it is a quiet no-op there.
 */
export async function setDailyReminder(time: string | null): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  await Notifications.cancelScheduledNotificationAsync(REMINDER_ID).catch(() => {});
  if (!time) return true;
  if (!(await ensurePermission())) return false;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: i18n.t('khatmah.reminder'),
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const [hour, minute] = time.split(':').map(Number);
  await Notifications.scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: { title: i18n.t('khatmah.reminderTitle'), body: i18n.t('khatmah.reminderBody') },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: CHANNEL_ID },
  });
  return true;
}
