import { createContext, useContext, useState, type ReactNode } from 'react';

import type { Sport } from '@/data/types';

export interface OnboardingDraft {
  birthdate: string | null;
  username: string | null;
  favoriteSports: Sport[];
}

interface DraftContext {
  draft: OnboardingDraft;
  update: (patch: Partial<OnboardingDraft>) => void;
}

const Context = createContext<DraftContext | null>(null);

/** Holds onboarding answers in memory until the profile is created. */
export function OnboardingDraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<OnboardingDraft>({
    birthdate: null,
    username: null,
    favoriteSports: [],
  });
  const update = (patch: Partial<OnboardingDraft>) => setDraft((d) => ({ ...d, ...patch }));
  return <Context.Provider value={{ draft, update }}>{children}</Context.Provider>;
}

export function useOnboardingDraft(): DraftContext {
  const ctx = useContext(Context);
  if (!ctx) throw new Error('useOnboardingDraft must be used inside OnboardingDraftProvider');
  return ctx;
}
