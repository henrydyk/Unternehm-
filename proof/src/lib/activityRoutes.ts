import type { Href } from 'expo-router';

import { SOURCE_BY_SPORT, type Sport } from '@/data/types';

/** The screen that records a sport: GPS live tracking, a Health workout or a check-in. */
export function activityRoute(sport: Sport): Href {
  switch (SOURCE_BY_SPORT[sport]) {
    case 'gps':
      return { pathname: '/activity/live', params: { sport } };
    case 'health':
      return { pathname: '/activity/gym', params: { sport } };
    case 'checkin':
      return { pathname: '/activity/checkin', params: { sport } };
  }
}
