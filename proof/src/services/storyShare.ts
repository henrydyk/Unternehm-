import * as Sharing from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import { PixelRatio, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

/** The phone captures the card and hands it to the share sheet (Instagram, TikTok, …). */
export const STORY_SHARE_AVAILABLE = true;

/** Story size in pixels (9:16). */
const STORY_PX = { width: 1080, height: 1920 };

export async function shareStory(view: RefObject<ComponentRef<typeof View> | null>, dialogTitle: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available');
  const ratio = PixelRatio.get();
  const uri = await captureRef(view, {
    format: 'png',
    quality: 1,
    result: 'tmpfile',
    width: STORY_PX.width / ratio,
    height: STORY_PX.height / ratio,
  });
  await Sharing.shareAsync(uri, {
    mimeType: 'image/png',
    UTI: 'public.png',
    dialogTitle,
  });
}
