import * as Location from 'expo-location';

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

/** One fresh fix (may take a few seconds, longer indoors). */
export async function getCurrentFix(): Promise<TrackPoint> {
  const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  return toTrackPoint(location);
}
