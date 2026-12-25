import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import MapView, { Polyline } from 'react-native-maps';

import type { LatLng, Sport } from '@/data/types';
import { regionForRoute } from '@/lib/routeGeometry';
import { colors, radius, sportColors } from '@/theme';

interface RouteMapProps {
  /** The public route: already cut by 300 m at both ends. */
  route: LatLng[];
  sport: Sport;
  height?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * The trimmed route on a dark map. Not interactive, so it scrolls with the
 * feed, and never shows anyone's location.
 */
export function RouteMap({ route, sport, height = 180, style }: RouteMapProps) {
  const region = regionForRoute(route);
  if (!region) return null;
  const coordinates = route.map((p) => ({ latitude: p.lat, longitude: p.lng }));
  return (
    <View style={[styles.wrap, { height }, style]} pointerEvents="none">
      <MapView
        style={StyleSheet.absoluteFill}
        initialRegion={region}
        userInterfaceStyle="dark"
        // Android: a static map image, light enough for a list of posts.
        liteMode={Platform.OS === 'android'}
        scrollEnabled={false}
        zoomEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        toolbarEnabled={false}
        showsPointsOfInterests={false}
        showsCompass={false}
        showsBuildings={false}
      >
        <Polyline
          coordinates={coordinates}
          strokeColor={sportColors[sport]}
          strokeWidth={4}
          lineCap="round"
          lineJoin="round"
        />
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surface },
});
