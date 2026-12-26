import { describe, expect, it } from 'vitest';

import { capForSize, FONT_SCALE, previewFactor, resolveFontCap } from '../fontScale';

describe('font scale caps', () => {
  it('lets body text double, big numbers grow less, hero numbers not at all', () => {
    expect(capForSize(undefined)).toBe(FONT_SCALE.max);
    expect(capForSize(16)).toBe(2);
    expect(capForSize(28)).toBe(1.2);
    expect(capForSize(64)).toBe(1);
  });

  it('takes the strictest of own cap, surrounding cap and size', () => {
    expect(resolveFontCap(undefined, FONT_SCALE.max, 16)).toBe(2);
    expect(resolveFontCap(undefined, FONT_SCALE.tight, 16)).toBe(1.3);
    // An own value cannot loosen the surrounding cap.
    expect(resolveFontCap(2, FONT_SCALE.tight, 16)).toBe(1.3);
    expect(resolveFontCap(1.1, FONT_SCALE.tight, 16)).toBe(1.1);
    expect(resolveFontCap(undefined, FONT_SCALE.tight, 112)).toBe(1);
    expect(resolveFontCap(undefined, FONT_SCALE.fixed, 16)).toBe(1);
  });

  it('previews a phone setting without passing the cap', () => {
    expect(previewFactor(1.35, 2)).toBe(1.35);
    expect(previewFactor(2, 1.3)).toBe(1.3);
  });
});
