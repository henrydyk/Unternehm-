import { describe, expect, it } from 'vitest';

import { checkPostAllowed, postDeadline } from '../post';

const verifiedAt = '2026-12-10T12:00:00.000Z';
const at = (iso: string) => Date.parse(iso);

describe('post rules', () => {
  it('allows posting within 1 h of verification', () => {
    expect(postDeadline(at(verifiedAt))).toBe(at('2026-12-10T13:00:00.000Z'));
    expect(checkPostAllowed({ status: 'verified', verifiedAt }, false, at('2026-12-10T12:59:59.000Z'))).toBeNull();
    expect(checkPostAllowed({ status: 'verified', verifiedAt }, false, at('2026-12-10T13:00:00.000Z'))).toBeNull();
  });

  it('refuses after the hour', () => {
    expect(checkPostAllowed({ status: 'verified', verifiedAt }, false, at('2026-12-10T13:00:01.000Z'))).toBe(
      'post_window_closed',
    );
  });

  it('refuses rejected activities', () => {
    expect(checkPostAllowed({ status: 'rejected', verifiedAt: null }, false, at(verifiedAt))).toBe('not_verified');
  });

  it('allows exactly one post per activity', () => {
    expect(checkPostAllowed({ status: 'verified', verifiedAt }, true, at(verifiedAt))).toBe('already_posted');
  });
});
