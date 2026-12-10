import type { KeyValueStorage } from './local/LocalDataStore';

/**
 * Wraps a storage and falls back to memory as soon as it fails, e.g. in a
 * sandboxed web preview where localStorage is blocked. Data then lasts only
 * for the session, but the app keeps working.
 */
export function withMemoryFallback(storage: KeyValueStorage): KeyValueStorage {
  const memory = new Map<string, string>();
  let failed = false;

  async function attempt<T>(real: () => Promise<T>, fallback: () => T): Promise<T> {
    if (!failed) {
      try {
        return await real();
      } catch {
        failed = true;
      }
    }
    return fallback();
  }

  return {
    getItem: (key) => attempt(() => storage.getItem(key), () => memory.get(key) ?? null),
    setItem: (key, value) =>
      attempt(
        async () => {
          await storage.setItem(key, value);
          memory.set(key, value);
        },
        () => {
          memory.set(key, value);
        },
      ),
    removeItem: (key) =>
      attempt(
        async () => {
          await storage.removeItem(key);
          memory.delete(key);
        },
        () => {
          memory.delete(key);
        },
      ),
  };
}
