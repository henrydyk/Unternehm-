import AsyncStorage from '@react-native-async-storage/async-storage';

import { t } from '@/i18n';
import { DEFAULT_REMINDER_SETTINGS, isReminderHour, planReminders, type ReminderSettings } from '@/lib/reminders';

/** Local notifications work in Expo Go and in builds; push from the server comes in step 6. */
export const REMINDERS_AVAILABLE = true;

const SETTINGS_KEY = 'proof:reminders:v1';
const CHANNEL_ID = 'streak';
const ID_PREFIX = 'streak-';

type NotificationsModule = typeof import('expo-notifications');
let notifications: Promise<NotificationsModule> | null = null;

/**
 * Loaded on first use only: in Expo Go the module warns about push on import,
 * which nobody without reminders should see.
 */
function loadNotifications(): Promise<NotificationsModule> {
  notifications ??= import('expo-notifications').then(async (N) => {
    N.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
    // Android shows nothing and asks for nothing without a channel.
    await N.setNotificationChannelAsync(CHANNEL_ID, {
      name: t.reminders.channel,
      importance: N.AndroidImportance.DEFAULT,
    });
    return N;
  });
  return notifications;
}

export async function getReminderSettings(): Promise<ReminderSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_REMINDER_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ReminderSettings>;
    return {
      enabled: parsed.enabled === true,
      hour: isReminderHour(parsed.hour) ? parsed.hour : DEFAULT_REMINDER_SETTINGS.hour,
    };
  } catch {
    return DEFAULT_REMINDER_SETTINGS;
  }
}

/**
 * Stores the choice. Turning reminders on asks for permission first;
 * `denied` leaves them off.
 */
export async function saveReminderSettings(settings: ReminderSettings): Promise<'ok' | 'denied'> {
  if (settings.enabled) {
    const N = await loadNotifications();
    const current = await N.getPermissionsAsync();
    const granted = current.granted || (current.canAskAgain && (await N.requestPermissionsAsync()).granted);
    if (!granted) {
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...settings, enabled: false }));
      return 'denied';
    }
  }
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  return 'ok';
}

/**
 * Plans the evening reminders again from the current streak (or removes them).
 * Called on app start, when the app comes back, after a post and after a
 * change in the settings.
 */
export async function syncReminders(streak: { streakCurrent: number; lastProofDate: string | null } | null) {
  const settings = await getReminderSettings();
  if (!settings.enabled && notifications === null) return; // never used: nothing to cancel
  const N = await loadNotifications();
  const scheduled = await N.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => n.identifier.startsWith(ID_PREFIX))
      .map((n) => N.cancelScheduledNotificationAsync(n.identifier)),
  );
  if (!settings.enabled || !streak || !(await N.getPermissionsAsync()).granted) return;

  const plan = planReminders({ now: new Date(), hour: settings.hour, ...streak });
  for (const reminder of plan) {
    await N.scheduleNotificationAsync({
      identifier: reminder.id,
      content: { title: reminder.title, body: reminder.body },
      trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: reminder.at, channelId: CHANNEL_ID },
    });
  }
}
