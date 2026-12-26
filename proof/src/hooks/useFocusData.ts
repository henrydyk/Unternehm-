import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { dataStore } from '@/data';
import { isOffline } from '@/lib/errors';

/** Seconds between new tries while there is no connection (the last one repeats). */
export const OFFLINE_RETRY_S = [5, 10, 20, 30];

interface FocusData<T> {
  data: T | undefined;
  error: unknown;
  loading: boolean;
  refreshing: boolean;
  refresh: () => Promise<void>;
  /** Changes the loaded data in place (e.g. after a reaction), without a reload. */
  update: (change: (current: T | undefined) => T | undefined) => void;
}

/**
 * Loads data whenever the screen gets focus (e.g. coming back from settings),
 * plus a manual refresh for pull-to-refresh.
 */
export function useFocusData<T>(load: () => Promise<T>): FocusData<T> {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  // Always call the latest loader without re-subscribing the focus effect.
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  const inFlight = useRef(false);
  const failedOffline = useRef(false);

  const run = useCallback(async () => {
    inFlight.current = true;
    try {
      setData(await loadRef.current());
      setError(null);
      failedOffline.current = false;
    } catch (e) {
      setError(e);
      failedOffline.current = isOffline(e);
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, []);

  // Without a connection, keep trying while the screen is open, and right away
  // when another request gets through. Old data stays on screen meanwhile.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let attempt = 0;
      const go = async () => {
        clearTimeout(timer);
        await run();
        if (!active || !failedOffline.current) return;
        const wait = OFFLINE_RETRY_S[Math.min(attempt, OFFLINE_RETRY_S.length - 1)] ?? 30;
        attempt += 1;
        timer = setTimeout(() => void go(), wait * 1000);
      };
      void go();
      const unsubscribe = dataStore.subscribeToConnection((online) => {
        if (!online || !active || !failedOffline.current || inFlight.current) return;
        attempt = 0;
        void go();
      });
      return () => {
        active = false;
        clearTimeout(timer);
        unsubscribe();
      };
    }, [run]),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await run();
    setRefreshing(false);
  }, [run]);

  return { data, error, loading, refreshing, refresh, update: setData };
}
