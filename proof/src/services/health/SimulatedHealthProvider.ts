import { simulateWorkout, type WorkoutScenario } from '@/dev/testWorkouts';
import type { HealthWorkout } from '@/data/types';

import type { HealthProvider } from './HealthProvider';

/** Prototype stand-in: returns one workout for the chosen dev scenario. */
export class SimulatedHealthProvider implements HealthProvider {
  readonly kind = 'simulated' as const;
  private scenario: WorkoutScenario = 'valid';

  constructor(private readonly clock: () => number = () => Date.now()) {}

  getScenario(): WorkoutScenario {
    return this.scenario;
  }

  /** Dev switch: which case the next workout list shows. */
  setScenario(scenario: WorkoutScenario): void {
    this.scenario = scenario;
  }

  async isAvailable(): Promise<boolean> {
    return true;
  }

  async requestPermission(): Promise<boolean> {
    return true;
  }

  async getRecentWorkouts(since: number): Promise<HealthWorkout[]> {
    const workout = simulateWorkout(this.scenario, this.clock());
    return workout.endedAt >= since ? [workout] : [];
  }
}
