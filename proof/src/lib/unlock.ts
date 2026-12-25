import { berlinDate } from '@/verification/time';

interface LockInput {
  authorId: string;
  /** My user id; null while signed out. */
  me: string | null;
  createdAt: string;
  /** My last proof day (Europe/Berlin). */
  myLastProofDate: string | null;
  /** Today (Europe/Berlin). */
  today: string;
}

/**
 * "Erst Proof, dann Feed": other people's proofs from today stay hidden until
 * I have one today too. Older proofs and my own are always visible.
 */
export function isLocked({ authorId, me, createdAt, myLastProofDate, today }: LockInput): boolean {
  if (!me || authorId === me) return false;
  if (myLastProofDate === today) return false;
  return berlinDate(new Date(createdAt)) === today;
}
