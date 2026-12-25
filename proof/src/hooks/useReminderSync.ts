import { useEffect } from 'react';
import { AppState } from 'react-native';

import { dataStore } from '@/data';
import { syncReminders } from '@/services/reminders';

/** Plans the evening reminders again on sign-in and whenever the app comes back to the front. */
export function useReminderSync(userId: string | null): void {
  useEffect(() => {
    const sync = () => {
      const load = userId ? dataStore.getMyProfile() : Promise.resolve(null);
      void load.then(syncReminders).catch(() => {
        // A reminder that is not up to date is no reason to bother anyone.
      });
    };
    sync();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') sync();
    });
    return () => subscription.remove();
  }, [userId]);
}

/** After a post: tonight's reminder is no longer needed. */
export function syncRemindersNow(): void {
  void dataStore
    .getMyProfile()
    .then(syncReminders)
    .catch(() => {});
}
