import type { ImageSourcePropType } from 'react-native';

import type { Sport } from '@/data/types';

/**
 * Example photos for the prototype's seed posts and the dev "test photos":
 * generated, defocused sport scenes (no real people, no licences). The front
 * camera image is a blurred crop that gets a person icon on top.
 */
export const SEED_PHOTOS: Record<Sport, { back: readonly ImageSourcePropType[]; front: ImageSourcePropType }> = {
  run: {
    back: [require('../../assets/seed/run-0.jpg'), require('../../assets/seed/run-1.jpg')],
    front: require('../../assets/seed/run-front.jpg'),
  },
  ride: {
    back: [require('../../assets/seed/ride-0.jpg'), require('../../assets/seed/ride-1.jpg')],
    front: require('../../assets/seed/ride-front.jpg'),
  },
  hike: {
    back: [require('../../assets/seed/hike-0.jpg'), require('../../assets/seed/hike-1.jpg')],
    front: require('../../assets/seed/hike-front.jpg'),
  },
  gym: {
    back: [require('../../assets/seed/gym-0.jpg'), require('../../assets/seed/gym-1.jpg')],
    front: require('../../assets/seed/gym-front.jpg'),
  },
  swim: {
    back: [require('../../assets/seed/swim-0.jpg'), require('../../assets/seed/swim-1.jpg')],
    front: require('../../assets/seed/swim-front.jpg'),
  },
  team: {
    back: [require('../../assets/seed/team-0.jpg'), require('../../assets/seed/team-1.jpg')],
    front: require('../../assets/seed/team-front.jpg'),
  },
  climb: {
    back: [require('../../assets/seed/climb-0.jpg'), require('../../assets/seed/climb-1.jpg')],
    front: require('../../assets/seed/climb-front.jpg'),
  },
};
