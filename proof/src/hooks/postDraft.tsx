import { createContext, useContext, useState, type ReactNode } from 'react';

/** The two photos between camera and preview (kept in memory only). */
export interface PostDraft {
  activityId: string;
  back: string;
  front: string;
}

interface DraftContext {
  draft: PostDraft | null;
  setDraft: (draft: PostDraft | null) => void;
}

const Context = createContext<DraftContext | null>(null);

export function PostDraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<PostDraft | null>(null);
  return <Context.Provider value={{ draft, setDraft }}>{children}</Context.Provider>;
}

export function usePostDraft(): DraftContext {
  const ctx = useContext(Context);
  if (!ctx) throw new Error('usePostDraft must be used inside PostDraftProvider');
  return ctx;
}
