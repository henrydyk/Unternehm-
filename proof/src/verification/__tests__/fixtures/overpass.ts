/** Shape of a real Overpass answer for `out tags geom;`. */
export const OVERPASS_ANSWER = {
  version: 0.6,
  elements: [
    {
      type: 'way',
      id: 101,
      tags: { leisure: 'pitch', sport: 'soccer', name: 'Bolzplatz' },
      geometry: [
        { lat: 52.4851, lon: 13.4164 },
        { lat: 52.4851, lon: 13.4176 },
        { lat: 52.4859, lon: 13.4176 },
        { lat: 52.4859, lon: 13.4164 },
        { lat: 52.4851, lon: 13.4164 },
      ],
    },
    {
      // open ring, several sports
      type: 'way',
      id: 102,
      tags: { leisure: 'pitch', sport: 'basketball;volleyball' },
      geometry: [
        { lat: 52.488, lon: 13.42 },
        { lat: 52.488, lon: 13.4205 },
        { lat: 52.4883, lon: 13.4205 },
      ],
    },
    {
      // a line, not an area
      type: 'way',
      id: 103,
      tags: { leisure: 'pitch' },
      geometry: [
        { lat: 52.49, lon: 13.42 },
        { lat: 52.4901, lon: 13.4201 },
      ],
    },
    {
      type: 'relation',
      id: 201,
      tags: { leisure: 'sports_centre', name: 'Sporthalle' },
      members: [
        {
          type: 'way',
          role: 'outer',
          geometry: [
            { lat: 52.48, lon: 13.41 },
            { lat: 52.48, lon: 13.412 },
            { lat: 52.481, lon: 13.412 },
            { lat: 52.481, lon: 13.41 },
            { lat: 52.48, lon: 13.41 },
          ],
        },
        {
          type: 'way',
          role: 'inner',
          geometry: [
            { lat: 52.4802, lon: 13.4102 },
            { lat: 52.4802, lon: 13.4104 },
            { lat: 52.4804, lon: 13.4104 },
            { lat: 52.4802, lon: 13.4102 },
          ],
        },
      ],
    },
  ],
};

