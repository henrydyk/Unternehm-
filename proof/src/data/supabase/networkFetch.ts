import type { Connection } from './connection';

/**
 * fetch for the Supabase client with a time limit, so a bad network ends in
 * a clear "no connection" instead of a spinner that never stops. Any HTTP
 * answer counts as online (even an error status: the server was reached).
 * No React Native imports, so it runs in the unit tests.
 */

export const NETWORK_ERROR = 'ProofNetworkError';

/** Seconds to wait for an answer, by kind of request. */
export const NETWORK_TIMEOUTS_S = {
  /** Database, auth and signed URLs: small requests. */
  default: 15,
  /** Photo uploads (about 0.5 MB on a slow mobile network). */
  upload: 60,
  /** Edge Functions: verify-activity may ask OpenStreetMap itself (up to 20 s). */
  function: 45,
} as const;

export class NetworkError extends Error {
  constructor(public readonly reason: 'offline' | 'timeout') {
    // The name is part of the message too: supabase-js turns thrown errors into
    // its own error objects, and the message is what survives everywhere.
    super(`${NETWORK_ERROR}: ${reason === 'timeout' ? 'no answer in time' : 'no connection'}`);
    this.name = NETWORK_ERROR;
  }
}

export function timeoutFor(url: string, method: string = 'GET'): number {
  const path = new URL(url).pathname;
  if (path.includes('/functions/v1/')) return NETWORK_TIMEOUTS_S.function;
  if (path.includes('/storage/v1/object/') && method !== 'GET' && method !== 'DELETE') return NETWORK_TIMEOUTS_S.upload;
  return NETWORK_TIMEOUTS_S.default;
}

type Fetch = typeof fetch;

export function createNetworkFetch(base: Fetch, connection: Connection, limitFor = timeoutFor): Fetch {
  return async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const method = (init?.method ?? (typeof input === 'object' && 'method' in input ? input.method : 'GET')).toUpperCase();
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, limitFor(url, method) * 1000);
    // Keep the caller's own cancel button working.
    const outer = init?.signal;
    const forward = () => controller.abort();
    if (outer?.aborted) controller.abort();
    else outer?.addEventListener('abort', forward);
    try {
      const response = await base(input, { ...init, signal: controller.signal });
      connection.report(true);
      return response;
    } catch (error) {
      if (outer?.aborted && !timedOut) throw error;
      connection.report(false);
      throw new NetworkError(timedOut ? 'timeout' : 'offline');
    } finally {
      clearTimeout(timer);
      outer?.removeEventListener('abort', forward);
    }
  };
}

/**
 * True for errors that came from networkFetch, however supabase-js wrapped
 * them: PostgREST copies the message, Storage keeps it as originalError,
 * Functions as context, Auth copies the message.
 */
export function isNetworkError(error: unknown, depth = 0): boolean {
  if (!error || typeof error !== 'object' || depth > 3) return false;
  const e = error as { name?: unknown; message?: unknown; originalError?: unknown; context?: unknown; cause?: unknown };
  if (e.name === NETWORK_ERROR) return true;
  if (typeof e.message === 'string' && e.message.includes(NETWORK_ERROR)) return true;
  return [e.originalError, e.context, e.cause].some((inner) => isNetworkError(inner, depth + 1));
}
