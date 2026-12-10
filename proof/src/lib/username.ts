export type UsernameError = 'tooShort' | 'tooLong' | 'chars' | 'dots';

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;

/** Usernames are stored lowercase and compared exactly. */
export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateUsername(raw: string): UsernameError | null {
  const name = normalizeUsername(raw);
  if (name.length < USERNAME_MIN) return 'tooShort';
  if (name.length > USERNAME_MAX) return 'tooLong';
  if (!/^[a-z0-9._]+$/.test(name)) return 'chars';
  if (name.startsWith('.') || name.endsWith('.') || name.includes('..')) return 'dots';
  return null;
}
