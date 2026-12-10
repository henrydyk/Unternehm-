/**
 * Android stamps location fixes with the GPS clock. If the phone clock was set
 * by hand, the two clocks can be minutes apart, and the verification (which
 * compares fix times with start and end) would drop every single fix.
 *
 * So the screens note "phone time minus fix time" for each fix they receive
 * and move start and end onto the fix clock before submitting. On a phone with
 * automatic time the shift is well under a second.
 */

const MAX_SAMPLES = 31;

export function addClockSample(samples: readonly number[], receivedAt: number, fixTs: number): number[] {
  const next = [...samples, receivedAt - fixTs];
  return next.length > MAX_SAMPLES ? next.slice(-MAX_SAMPLES) : next;
}

/** A phone-clock time moved onto the fix clock (unchanged without samples). */
export function toFixClock(samples: readonly number[], phoneTime: number): number {
  if (samples.length === 0) return phoneTime;
  const sorted = [...samples].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 1 ? (sorted[mid] ?? 0) : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
  return Math.round(phoneTime - median);
}
