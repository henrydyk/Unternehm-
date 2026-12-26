import { Platform, type TextStyle } from 'react-native';

/**
 * Black and white, like a camera app: actions and selections are white,
 * everything else stays quiet. Volt only marks proof moments: verified,
 * streak, proof days, badges.
 */
export const colors = {
  bg: '#000000',
  surface: '#121212',
  surfaceAlt: '#1E1E1E',
  border: '#2B2B2B',
  text: '#FFFFFF',
  textMuted: '#9A9A9A',
  textDim: '#5C5C5C',
  /** Buttons, selected states, toggles. */
  primary: '#FFFFFF',
  onPrimary: '#000000',
  /** Proof moments only (see above). */
  accent: '#C8FF3D',
  accentText: '#000000',
  success: '#3DDC84',
  danger: '#FF453A',
  warning: '#FFB020',
  /** Personal bests: trophy gold. */
  record: '#FFC83D',
  overlay: 'rgba(0,0,0,0.6)',
  /** Labels on photos. */
  scrim: 'rgba(0,0,0,0.45)',
} as const;

/** One color per sport, used for chips, placeholders and accents. */
export const sportColors = {
  run: '#FF6B35',
  ride: '#3DA5FF',
  hike: '#C8A15A',
  gym: '#B36BFF',
  swim: '#3DD6E0',
  team: '#3DDC84',
  climb: '#FF5C8A',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
} as const;

const numeric: TextStyle = {
  fontVariant: ['tabular-nums'],
  includeFontPadding: false,
};

const heavy: TextStyle['fontWeight'] = Platform.OS === 'android' ? '900' : '800';

/** Big numbers first, little text. */
export const type = {
  hero: { ...numeric, fontSize: 112, lineHeight: 116, fontWeight: heavy, letterSpacing: -4 },
  display: { ...numeric, fontSize: 64, lineHeight: 68, fontWeight: heavy, letterSpacing: -2 },
  number: { ...numeric, fontSize: 36, lineHeight: 40, fontWeight: heavy, letterSpacing: -1 },
  numberSm: { ...numeric, fontSize: 22, lineHeight: 26, fontWeight: '800' },
  title: { fontSize: 28, lineHeight: 32, fontWeight: heavy, letterSpacing: -0.5 },
  /** Centered screen title in the header. */
  navTitle: { fontSize: 18, lineHeight: 22, fontWeight: '800', letterSpacing: -0.2 },
  /** Section heading inside a screen. */
  section: { fontSize: 17, lineHeight: 22, fontWeight: '800', letterSpacing: -0.2 },
  heading: { fontSize: 20, lineHeight: 24, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '500' },
  bodyBold: { fontSize: 16, lineHeight: 22, fontWeight: '700' },
  caption: { fontSize: 13, lineHeight: 17, fontWeight: '600' },
  label: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '800',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
} satisfies Record<string, TextStyle>;

/**
 * For every TextInput: the browser preview draws its own white focus ring
 * inside the field, on top of ours. Phones have none.
 */
// Chrome ignores a width of 0 for its "auto" ring; only the style "none" (web only, not in RN's types) removes it.
export const inputReset: TextStyle = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : {};
