import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Text } from '@/components/Text';
import type { LatLng, Sport } from '@/data/types';
import { t } from '@/i18n';
import { projectRoute } from '@/lib/routeGeometry';
import { colors, radius, spacing, type } from '@/theme';

interface RouteMapProps {
  route: LatLng[];
  sport: Sport;
  height?: number;
  style?: StyleProp<ViewStyle>;
}

/** Browser preview: react-native-maps has no web version, so the route is drawn without a map. */
export function RouteMap({ route, sport, height = 180, style }: RouteMapProps) {
  const [width, setWidth] = useState(0);
  const points = width > 0 ? projectRoute(route, width, height, 20) : [];
  return (
    <View style={[styles.wrap, { height }, style]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {points.length > 1 ? (
        <svg width={width} height={height} style={{ position: 'absolute', left: 0, top: 0 }} aria-hidden>
          <polyline
            points={points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
            fill="none"
            stroke={colors.text}
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : null}
      <Text style={[type.caption, styles.note]}>{t.postFlow.mapUnavailable}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surface },
  note: { position: 'absolute', right: spacing.md, bottom: spacing.sm, color: colors.textDim },
});
