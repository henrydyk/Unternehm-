import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

import type { Sport } from '@/data/types';
import { colors } from '@/theme';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export const SPORT_ICONS: Record<Sport, IconName> = {
  run: 'run-fast',
  ride: 'bike-fast',
  hike: 'hiking',
  gym: 'weight-lifter',
  swim: 'swim',
  team: 'soccer',
  climb: 'carabiner',
};

export function SportIcon({ sport, size = 20, color }: { sport: Sport; size?: number; color?: string }) {
  return <MaterialCommunityIcons name={SPORT_ICONS[sport]} size={size} color={color ?? colors.text} />;
}
