/**
 * Dev-only helpers (reset age gate, reload test data) are visible in
 * development and in the browser preview build (EXPO_PUBLIC_PREVIEW=1),
 * never in store builds.
 */
export const showDevTools: boolean = __DEV__ || process.env.EXPO_PUBLIC_PREVIEW === '1';
