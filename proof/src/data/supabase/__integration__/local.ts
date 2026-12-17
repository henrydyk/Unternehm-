import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { inject } from 'vitest';

const stack = () => inject('localStack');

export function localClient(): SupabaseClient {
  return createClient(stack().url, stack().publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/** Service-role client for checks the app itself can never do. */
export function adminClient(): SupabaseClient {
  return createClient(stack().url, stack().secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

let counter = 0;
/** A unique, valid username for this test run. */
export function uniqueUsername(prefix: string): string {
  counter += 1;
  return `${prefix}.${Date.now().toString(36)}${counter}`.slice(0, 20);
}

/** Signs in anonymously and creates an adult profile. */
export async function signedUpClient(prefix: string): Promise<{ client: SupabaseClient; userId: string; username: string }> {
  const client = localClient();
  const { data, error } = await client.auth.signInAnonymously();
  if (error || !data.user) throw error ?? new Error('no user');
  const username = uniqueUsername(prefix);
  const profile = await client
    .from('profiles')
    .insert({ id: data.user.id, username, birthdate: '2000-05-01', favorite_sports: ['run'] });
  if (profile.error) throw profile.error;
  return { client, userId: data.user.id, username };
}
