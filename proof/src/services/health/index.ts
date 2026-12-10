import { SimulatedHealthProvider } from './SimulatedHealthProvider';

export type { HealthProvider } from './HealthProvider';
export { SimulatedHealthProvider } from './SimulatedHealthProvider';

/** Step 6 swaps this for HealthKit / Health Connect in a development build. */
export const healthProvider = new SimulatedHealthProvider();
