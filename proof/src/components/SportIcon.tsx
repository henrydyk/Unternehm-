import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

import type { Sport } from '@/data/types';
import { sportColors } from '@/theme';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export const SPORT_ICONS: Record<Sport, IconName> = {
  run: 'run-fast',
  ride: 'bike-fast',
  gym: 'weight-lifter',
  team: 'soccer',
};

export function SportIcon({ sport, size = 20, color }: { sport: Sport; size?: number; color?: string }) {
  return <MaterialCommunityIcons name={SPORT_ICONS[sport]} size={size} color={color ?? sportColors[sport]} />;
}
