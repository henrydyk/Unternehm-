import { createClient } from '@supabase/supabase-js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DataStoreError } from '../../DataStore';
import { Connection } from '../connection';
import { createNetworkFetch, isNetworkError, NETWORK_TIMEOUTS_S, NetworkError, timeoutFor } from '../networkFetch';
import { SupabaseDataStore } from '../SupabaseDataStore';

const URL_BASE = 'https://example.supabase.co';
const ok = () => Promise.resolve(new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } }));
const noNetwork = () => Promise.reject(new TypeError('Network request failed'));
/** Never answers, but gives up when told to (like a real fetch). */
const hang = (_input: RequestInfo | URL, init?: RequestInit) =>
  new Promise<Response>((_, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
  });

afterEach(() => {
  vi.useRealTimers();
});

describe('networkFetch', () => {
  it('passes answers through and stays online, also for error statuses', async () => {
    const connection = new Connection();
    const f = createNetworkFetch(() => Promise.resolve(new Response('', { status: 500 })), connection);
    expect((await f(`${URL_BASE}/rest/v1/x`)).status).toBe(500);
    expect(connection.isOnline()).toBe(true);
  });

  it('turns a failed request into "offline" and tells listeners once', async () => {
    const connection = new Connection();
    const heard: boolean[] = [];
    connection.subscribe((online) => heard.push(online));
    const failing = createNetworkFetch(noNetwork, connection);
    await expect(failing(`${URL_BASE}/rest/v1/x`)).rejects.toMatchObject({ name: 'ProofNetworkError', reason: 'offline' });
    await expect(failing(`${URL_BASE}/rest/v1/x`)).rejects.toBeInstanceOf(NetworkError);
    expect(connection.isOnline()).toBe(false);
    await createNetworkFetch(ok, connection)(`${URL_BASE}/rest/v1/x`);
    expect(heard).toEqual([false, true]);
  });

  it('gives up after the time limit', async () => {
    vi.useFakeTimers();
    const connection = new Connection();
    const pending = createNetworkFetch(hang, connection)(`${URL_BASE}/rest/v1/x`);
    const result = expect(pending).rejects.toMatchObject({ reason: 'timeout' });
    await vi.advanceTimersByTimeAsync(NETWORK_TIMEOUTS_S.default * 1000 - 1);
    expect(connection.isOnline()).toBe(true);
    await vi.advanceTimersByTimeAsync(1);
    await result;
    expect(connection.isOnline()).toBe(false);
  });

  it("keeps the caller's own cancel as it is", async () => {
    const connection = new Connection();
    const controller = new AbortController();
    const pending = createNetworkFetch(hang, connection)(`${URL_BASE}/rest/v1/x`, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(connection.isOnline()).toBe(true);
  });

  it('waits longer for uploads and Edge Functions', () => {
    expect(timeoutFor(`${URL_BASE}/rest/v1/rpc/feed_posts`, 'POST')).toBe(NETWORK_TIMEOUTS_S.default);
    expect(timeoutFor(`${URL_BASE}/storage/v1/object/proofs/u/p/back.jpg`, 'POST')).toBe(NETWORK_TIMEOUTS_S.upload);
    expect(timeoutFor(`${URL_BASE}/storage/v1/object/sign/proofs`, 'GET')).toBe(NETWORK_TIMEOUTS_S.default);
    expect(timeoutFor(`${URL_BASE}/functions/v1/verify-activity`, 'POST')).toBe(NETWORK_TIMEOUTS_S.function);
  });
});

describe('no network through supabase-js', () => {
  const offlineClient = () => {
    const connection = new Connection();
    const client = createClient(URL_BASE, 'sb_publishable_test', {
      global: { fetch: createNetworkFetch(noNetwork, connection) },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    return { client, connection };
  };

  it('is recognised however each part wraps it', async () => {
    const { client } = offlineClient();
    const rpc = await client.rpc('feed_posts');
    const fn = await client.functions.invoke('verify-activity', { body: {} });
    const upload = await client.storage.from('proofs').upload('u/p/back.jpg', new Uint8Array([1]));
    const auth = await client.auth.signInAnonymously();
    for (const error of [rpc.error, fn.error, upload.error, auth.error]) expect(isNetworkError(error)).toBe(true);
    expect(isNetworkError(new Error('Supabase: permission denied'))).toBe(false);
  });

  it('reaches the app as DataStoreError("offline"), and the store reports it', async () => {
    const { client, connection } = offlineClient();
    const store = new SupabaseDataStore(client, { readPhoto: async () => new ArrayBuffer(0), connection });
    // Signed in as far as the store knows; the server just cannot be reached.
    (store as unknown as { userId: string }).userId = '00000000-0000-4000-8000-000000000001';
    const heard: boolean[] = [];
    store.subscribeToConnection((online) => heard.push(online));
    await expect(store.getFeed()).rejects.toEqual(new DataStoreError('offline'));
    expect(store.isOnline()).toBe(false);
    expect(heard).toEqual([false]);
  });
});
