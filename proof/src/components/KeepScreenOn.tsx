import { useKeepAwake } from 'expo-keep-awake';

/** Keeps the display on while mounted (Expo Go records only in the foreground). */
export function KeepScreenOn() {
  // Browsers may refuse the wake lock; that must not crash the activity.
  useKeepAwake('proof-activity', { suppressDeactivateWarnings: true });
  return null;
}
