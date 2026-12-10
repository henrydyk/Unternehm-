import { describe, expect, it } from 'vitest';

import { normalizeUsername, validateUsername } from '../username';

describe('username', () => {
  it('normalizes to lowercase without spaces around', () => {
    expect(normalizeUsername('  Lena.Laeuft ')).toBe('lena.laeuft');
  });
  it('accepts valid names', () => {
    expect(validateUsername('lena.laeuft')).toBeNull();
    expect(validateUsername('jonas_rad')).toBeNull();
    expect(validateUsername('abc')).toBeNull();
  });
  it('rejects invalid names', () => {
    expect(validateUsername('ab')).toBe('tooShort');
    expect(validateUsername('a'.repeat(21))).toBe('tooLong');
    expect(validateUsername('lena läuft')).toBe('chars');
    expect(validateUsername('.lena')).toBe('dots');
    expect(validateUsername('lena..x')).toBe('dots');
  });
});
