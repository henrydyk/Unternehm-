import AsyncStorage from '@react-native-async-storage/async-storage';

import type { DataStore } from './DataStore';
import { devicePhotoStore } from './local/devicePhotoStore';
import { LocalDataStore } from './local/LocalDataStore';
import { withMemoryFallback } from './safeStorage';
import { createSupabaseClient } from './supabase/client';
import { Connection } from './supabase/connection';
import { readPhoto } from './supabase/readPhoto';
import { SupabaseDataStore } from './supabase/SupabaseDataStore';

export type { ActivitySubmission, DataStore, NewPostInput, NewReport, NewVenue } from './DataStore';
export { DataStoreError } from './DataStore';

/**
 * Picks the backend from EXPO_PUBLIC_DATA_BACKEND: "local" (default, the
 * prototype on this phone) or "supabase" (needs the two Supabase values in .env).
 */
function createDataStore(): DataStore {
  const backend = process.env.EXPO_PUBLIC_DATA_BACKEND ?? 'local';
  if (backend === 'supabase') {
    const connection = new Connection();
    return new SupabaseDataStore(createSupabaseClient(connection), { readPhoto, connection });
  }
  return new LocalDataStore(withMemoryFallback(AsyncStorage), { photos: devicePhotoStore });
}

export const dataStore: DataStore = createDataStore();
