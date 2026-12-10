import { describe, expect, it } from 'vitest';

import { commentLength, COMMENT_MAX, normalizeComment } from '../comment';

describe('normalizeComment', () => {
  it('trims and keeps normal text', () => {
    expect(normalizeComment('  Stark! \n')).toBe('Stark!');
  });

  it('refuses empty and whitespace-only text', () => {
    expect(normalizeComment('')).toBeNull();
    expect(normalizeComment(' \n\t ')).toBeNull();
  });

  it('allows exactly 500 characters, not 501', () => {
    expect(normalizeComment('a'.repeat(COMMENT_MAX))).toHaveLength(COMMENT_MAX);
    expect(normalizeComment('a'.repeat(COMMENT_MAX + 1))).toBeNull();
  });

  it('counts an emoji as one character, like Postgres', () => {
    expect(commentLength('🔥🔥')).toBe(2);
    expect(normalizeComment('🔥'.repeat(COMMENT_MAX))).not.toBeNull();
  });
});
