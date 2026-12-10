import AsyncStorage from '@react-native-async-storage/async-storage';

import type { DataStore } from './DataStore';
import { devicePhotoStore } from './local/devicePhotoStore';
import { LocalDataStore } from './local/LocalDataStore';
import { withMemoryFallback } from './safeStorage';

export type { ActivitySubmission, DataStore, NewPostInput, NewReport, NewVenue } from './DataStore';
export { DataStoreError } from './DataStore';

/**
 * Picks the backend from EXPO_PUBLIC_DATA_BACKEND (default: local).
 * The Supabase implementation follows in step 5 with the same interface.
 */
function createDataStore(): DataStore {
  const backend = process.env.EXPO_PUBLIC_DATA_BACKEND ?? 'local';
  if (backend === 'supabase') {
    throw new Error(
      'EXPO_PUBLIC_DATA_BACKEND=supabase is not available yet (step 5). Use "local".',
    );
  }
  return new LocalDataStore(withMemoryFallback(AsyncStorage), { photos: devicePhotoStore });
}

export const dataStore: DataStore = createDataStore();
