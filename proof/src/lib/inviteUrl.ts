import * as Linking from 'expo-linking';

import { INVITE_PATH } from './invite';

/** The deep link that opens the add-friend screen for this user (proof://add/<name>, exp://… in Expo Go). */
export function inviteUrl(username: string): string {
  return Linking.createURL(`${INVITE_PATH}/${encodeURIComponent(username)}`);
}
