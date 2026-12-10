import * as Location from 'expo-location';
import { Platform } from 'react-native';

import type { TrackPoint } from '@/data/types';

/**
 * Thin wrapper around expo-location (foreground only: Expo Go cannot track
 * in the background, so the app has to stay open during an activity).
 */

export type LocationAccess = 'granted' | 'denied' | 'servicesOff' | 'unavailable';

export async function ensureLocationAccess(): Promise<LocationAccess> {
  try {
    if (!(await Location.hasServicesEnabledAsync())) return 'servicesOff';
    const current = await Location.getForegroundPermissionsAsync();
    if (current.granted) return 'granted';
    if (!current.canAskAgain) return 'denied';
    const asked = await Location.requestForegroundPermissionsAsync();
    return asked.granted ? 'granted' : 'denied';
  } catch {
    // e.g. a browser without geolocation, or one that blocks it.
    return 'unavailable';
  }
}

export function toTrackPoint(location: Location.LocationObject): TrackPoint {
  return {
    lat: location.coords.latitude,
    lng: location.coords.longitude,
    ts: location.timestamp,
    accuracy: location.coords.accuracy,
    speed: location.coords.speed,
    mocked: location.mocked === true,
  };
}

/** Starts GPS at the highest accuracy. Returns a function that stops it. */
export async function watchTrack(
  onPoint: (point: TrackPoint) => void,
  onError?: (message: string) => void,
): Promise<() => void> {
  const subscription = await Location.watchPositionAsync(
    { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 0 },
    (location) => onPoint(toTrackPoint(location)),
    (reason) => onError?.(reason),
  );
  return () => subscription.remove();
}

/** In the browser, a fix older than this is a cached one, not where the user is now. */
const FRESH_FIX_MS = 15_000;
/** Stop waiting for a live fix after this (callers usually give up sooner). */
const LIVE_FIX_TIMEOUT_MS = 60_000;

/**
 * One fresh fix (may take a few seconds, longer indoors).
 *
 * iOS and Android already return a fresh fix. In the browser, expo-location
 * answers from the cache (`maximumAge: Infinity`), so an old fix there is
 * replaced by the next live one. Fix times are not compared to the phone clock
 * on Android: they come from the GPS clock, which can differ from a manually
 * set phone clock.
 */
export async function getCurrentFix(): Promise<TrackPoint> {
  const requestedAt = Date.now();
  const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  if (Platform.OS !== 'web' || location.timestamp >= requestedAt - FRESH_FIX_MS) return toTrackPoint(location);
  return nextLiveFix(requestedAt - FRESH_FIX_MS);
}

function nextLiveFix(notBefore: number): Promise<TrackPoint> {
  return new Promise((resolve, reject) => {
    let settled = false;
    let stop: (() => void) | null = null;
    const finish = (settle: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      stop?.();
      settle();
    };
    const timer = setTimeout(() => finish(() => reject(new Error('No live location fix'))), LIVE_FIX_TIMEOUT_MS);
    watchTrack(
      (point) => {
        if (point.ts >= notBefore) finish(() => resolve(point));
      },
      (message) => finish(() => reject(new Error(message))),
    ).then(
      (remove) => {
        if (settled) remove();
        else stop = remove;
      },
      (error: unknown) => finish(() => reject(error instanceof Error ? error : new Error(String(error)))),
    );
  });
}
