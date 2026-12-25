import type { HealthWorkout } from '@/data/types';
import type { HealthSport } from '@/verification/rules';

/**
 * Source of gym and swimming workouts. In Expo Go there is no access to Apple Health or
 * Health Connect, so the prototype uses SimulatedHealthProvider. The real
 * providers (react-native-health / Health Connect) need a development build
 * and come in step 6 behind this same interface.
 */
export interface HealthProvider {
  readonly kind: 'simulated' | 'healthkit' | 'healthconnect';
  isAvailable(): Promise<boolean>;
  /** Asks for read access to workouts and heart rate. */
  requestPermission(): Promise<boolean>;
  /** Workouts of this kind (strength/HIIT or swimming) that ended after `since` (Unix ms), newest first. */
  getRecentWorkouts(sport: HealthSport, since: number): Promise<HealthWorkout[]>;
}
