import { DataStoreError } from '@/data/DataStore';
import { t } from '@/i18n';
import type { PostRefusal } from '@/verification/post';

const REFUSAL_TEXT: Record<PostRefusal, string> = {
  not_verified: t.postFlow.errors.notVerified,
  post_window_closed: t.postFlow.errors.postWindowClosed,
  already_posted: t.postFlow.errors.alreadyPosted,
};

/** German text for a refused post (rule check before, or DataStore error after). */
export function postErrorText(error: PostRefusal | 'not_found' | unknown): string {
  if (typeof error === 'string' && error in REFUSAL_TEXT) return REFUSAL_TEXT[error as PostRefusal];
  if (error === 'not_found') return t.postFlow.errors.notFound;
  if (error instanceof DataStoreError) {
    switch (error.code) {
      case 'notVerified':
        return t.postFlow.errors.notVerified;
      case 'postWindowClosed':
        return t.postFlow.errors.postWindowClosed;
      case 'alreadyPosted':
        return t.postFlow.errors.alreadyPosted;
      case 'notFound':
      case 'notAllowed':
        return t.postFlow.errors.notFound;
      default:
        break;
    }
  }
  return t.postFlow.errors.generic;
}
