import { useSyncExternalStore } from 'react';

import { dataStore } from '@/data';

const subscribe = (onChange: () => void) => dataStore.subscribeToConnection(onChange);
const read = () => dataStore.isOnline();

/** False while the server cannot be reached (always true in the prototype). */
export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, read, read);
}
