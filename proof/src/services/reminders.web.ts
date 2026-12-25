import { DEFAULT_REMINDER_SETTINGS, type ReminderSettings } from '@/lib/reminders';

/** expo-notifications has no web support; the browser preview shows the setting as phone-only. */
export const REMINDERS_AVAILABLE = false;

export async function getReminderSettings(): Promise<ReminderSettings> {
  return DEFAULT_REMINDER_SETTINGS;
}

export async function saveReminderSettings(_settings: ReminderSettings): Promise<'ok' | 'denied'> {
  return 'denied';
}

export async function syncReminders(_streak: { streakCurrent: number; lastProofDate: string | null } | null) {}
