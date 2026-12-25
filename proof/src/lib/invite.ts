import { normalizeUsername, validateUsername } from './username';

/** Path of an invite link: proof://add/<username> (exp://…/--/add/<username> in Expo Go). */
export const INVITE_PATH = 'add';

/**
 * The username in a scanned QR code or an opened invite link, or null if the
 * text is no Proof invite. Any scheme counts (proof://, exp://…/--/, https://),
 * because the link looks different in Expo Go, a build and the web preview.
 */
export function usernameFromInvite(text: string): string | null {
  const match = new RegExp(`(?:^|/)${INVITE_PATH}/([^/?#\\s]+)/?(?:[?#]\\S*)?$`).exec(text.trim());
  if (!match?.[1]) return null;
  let name: string;
  try {
    name = normalizeUsername(decodeURIComponent(match[1]));
  } catch {
    return null;
  }
  return validateUsername(name) === null ? name : null;
}
