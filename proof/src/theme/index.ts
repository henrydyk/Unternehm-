import { Platform, type TextStyle } from 'react-native';

/** Dark-only palette. Volt accent = energy, everything else stays quiet. */
export const colors = {
  bg: '#0A0A0B',
  surface: '#141416',
  surfaceAlt: '#1C1C1F',
  border: '#2A2A2E',
  text: '#F5F5F7',
  textMuted: '#8E8E93',
  textDim: '#5A5A60',
  accent: '#C8FF3D',
  accentText: '#0A0A0B',
  success: '#3DDC84',
  danger: '#FF453A',
  warning: '#FFB020',
  /** Personal bests: trophy gold. */
  record: '#FFC83D',
  overlay: 'rgba(0,0,0,0.6)',
} as const;

/** One color per sport, used for chips, placeholders and accents. */
export const sportColors = {
  run: '#FF6B35',
  ride: '#3DA5FF',
  gym: '#B36BFF',
  team: '#3DDC84',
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
