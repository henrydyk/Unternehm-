import AsyncStorage from '@react-native-async-storage/async-storage';

import { withMemoryFallback } from '@/data/safeStorage';

/**
 * Device-level age gate. After someone enters a birthdate below the minimum age, the
 * onboarding stays blocked on this device. We store only the fact, never the
 * entered date.
 */
const KEY = 'proof:ageGateBlocked:v1';
const storage = withMemoryFallback(AsyncStorage);

export async function isAgeGateBlocked(): Promise<boolean> {
  return (await storage.getItem(KEY)) === '1';
}

export async function blockAgeGate(): Promise<void> {
  await storage.setItem(KEY, '1');
}

/** Dev only, so the age check can be tested repeatedly. */
export async function resetAgeGate(): Promise<void> {
  await storage.removeItem(KEY);
}
