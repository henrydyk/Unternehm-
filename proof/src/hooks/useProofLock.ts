import { useCallback, useMemo } from 'react';

import { dataStore } from '@/data';
import { useSession } from '@/data/session';
import type { FeedItem } from '@/data/types';
import { isLocked } from '@/lib/unlock';
import { berlinDate } from '@/verification/time';

import { useFocusData } from './useFocusData';
import { useNow } from './useNow';

/**
 * Whether a post is still hidden behind "Erst Proof, dann Feed". Reloads my
 * profile on focus (e.g. back from posting) and follows midnight.
 */
export function useProofLock(): (item: FeedItem) => boolean {
  const { userId } = useSession();
  const { data: me } = useFocusData(() => dataStore.getMyProfile());
  const nowMs = useNow(true, 60_000);
  const today = useMemo(() => berlinDate(new Date(nowMs)), [nowMs]);
  const myLastProofDate = me?.lastProofDate ?? null;
  return useCallback(
    (item: FeedItem) =>
      isLocked({ authorId: item.author.id, me: userId, createdAt: item.post.createdAt, myLastProofDate, today }),
    [userId, myLastProofDate, today],
  );
}
