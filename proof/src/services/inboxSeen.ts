import AsyncStorage from '@react-native-async-storage/async-storage';

import { withMemoryFallback } from '@/data/safeStorage';

/** When I last opened "Neuigkeiten", per account, on this device only. */
const storage = withMemoryFallback(AsyncStorage);
const key = (userId: string) => `proof.inboxSeen.${userId}`;

export async function loadInboxSeen(userId: string): Promise<string | null> {
  return storage.getItem(key(userId)).catch(() => null);
}

export async function saveInboxSeen(userId: string, at: Date): Promise<void> {
  await storage.setItem(key(userId), at.toISOString()).catch(() => undefined);
}
