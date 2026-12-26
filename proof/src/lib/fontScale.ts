/**
 * How far text may grow with the phone's text size setting (iOS Dynamic Type,
 * Android font size). Body text can grow a lot; text in fixed boxes less.
 * iOS "largest" without the accessibility sizes is about 1.35.
 */
export const FONT_SCALE = {
  /** Everything else: up to twice the size, then it stops. */
  max: 2,
  /** Fixed-height places: tab bar, buttons, tiles, chips, badges. */
  tight: 1.3,
  /** Designs drawn to an exact size (story and recap images). */
  fixed: 1,
} as const;

/** Text that is already big grows less: hero numbers would not fit otherwise. */
export function capForSize(fontSize: number | undefined): number {
  if (fontSize === undefined) return FONT_SCALE.max;
  if (fontSize >= 40) return FONT_SCALE.fixed;
  if (fontSize >= 26) return 1.2;
  return FONT_SCALE.max;
}

/** The strictest of the Text's own cap, the surrounding FontCap and the size rule. */
export function resolveFontCap(own: number | undefined, context: number, fontSize: number | undefined): number {
  return Math.min(own ?? context, context, capForSize(fontSize));
}

/** Preview only: what a phone at `scale` would show, with the cap applied. */
export function previewFactor(scale: number, cap: number): number {
  return Math.min(scale, cap);
}
