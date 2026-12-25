import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { toQR } from 'toqr';

interface QrCodeProps {
  value: string;
  /** Width and height in points, including the white margin. */
  size: number;
}

/** Quiet zone around the code, in modules (the QR standard asks for 4). */
const MARGIN = 4;

/**
 * A QR code drawn with plain views: dark runs per row, on white. Works in
 * Expo Go and in the web preview without an SVG library.
 */
export function QrCode({ value, size }: QrCodeProps) {
  const { count, runs } = useMemo(() => {
    const modules = toQR(value);
    const n = Math.round(Math.sqrt(modules.length));
    const found: { x: number; y: number; length: number }[] = [];
    for (let y = 0; y < n; y++) {
      let x = 0;
      while (x < n) {
        if (!modules[y * n + x]) {
          x++;
          continue;
        }
        const start = x;
        while (x < n && modules[y * n + x]) x++;
        found.push({ x: start, y, length: x - start });
      }
    }
    return { count: n, runs: found };
  }, [value]);

  const cell = size / (count + MARGIN * 2);
  return (
    <View style={[styles.root, { width: size, height: size }]} accessibilityRole="image">
      {runs.map((r) => (
        <View
          key={`${r.x}-${r.y}`}
          style={[
            styles.dark,
            {
              left: (r.x + MARGIN) * cell,
              top: (r.y + MARGIN) * cell,
              width: r.length * cell + 0.5,
              height: cell + 0.5,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#FFFFFF', borderRadius: 16, overflow: 'hidden' },
  dark: { position: 'absolute', backgroundColor: '#000000' },
});
