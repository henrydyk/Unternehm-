import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';

/**
 * The browser preview shows the card only. Capturing a view on the web needs
 * html2canvas, and the Web Share API cannot share local files; the phone can.
 */
export const STORY_SHARE_AVAILABLE = false;

export async function shareStory(_view: RefObject<ComponentRef<typeof View> | null>, _dialogTitle: string): Promise<void> {
  throw new Error('Story sharing works on the phone only');
}
