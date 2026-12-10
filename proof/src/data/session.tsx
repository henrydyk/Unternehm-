import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { dataStore } from './index';

interface SessionState {
  ready: boolean;
  userId: string | null;
}

const SessionContext = createContext<SessionState>({ ready: false, userId: null });

/** Loads the data store once and tracks who is signed in. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ ready: false, userId: null });

  useEffect(() => {
    let active = true;
    const unsubscribe = dataStore.onSessionChange((userId) => {
      if (active) setState({ ready: true, userId });
    });
    dataStore
      .init()
      .then(() => {
        if (active) setState({ ready: true, userId: dataStore.getSessionUserId() });
      })
      .catch(() => {
        if (active) setState({ ready: true, userId: null });
      });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return <SessionContext.Provider value={state}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionState {
  return useContext(SessionContext);
}
