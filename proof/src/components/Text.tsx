import { createContext, useContext, type ComponentPropsWithRef, type ReactNode } from 'react';
import { Platform, Text as RNText, StyleSheet, type TextStyle } from 'react-native';

import { FONT_SCALE, previewFactor, resolveFontCap } from '@/lib/fontScale';

export { FONT_SCALE };

const FontCapContext = createContext<number>(FONT_SCALE.max);

/** Caps every Text inside (e.g. the tab bar) at `max`. */
export function FontCap({ max, children }: { max: number; children: ReactNode }) {
  const outer = useContext(FontCapContext);
  return <FontCapContext.Provider value={Math.min(outer, max)}>{children}</FontCapContext.Provider>;
}

/**
 * Preview only: the browser has no text size setting, so a build with
 * EXPO_PUBLIC_FONT_SCALE_PREVIEW=1.35 (for example) enlarges text here the way
 * a phone would, caps included. Ignored on phones.
 */
const PREVIEW_SCALE = Platform.OS === 'web' ? Number(process.env.EXPO_PUBLIC_FONT_SCALE_PREVIEW) || 0 : 0;

function previewStyle(style: TextStyle, cap: number): TextStyle {
  const factor = previewFactor(PREVIEW_SCALE, cap);
  return {
    ...(style.fontSize !== undefined ? { fontSize: style.fontSize * factor } : {}),
    ...(style.lineHeight !== undefined ? { lineHeight: style.lineHeight * factor } : {}),
  };
}

/** React Native's Text with the caps above. Use it instead of the one from 'react-native' (lint checks). */
export function Text(props: ComponentPropsWithRef<typeof RNText>) {
  const context = useContext(FontCapContext);
  const flat = (StyleSheet.flatten(props.style) ?? {}) as TextStyle;
  const cap = resolveFontCap(props.maxFontSizeMultiplier, context, flat.fontSize);
  const style = PREVIEW_SCALE > 0 ? [props.style, previewStyle(flat, cap)] : props.style;
  return <RNText {...props} maxFontSizeMultiplier={cap} style={style} />;
}
