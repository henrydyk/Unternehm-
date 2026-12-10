import { describe, expect, it } from 'vitest';

import { withMemoryFallback } from '../safeStorage';
import { memoryStorage } from './memoryStorage';

describe('withMemoryFallback', () => {
  it('uses the real storage while it works', async () => {
    const real = memoryStorage();
    const safe = withMemoryFallback(real);
    await safe.setItem('a', '1');
    expect(real.data.get('a')).toBe('1');
    expect(await safe.getItem('a')).toBe('1');
  });

  it('keeps working in memory when the storage throws', async () => {
    const broken = {
      getItem: async () => {
        throw new Error('SecurityError');
      },
      setItem: async () => {
        throw new Error('SecurityError');
      },
      removeItem: async () => {
        throw new Error('SecurityError');
      },
    };
    const safe = withMemoryFallback(broken);
    expect(await safe.getItem('a')).toBeNull();
    await safe.setItem('a', '1');
    expect(await safe.getItem('a')).toBe('1');
    await safe.removeItem('a');
    expect(await safe.getItem('a')).toBeNull();
  });
});
