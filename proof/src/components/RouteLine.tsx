import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { LatLng } from '@/data/types';
import { projectRoute } from '@/lib/routeGeometry';
import { colors } from '@/theme';

/** At most this many segments: enough for the shape, cheap in a list. */
const MAX_POINTS = 48;

interface RouteLineProps {
  route: readonly LatLng[];
  size: number;
  color?: string;
  thickness?: number;
}

/**
 * The trimmed route as a plain line, no map tiles: a small sticker on the
 * photo. Drawn with rotated Views, so it works the same on iOS, Android and
 * web without an SVG library.
 */
export function RouteLine({ route, size, color = colors.text, thickness = 3 }: RouteLineProps) {
  const segments = useMemo(() => {
    const step = Math.max(1, Math.ceil(route.length / MAX_POINTS));
    const sampled = route.filter((_, i) => i % step === 0 || i === route.length - 1);
    const points = projectRoute(sampled, size, size, thickness * 2);
    return points.slice(1).map((p, i) => {
      const a = points[i]!;
      const dx = p.x - a.x;
      const dy = p.y - a.y;
      return {
        // Centered on the midpoint, rotated around it; a little longer so the joints close.
        left: (a.x + p.x) / 2,
        top: (a.y + p.y) / 2,
        length: Math.hypot(dx, dy) + thickness,
        angle: Math.atan2(dy, dx),
      };
    });
  }, [route, size, thickness]);

  return (
    <View style={{ width: size, height: size }} pointerEvents="none" accessible={false}>
      {segments.map((s, i) => (
        <View
          key={i}
          style={[
            styles.segment,
            {
              left: s.left - s.length / 2,
              top: s.top - thickness / 2,
              width: s.length,
              height: thickness,
              borderRadius: thickness / 2,
              backgroundColor: color,
              transform: [{ rotate: `${s.angle}rad` }],
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  segment: { position: 'absolute' },
});
