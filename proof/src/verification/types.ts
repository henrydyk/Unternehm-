/**
 * Input and output types of the verification module. Plain data only, so the
 * same code runs in the app (preview) and in the Edge Function (binding).
 */

export interface LatLng {
  lat: number;
  lng: number;
}

/** GeoJSON order, like OpenStreetMap/PostGIS: [lng, lat]. May be closed or open. */
export type LngLatRing = [number, number][];

/** One location fix as expo-location delivers it. */
export interface TrackPoint {
  lat: number;
  lng: number;
  /** Unix epoch milliseconds. */
  ts: number;
  /** Radius of uncertainty in meters; null if unknown. */
  accuracy: number | null;
  /** m/s as reported by the device; informational only. */
  speed: number | null;
  /** true if the OS says the location came from a mock provider / spoofing tool. */
  mocked: boolean;
}

export interface HeartRateSample {
  /** Unix epoch milliseconds. */
  ts: number;
  bpm: number;
  /** Typed in by hand (HealthKit HKMetadataKeyWasUserEntered / Health Connect manual). */
  userEntered?: boolean;
}

/** A finished workout from Apple Health / Health Connect, normalized. */
export interface HealthWorkout {
  id: string;
  /** Unix epoch milliseconds. */
  startedAt: number;
  endedAt: number;
  /**
   * true if typed in by hand: HealthKit `HKMetadataKeyWasUserEntered`,
   * Health Connect `metadata.recordingMethod === RECORDING_METHOD_MANUAL_ENTRY`.
   */
  userEntered: boolean;
  heartRate: HeartRateSample[];
  activeEnergyKcal: number | null;
  /** Swimming: meters the watch counted (pool lengths or open water). Left out or null otherwise. */
  distanceM?: number | null;
  /** Device or app that recorded it, e.g. "Apple Watch". */
  sourceName: string | null;
}
