import { DataStoreError } from '@/data/DataStore';
import { t } from '@/i18n';

/** The server did not answer (no network or too slow). Trying again can work. */
export function isOffline(error: unknown): boolean {
  return error instanceof DataStoreError && error.code === 'offline';
}

/** "No connection" (or the screen's own version of it) when that was the problem, else the screen's text. */
export function errorText(error: unknown, fallback: string = t.common.error, offline: string = t.common.offline): string {
  return isOffline(error) ? offline : fallback;
}
