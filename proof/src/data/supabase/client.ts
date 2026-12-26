import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import type { Connection } from './connection';
import { createNetworkFetch } from './networkFetch';

/**
 * The app's Supabase client, set up as in the Supabase React Native guide:
 * the session is kept in AsyncStorage (localStorage on the web) and the
 * token is refreshed only while the app is in the foreground. Every request
 * has a time limit and reports to `connection` whether the server answered.
 */
export function createSupabaseClient(connection: Connection): SupabaseClient {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error(
      'EXPO_PUBLIC_DATA_BACKEND=supabase needs EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env (see README).',
    );
  }
  const client = createClient(url, key, {
    global: { fetch: createNetworkFetch((input, init) => fetch(input, init), connection) },
    auth: {
      ...(Platform.OS !== 'web' ? { storage: AsyncStorage } : {}),
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
  if (Platform.OS !== 'web') {
    AppState.addEventListener('change', (state) => {
      if (state === 'active') void client.auth.startAutoRefresh();
      else void client.auth.stopAutoRefresh();
    });
  }
  return client;
}
